import { dayOf, type WrappedBundle } from '@git-wrapped/core';
import type { PersonFile } from '../types';

export interface YearSummary {
  key: string; year: string; start: string; end: string;
  /** A year after the current Wrapped: it is still under way, so it is never compared on its own with a whole year. */
  running?: boolean;
  /** The day the data was read, when the period had not ended by then. */
  until?: string;
  commits: number; additions: number; deletions: number; activeDays: number; streak: number; repos: number; langCount: number;
  langs: { name: string; pct: number; lines: number }[];
  /** Commits of each day of the period, by date (YYYY-MM-DD). */
  days: Record<string, number>; busiest: { date: string; commits: number } | null;
  archetype: string | null; modifier: string | null; badges: number; slides: number;
  reviewsGiven: number | null; reviewsReceived: number | null; prsMerged: number | null;
  nightPct: number; weekendPct: number; peakHour: number;
  hours: number[]; weekdays: number[]; monthly: { month: string; commits: number }[];
  repoList: { name: string; commits: number; additions: number }[];
  network: { login: string; count: number }[] | null;
}

const arr = (n: number, v: number[] | undefined) => Array.from({ length: n }, (_, i) => v?.[i] ?? 0);

export function summarizeBundle(key: string, b: WrappedBundle): YearSummary {
  const s = b.stats;
  return {
    key, year: b.period.end.slice(0, 4), start: b.period.start, end: b.period.end,
    commits: s['volume.commits'], additions: s['volume.additions'], deletions: s['volume.deletions'], activeDays: s['volume.activeDays'], streak: s['streak.longest'],
    repos: s['volume.repos'], langCount: s['code.langCount'], langs: (s['code.languages'] ?? []).map((l) => ({ name: l.name, pct: l.pct, lines: l.lines ?? 0 })), days: s['calendar.days'] ?? {}, busiest: s['calendar.busiest'] ?? null,
    archetype: b.profile.archetype?.id ?? null, modifier: b.profile.modifier, badges: b.profile.badges.length, slides: b.slides.length,
    reviewsGiven: s['collab.reviewsGiven'], reviewsReceived: s['collab.reviewsReceived'], prsMerged: s['collab.prsMerged'],
    nightPct: s['rhythm.nightPct'], weekendPct: s['rhythm.weekendPct'], peakHour: s['rhythm.peakHour'],
    hours: arr(24, s['rhythm.hours']), weekdays: arr(7, s['rhythm.weekdays']), monthly: s['volume.monthly'] ?? [],
    repoList: (s['code.repos'] ?? []).map((r) => ({ name: r.name, commits: r.commits, additions: r.additions })), network: s['collab.network'] ?? null,
  };
}

/**
 * One summary per Wrapped of the person, oldest first. `asOf` (YYYY-MM-DD) is the day the data was read: a period that has not
 * ended by then carries it in `until`, and is only compared with the same days of another.
 */
export function summarize(pf: PersonFile, asOf?: string): YearSummary[] {
  const until = pf.bundles[pf.current]?.period.end;
  return Object.entries(pf.bundles).map(([k, b]) => ({ ...summarizeBundle(k, b), ...(until && b.period.start > until ? { running: true } : {}), ...(asOf && b.period.end > asOf && b.period.start <= asOf ? { until: asOf } : {}) })).sort((a, b) => (a.end < b.end ? -1 : a.end > b.end ? 1 : 0));
}

/** The day the data of a person was read: the day of the build or, after an update in the browser, of the latest commit. */
export function asOfDay(pf: PersonFile, cfg: { generatedAt: string; timezone: string }): string {
  const last = Object.keys(pf.bundles[pf.current]?.stats['calendar.days'] ?? {}).sort().pop() ?? '';
  const built = dayOf(cfg.generatedAt, cfg.timezone);
  return last > built ? last : built;
}

const DAY_MS = 86_400_000;
const dayNumber = (d: string): number => Math.floor(Date.parse(`${d}T00:00:00Z`) / DAY_MS);
const dayText = (n: number): string => new Date(n * DAY_MS).toISOString().slice(0, 10);

/** The last day of `y` that matches the days gone by of the running period `cur`. */
export const sameSpanEnd = (y: YearSummary, cur: YearSummary): string => dayText(dayNumber(y.start) + dayNumber(cur.until ?? cur.end) - dayNumber(cur.start));

/**
 * `y` cut to the days that have gone by of the running period `cur`, to compare like with like. Only what comes from the days can be
 * cut: commits, active days, streak, busiest day, months and weekdays. The other figures stay as they are and must not be compared.
 */
export function sameSpan(y: YearSummary, cur: YearSummary): YearSummary {
  const end = sameSpanEnd(y, cur);
  const days = Object.fromEntries(Object.entries(y.days).filter(([d]) => d >= y.start && d <= end));
  const active = Object.entries(days).filter(([, n]) => n > 0).sort(([a], [b]) => (a < b ? -1 : 1));
  let streak = 0; let run = 0; let last = Number.NaN; let busiest: YearSummary['busiest'] = null; const weekdays = new Array<number>(7).fill(0);
  const months = new Map<string, number>();
  for (const [d, n] of active) {
    const o = dayNumber(d); run = o === last + 1 ? run + 1 : 1; last = o; streak = Math.max(streak, run);
    if (!busiest || n > busiest.commits) busiest = { date: d, commits: n };
    const w = (new Date(o * DAY_MS).getUTCDay() + 6) % 7; weekdays[w] = (weekdays[w] as number) + n;
    months.set(d.slice(0, 7), (months.get(d.slice(0, 7)) ?? 0) + n);
  }
  return { ...y, end, days, commits: active.reduce((a, [, n]) => a + n, 0), activeDays: active.length, streak, busiest, weekdays, monthly: [...months].map(([month, commits]) => ({ month, commits })) };
}

