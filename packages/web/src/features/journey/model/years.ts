import type { YearSummary } from '../../../data/aggregate';
import { monthsOfYear } from './data';

/** Aggregations by year for the cards of the explorer. All pure. */

/** How many years the explorer chooses to start with and draws one calendar each for: beyond them the charts stop being readable. */
export const YEARS_AT_ONCE = 5;
/** How many years get a line of their own in one chart: one per colour. */
export const YEARS_IN_LINES = 8;

/** The years the explorer starts with: the latest ones. `list` is oldest first. */
export const startYears = (list: YearSummary[]): Set<string> => new Set(list.slice(-YEARS_AT_ONCE).map((y) => y.key));

/** The chosen years in words: a run as «2022–2026», a few by name; null when only their number says it. */
export function yearsText(list: YearSummary[], years: ReadonlySet<string>): string | null {
  const at = list.flatMap((y, i) => (years.has(y.key) ? [i] : []));
  if (!at.length) return null;
  const first = list[at[0] as number] as YearSummary;
  const last = list[at[at.length - 1] as number] as YearSummary;
  if (at.length > 1 && (at[at.length - 1] as number) - (at[0] as number) === at.length - 1)
    return `${first.year}–${last.year}`;
  return at.length > 3 ? null : at.map((i) => (list[i] as YearSummary).year).join(', ');
}

/** Commits of each month of the year, one series per chosen year. */
export function monthlyByYear(
  list: YearSummary[],
  years: ReadonlySet<string>,
): { key: string; year: string; values: (number | null)[] }[] {
  return list.filter((y) => years.has(y.key)).map((y) => ({ key: y.key, year: y.year, values: monthsOfYear(y) }));
}

export interface LangStream {
  names: string[];
  years: { key: string; year: string }[];
  lines: Record<string, number[]>;
  share: Record<string, number[]>;
}
/** The languages over the chosen years. The `top` ones by lines overall keep their name and the rest add up as `other`. `lines` is what each language wrote (an estimate from the commits); `share` is its percentage of that year. */
export function languageStream(
  list: YearSummary[],
  years: ReadonlySet<string>,
  top: number,
  other: string,
): LangStream {
  const ys = list.filter((y) => years.has(y.key));
  const total = new Map<string, number>();
  for (const y of ys) for (const l of y.langs) total.set(l.name, (total.get(l.name) ?? 0) + (l.lines || l.pct));
  const names = [...total.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, top)
    .map((e) => e[0]);
  const lines: Record<string, number[]> = {};
  const share: Record<string, number[]> = {};
  const all = [...names, other];
  for (const n of all) {
    lines[n] = [];
    share[n] = [];
  }
  for (const y of ys) {
    const acc: Record<string, [number, number]> = {};
    for (const n of all) acc[n] = [0, 0];
    for (const l of y.langs) {
      const k = names.includes(l.name) ? l.name : other;
      const a = acc[k] as [number, number];
      a[0] += l.lines;
      a[1] += l.pct;
    }
    for (const n of all) {
      (lines[n] as number[]).push((acc[n] as [number, number])[0]);
      (share[n] as number[]).push((acc[n] as [number, number])[1]);
    }
  }
  const used = all.filter(
    (n) => (lines[n] as number[]).some((v) => v > 0) || (share[n] as number[]).some((v) => v > 0),
  );
  return { names: used, years: ys.map((y) => ({ key: y.key, year: y.year })), lines, share };
}

export interface RepoStack {
  names: string[];
  years: { key: string; year: string }[];
  values: Record<string, number[]>;
}
/** Commits per repository and year. `chosen` limits it to some repositories (empty means all); the `top` ones by commits keep their name and the rest add up as `other`. */
export function repoStack(
  list: YearSummary[],
  years: ReadonlySet<string>,
  chosen: ReadonlySet<string>,
  top: number,
  other: string,
): RepoStack {
  const ys = list.filter((y) => years.has(y.key));
  const total = new Map<string, number>();
  for (const y of ys)
    for (const r of y.repoList)
      if (!chosen.size || chosen.has(r.name)) total.set(r.name, (total.get(r.name) ?? 0) + r.commits);
  const names = [...total.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, top)
    .map((e) => e[0]);
  const hasRest = total.size > names.length;
  const all = hasRest ? [...names, other] : names;
  const values: Record<string, number[]> = {};
  for (const n of all) values[n] = [];
  for (const y of ys) {
    const acc: Record<string, number> = {};
    for (const n of all) acc[n] = 0;
    for (const r of y.repoList) {
      if (chosen.size && !chosen.has(r.name)) continue;
      const k = names.includes(r.name) ? r.name : other;
      if (k in acc) acc[k] = (acc[k] as number) + r.commits;
    }
    for (const n of all) (values[n] as number[]).push(acc[n] as number);
  }
  return { names: all, years: ys.map((y) => ({ key: y.key, year: y.year })), values };
}

/** The people the person works with, over the chosen years, most frequent first. */
export function networkTop(
  list: YearSummary[],
  years: ReadonlySet<string>,
  n: number,
): { login: string; count: number; byYear: Record<string, number> }[] {
  const m = new Map<string, { count: number; byYear: Record<string, number> }>();
  for (const y of list) {
    if (!years.has(y.key)) continue;
    for (const p of y.network ?? []) {
      const e = m.get(p.login) ?? { count: 0, byYear: {} };
      e.count += p.count;
      e.byYear[y.key] = p.count;
      m.set(p.login, e);
    }
  }
  return [...m.entries()]
    .map(([login, e]) => ({ login, ...e }))
    .sort((a, b) => b.count - a.count || a.login.localeCompare(b.login))
    .slice(0, n);
}

/** Sum of the 24 hours of the day over the chosen years. */
export function hoursOf(list: YearSummary[], years: ReadonlySet<string>): number[] {
  const out = new Array<number>(24).fill(0);
  for (const y of list)
    if (years.has(y.key))
      y.hours.forEach((v, i) => {
        out[i] = (out[i] as number) + v;
      });
  return out;
}

export interface Kpi {
  id: 'commits' | 'active' | 'streak' | 'busiest' | 'lines' | 'reviews';
  value: number;
  spark: (number | null)[];
  scoped: boolean;
}
/** Language shares of two years side by side: the change in percentage points of each language, biggest change first. */
export function languageShift(
  a: YearSummary,
  b: YearSummary,
  max = 8,
): { name: string; a: number; b: number; delta: number }[] {
  const m = new Map<string, { a: number; b: number }>();
  for (const l of a.langs) m.set(l.name, { a: l.pct, b: 0 });
  for (const l of b.langs) {
    const e = m.get(l.name) ?? { a: 0, b: 0 };
    e.b = l.pct;
    m.set(l.name, e);
  }
  return [...m.entries()]
    .map(([name, e]) => ({ name, a: e.a, b: e.b, delta: e.b - e.a }))
    .sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta) || x.name.localeCompare(y.name))
    .slice(0, max);
}
