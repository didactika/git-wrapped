/** What the editor works out from a draft and the people: nothing here draws anything. */
import {
  describeCond,
  getMetric,
  condProgress,
  evalCond,
  type Cond,
  type ConditionLang,
  type Stats,
} from '@git-wrapped/core';
import { draftToCond, itemToCond, type BadgeDraft } from './rules';
import type { Person } from './rule-help.types';

export const slug = (s: string): string =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');
/** An identifier no other rule has: the one asked for, or it with a number. */
export function freeId(base: string, taken: ReadonlySet<string>): string {
  if (!base || !taken.has(base)) return base;
  for (let n = 2; ; n++) {
    const id = `${base.slice(0, 40 - String(n).length - 1)}-${n}`;
    if (!taken.has(id)) return id;
  }
}
export const initials = (name: string): string =>
  name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => [...w][0]!.toUpperCase())
    .join('') || '?';
export const condLang = (locale: string): ConditionLang => (locale.startsWith('es') ? 'es' : 'en');

export const METRIC_GROUPS = ['volume', 'rhythm', 'code', 'messages', 'collaboration', 'delivery', 'other'] as const;
export type MetricGroup = (typeof METRIC_GROUPS)[number];
const GROUPED: Record<Exclude<MetricGroup, 'other'>, string[]> = {
  volume: [
    'commits',
    'activeDays',
    'repos',
    'streak',
    'perDay',
    'busiestDay',
    'maxRepoCommits',
    'monthsWith20',
    'burst',
  ],
  rhythm: ['nightPct', 'dawnPct', 'weekendPct'],
  code: ['additions', 'deletions', 'deleteRatio', 'avgLines', 'biggest', 'files', 'langs', 'topLangPct'],
  messages: ['fixPct', 'featPct', 'docsPct', 'refactorPct', 'conventionalPct', 'wip', 'maxMsgLen', 'avgMsgLen'],
  collaboration: [
    'prs',
    'prsOpened',
    'mergedPct',
    'reviews',
    'reviewsReceived',
    'reviewRatio',
    'firstReviewHours',
    'network',
    'issuesOpened',
    'issuesClosed',
  ],
  delivery: ['greenPct', 'pipelines', 'pipelinesFixed', 'recoveryHours', 'pipelineMinutes'],
};
/** The group of a metric; those of modules are apart. */
export const metricGroup = (id: string): MetricGroup =>
  (Object.keys(GROUPED) as (keyof typeof GROUPED)[]).find((g) => GROUPED[g].includes(id)) ?? 'other';

/** How a metric spreads over the team: its lowest, middle and highest values. Null when nobody has it. */
export function spread(metric: string, people: readonly Person[]): { low: number; mid: number; high: number } | null {
  const def = getMetric(metric);
  const values = def
    ? people
        .map((p) => def.get(p.stats))
        .filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
        .sort((a, b) => a - b)
    : [];
  if (!values.length) return null;
  const at = values.length >> 1;
  const mid = values.length % 2 ? values[at]! : (values[at - 1]! + values[at]!) / 2;
  const round = (v: number) => Math.round(v * 100) / 100;
  return { low: round(values[0]!), mid: round(mid), high: round(values[values.length - 1]!) };
}

export interface Missing {
  /** The condition that is not met, in words. */ needs: string;
  /** What the person has, for a measure. */ has: number | null;
}
/** Why a person does not earn a badge: the parts of its condition they do not meet. */
export function whyNot(cond: Cond, stats: Stats, lang: ConditionLang): Missing[] {
  if (evalCond(cond, stats) === true) return [];
  if (cond && typeof cond === 'object' && 'all' in cond) return cond.all.flatMap((c) => whyNot(c, stats, lang));
  const metric = 'metric' in cond ? (getMetric(cond.metric)?.get(stats) ?? null) : null;
  return [{ needs: describeCond(cond, lang), has: metric === null ? null : Math.round(metric * 100) / 100 }];
}
/** The people who nearly earn a badge, the closest first. */
export function closest(
  d: BadgeDraft,
  people: readonly Person[],
  won: ReadonlySet<string>,
  lang: ConditionLang,
  n = 2,
): { person: Person; missing: Missing[] }[] {
  const cond = draftToCond(d.when);
  if (!cond || (!d.when.raw && d.when.items.some((i) => !itemToCond(i)))) return [];
  return people
    .filter((p) => !won.has(p.id))
    .map((p) => ({ person: p, ratio: condProgress(cond, p.stats).ratio }))
    .sort((a, b) => b.ratio - a.ratio)
    .slice(0, n)
    .map((x) => ({ person: x.person, missing: whyNot(cond, x.person.stats, lang) }))
    .filter((x) => x.missing.length);
}