export type MetricKey = 'commits' | 'activeDays' | 'streak' | 'additions' | 'reviewsGiven' | 'repos';
export const METRIC_KEYS: MetricKey[] = ['commits', 'activeDays', 'streak', 'additions', 'reviewsGiven', 'repos'];
export const metricOf = (y: YearSummary, k: MetricKey): number => (y[k] as number | null) ?? 0;

/** Change from one value to the next: the difference and, when the first is not zero, the percentage. */
export function change(from: number, to: number): { abs: number; pct: number | null } {
  return { abs: to - from, pct: from === 0 ? null : Math.round(((to - from) / from) * 100) };
}

/** Commits of every month of the chosen years, in time order. */
export function monthSeries(list: YearSummary[], years: ReadonlySet<string>): { month: string; commits: number }[] {
  const seen = new Map<string, number>();
  for (const y of list) if (years.has(y.key)) for (const m of y.monthly) seen.set(m.month, Math.max(seen.get(m.month) ?? 0, m.commits));
  return [...seen.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([month, commits]) => ({ month, commits }));
}

/** Sum of a 24 or 7 slot series over the chosen years. */
export function sumSeries(list: YearSummary[], years: ReadonlySet<string>, pick: 'hours' | 'weekdays'): number[] {
  const n = pick === 'hours' ? 24 : 7; const out = Array<number>(n).fill(0);
  for (const y of list) if (years.has(y.key)) y[pick].forEach((v, i) => { out[i] = (out[i] as number) + v; });
  return out;
}

/** The languages that matter over time: the top ones overall, the rest grouped as «other». Each row is a year with shares that add up to 100. */
export function languageSeries(list: YearSummary[], top = 6, other = 'Other'): { names: string[]; rows: { key: string; year: string; shares: Record<string, number> }[] } {
  const total = new Map<string, number>();
  for (const y of list) for (const l of y.langs) total.set(l.name, (total.get(l.name) ?? 0) + l.pct);
  const names = [...total.entries()].sort((a, b) => b[1] - a[1]).slice(0, top).map((e) => e[0]);
  const rows = list.map((y) => {
    const shares: Record<string, number> = {}; let rest = 0;
    for (const l of y.langs) { if (names.includes(l.name)) shares[l.name] = (shares[l.name] ?? 0) + l.pct; else rest += l.pct; }
    if (rest > 0.05) shares[other] = rest;
    return { key: y.key, year: y.year, shares };
  });
  return { names: rows.some((r) => r.shares[other]) ? [...names, other] : names, rows };
}

/** Repositories seen in any year, with their total commits, most worked first. */
export function allRepos(list: YearSummary[]): { name: string; commits: number }[] {
  const t = new Map<string, number>();
  for (const y of list) for (const r of y.repoList) t.set(r.name, (t.get(r.name) ?? 0) + r.commits);
  return [...t.entries()].map(([name, commits]) => ({ name, commits })).sort((a, b) => b.commits - a.commits || a.name.localeCompare(b.name));
}

/** Commits per year in the chosen repositories. */
export function repoByYear(list: YearSummary[], repos: ReadonlySet<string>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const y of list) out[y.key] = y.repoList.filter((r) => repos.has(r.name)).reduce((n, r) => n + r.commits, 0);
  return out;
}

export interface CompareRow { id: string; a: number; b: number; ch: { abs: number; pct: number | null } }
/** Side by side figures of two years. */
export function compare(x: YearSummary, y: YearSummary): CompareRow[] {
  // With a period under way, both are cut to the days gone by and only what can be cut is compared.
  const cur = y.until ? y : x.until ? x : null;
  const a = cur ? sameSpan(x, cur) : x; const b = cur ? sameSpan(y, cur) : y;
  const rows: [string, number, number][] = [
    ['commits', a.commits, b.commits], ['activeDays', a.activeDays, b.activeDays], ['streak', a.streak, b.streak], ['additions', a.additions, b.additions], ['deletions', a.deletions, b.deletions],
    ['repos', a.repos, b.repos], ['langCount', a.langCount, b.langCount], ['badges', a.badges, b.badges], ['reviewsGiven', a.reviewsGiven ?? 0, b.reviewsGiven ?? 0], ['reviewsReceived', a.reviewsReceived ?? 0, b.reviewsReceived ?? 0],
    ['nightPct', a.nightPct, b.nightPct], ['weekendPct', a.weekendPct, b.weekendPct],
  ];
  return rows.filter(([id]) => !cur || ['commits', 'activeDays', 'streak'].includes(id)).map(([id, v, w]) => ({ id, a: v, b: w, ch: change(v, w) }));
}
