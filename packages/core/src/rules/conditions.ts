import { WEEKDAYS } from './choices';
import type { Stats } from '../stats/stats.types';
import type { Cond, MetricId, Years, CondPart, CondRatio } from './rules.types';
import { getMetric } from './metrics';

/** The hours of a range [from, to) of a day, crossing midnight if it goes backwards. */
const hoursOf = ([from, to]: [number, number]): number[] =>
  Array.from({ length: 24 }, (_, h) => h).filter((h) => (from <= to ? h >= from && h < to : h >= from || h < to));

/** Whether there was a commit at a moment of the calendar; null without the data for it. */
function calendarCond(cond: Cond, s: Stats): boolean | null {
  if ('date' in cond) {
    const days = s['calendar.days'];
    return days ? Object.keys(days).some((d) => d.slice(5) === cond.date) : null;
  }
  if ('weekday' in cond) {
    const w = s['rhythm.weekdays'];
    const i = WEEKDAYS.indexOf(cond.weekday);
    return w && i >= 0 ? (w[i] ?? 0) > 0 : null;
  }
  if ('hours' in cond) {
    const h = s['rhythm.hours'];
    return h && Array.isArray(cond.hours) ? hoursOf(cond.hours).some((i) => (h[i] ?? 0) > 0) : null;
  }
  return null;
}

/** The metrics a condition names, however deep. */
export function condMetrics(cond: Cond | undefined): MetricId[] {
  if (!cond || typeof cond !== 'object') return [];
  if ('all' in cond) return cond.all.flatMap(condMetrics);
  if ('any' in cond) return cond.any.flatMap(condMetrics);
  if ('not' in cond) return condMetrics(cond.not);
  return 'metric' in cond ? [cond.metric] : [];
}

/** Evaluates a condition. Returns null if some data are missing (the rule is ignored). */
export function evalCond(cond: Cond, s: Stats): boolean | null {
  if (!cond || typeof cond !== 'object') return null;
  if ('all' in cond) {
    if (!Array.isArray(cond.all)) return null;
    let unknown = false;
    for (const x of cond.all) {
      const r = evalCond(x, s);
      if (r === null) unknown = true;
      else if (!r) return false;
    }
    return unknown ? null : true;
  }
  if ('any' in cond) {
    if (!Array.isArray(cond.any)) return null;
    let unknown = false;
    for (const x of cond.any) {
      const r = evalCond(x, s);
      if (r === true) return true;
      if (r === null) unknown = true;
    }
    return unknown ? null : false;
  }
  if ('not' in cond) {
    const r = evalCond(cond.not, s);
    return r === null ? null : !r;
  }
  if ('trivia' in cond) return !!s.trivia[cond.trivia];
  if (!('metric' in cond)) return calendarCond(cond, s);
  const v = getMetric(cond.metric)?.get(s);
  if (v === null || v === undefined) return null;
  if (cond.gte !== undefined && !(v >= cond.gte)) return false;
  if (cond.gt !== undefined && !(v > cond.gt)) return false;
  if (cond.lte !== undefined && !(v <= cond.lte)) return false;
  if (cond.lt !== undefined && !(v < cond.lt)) return false;
  if (cond.eq !== undefined && v !== cond.eq) return false;
  if (cond.between !== undefined && !(v >= cond.between[0] && v <= cond.between[1])) return false;
  return true;
}

/** Whether a rule counts in a year. Without a year (a preview) every rule counts. */
export function inYears(years: Years | undefined, year: number | undefined): boolean {
  if (!years || year === undefined) return true;
  if (Array.isArray(years)) return years.includes(year);
  return !(years.from !== undefined && year < years.from) && !(years.to !== undefined && year > years.to);
}

/** How far one number is from its target, from 0 to 1. */
export function partRatio(p: CondPart): number {
  if (p.met) return 1;
  const ratio =
    p.op === 'gte' || p.op === 'gt'
      ? p.target > 0
        ? p.value / p.target
        : 0
      : p.op === 'eq'
        ? 0
        : p.op === 'between'
          ? p.value < p.target
            ? p.target > 0
              ? p.value / p.target
              : 0
            : p.value > 0
              ? (p.targetMax ?? p.target) / p.value
              : 0
          : p.value > 0
            ? p.target / p.value
            : 0;
  return Math.max(0, Math.min(0.99, ratio));
}

/**
 * Progress towards a condition (0..1). Minimum in `all` (the most demanding part rules), maximum in `any`.
 * A condition not met never reaches 1. Calendar ones and negations have no progress.
 */
export function condProgress(c: Cond, s: Stats): CondRatio {
  const none: CondRatio = { ratio: 0, parts: [], known: false };
  if (!c || typeof c !== 'object') return none;
  if ('all' in c || 'any' in c) {
    const all = 'all' in c;
    const list = all ? c.all : (c as { any: Cond[] }).any;
    if (!Array.isArray(list) || !list.length) return none;
    const rs = list.map((k) => condProgress(k, s));
    return {
      ratio: (all ? Math.min : Math.max)(...rs.map((r) => r.ratio)),
      parts: rs.flatMap((r) => r.parts),
      known: all ? rs.every((r) => r.known) : rs.some((r) => r.known),
    };
  }
  if (!('metric' in c)) return { ratio: evalCond(c, s) === true ? 1 : 0, parts: [], known: false };
  const v = getMetric(c.metric)?.get(s);
  if (v === null || v === undefined) return none;
  const op =
    c.between !== undefined
      ? 'between'
      : ((['gte', 'gt', 'lte', 'lt', 'eq'] as const).find((k) => c[k] !== undefined) ?? 'gte');
  const bounds = op === 'between' ? { target: c.between![0], targetMax: c.between![1] } : { target: c[op] as number };
  const part: CondPart = { id: c.metric, value: v, ...bounds, op, met: evalCond(c, s) === true };
  return { ratio: partRatio(part), parts: [part], known: true };
}
