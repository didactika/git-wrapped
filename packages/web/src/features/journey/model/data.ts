import type { YearSummary } from '../../../data/aggregate';
import { bisectLeft } from '../lib/scale';

/** Aggregations of the daily commits of a person: buckets by day, week or month, moving averages, peaks and streaks. All pure. */

export type Gran = 'day' | 'week' | 'month';
const DAY = 86_400_000;

/** Days since 1970-01-01 (UTC) of a YYYY-MM-DD date. */
export const ord = (date: string): number => Math.floor(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / DAY);
export const isoOf = (o: number): string => new Date(o * DAY).toISOString().slice(0, 10);
/** 0 is Monday, as in the rest of the statistics. */
export const weekdayOf = (o: number): number => (((o + 3) % 7) + 7) % 7;
const ym = (o: number): [number, number] => { const d = new Date(o * DAY); return [d.getUTCFullYear(), d.getUTCMonth()]; };
const monthStart = (y: number, m: number): number => Math.floor(Date.UTC(y, m, 1) / DAY);

export interface DaySeries {
  /** Ordinal of the first day; the day at index i is start + i. */
  start: number;
  /** Commits of each day (0 where there is nothing, or the day belongs to a year that is left out). */
  counts: number[];
  /** True for the days of a chosen year. */
  included: boolean[];
}

/** A contiguous run of days from the first to the last Wrapped, with the days of the years that are not chosen marked as excluded. */
export function buildDays(list: YearSummary[], years: ReadonlySet<string>): DaySeries {
  if (!list.length) return { start: 0, counts: [], included: [] };
  const start = Math.min(...list.map((y) => ord(y.start))); const end = Math.max(...list.map((y) => ord(y.end)));
  const n = Math.max(0, end - start + 1);
  const counts = new Array<number>(n).fill(0); const included = new Array<boolean>(n).fill(false);
  for (const y of list) {
    if (!years.has(y.key)) continue;
    const a = ord(y.start); const b = ord(y.end);
    for (let o = a; o <= b; o++) included[o - start] = true;
    for (const [d, c] of Object.entries(y.days)) { const i = ord(d) - start; if (i >= 0 && i < n && c > (counts[i] as number)) counts[i] = c; }
  }
  return { start, counts, included };
}

export interface Bucket {
  /** First day (ordinal) and the day after the last. */
  a: number; b: number;
  value: number; included: boolean;
}

/** Sums the days into buckets. A week starts on Monday and a month on its first day; the first and last are cut to the series. */
export function bucketize(ds: DaySeries, g: Gran): Bucket[] {
  const n = ds.counts.length; const out: Bucket[] = [];
  if (!n) return out;
  const end = ds.start + n;
  let a = ds.start;
  while (a < end) {
    let b: number;
    if (g === 'day') b = a + 1;
    else if (g === 'week') b = a + (7 - weekdayOf(a));
    else { const [y, m] = ym(a); b = monthStart(y, m + 1); }
    b = Math.min(b, end);
    let v = 0; let inc = false;
    for (let o = a; o < b; o++) { const i = o - ds.start; if (ds.included[i]) { inc = true; v += ds.counts[i] as number; } }
    out.push({ a, b, value: v, included: inc });
    a = b;
  }
  return out;
}

/** The buckets that touch the window [a, b) of days. */
export function visibleRange(buckets: Bucket[], a: number, b: number): [number, number] {
  const starts = buckets.map((x) => x.b);
  const i0 = Math.min(buckets.length, bisectLeft(starts, a + 1));
  let i1 = i0; while (i1 < buckets.length && (buckets[i1] as Bucket).a < b) i1++;
  return [i0, i1];
}

const BIN: Record<Gran, number> = { day: 1, week: 7, month: 30.4 };
const MIN_PX: Record<Gran, number> = { day: 5, week: 7, month: 14 };
/** The finest bucket that still leaves each one at least a few pixels wide. */
export function pickGranularity(spanDays: number, widthPx: number): Gran {
  for (const g of ['day', 'week'] as Gran[]) if ((spanDays / BIN[g]) * MIN_PX[g] <= widthPx) return g;
  return 'month';
}

/** Moving average over `win` buckets (centred, shorter at the ends); null where the bucket is left out. */
export function movingAverage(values: number[], included: boolean[], win: number): (number | null)[] {
  const h = Math.floor(win / 2);
  return values.map((_, i) => {
    if (!included[i]) return null;
    let s = 0; let c = 0;
    for (let k = Math.max(0, i - h); k <= Math.min(values.length - 1, i + h); k++) if (included[k]) { s += values[k] as number; c++; }
    return c ? s / c : null;
  });
}

/** The value of the same bucket one year before (52 weeks back for days and weeks), or null when that bucket is not in the data. */
export function lastYearValues(buckets: Bucket[], g: Gran): (number | null)[] {
  const by = new Map<number, Bucket>(); for (const x of buckets) by.set(x.a, x);
  return buckets.map((x) => {
    let key: number;
    if (g === 'month') { const [y, m] = ym(x.a); key = monthStart(y - 1, m); } else key = x.a - 364;
    const p = by.get(key);
    return p && p.included && x.included ? p.value : null;
  });
}

export interface Streak { a: number; b: number; len: number }
/** Runs of consecutive days with commits (b is the last day), longest first. */
export function topStreaks(ds: DaySeries, n = 3, from = ds.start, to = ds.start + ds.counts.length - 1): Streak[] {
  const out: Streak[] = []; let a = -1;
  const lo = Math.max(from, ds.start); const hi = Math.min(to, ds.start + ds.counts.length - 1);
  for (let o = lo; o <= hi + 1; o++) {
    const on = o <= hi && ds.included[o - ds.start] && (ds.counts[o - ds.start] as number) > 0;
    if (on && a < 0) a = o;
    else if (!on && a >= 0) { out.push({ a, b: o - 1, len: o - a }); a = -1; }
  }
  return out.sort((x, y) => y.len - x.len || x.a - y.a).slice(0, n);
}

export interface RangeStats {
  commits: number; days: number; activeDays: number; busiest: { o: number; n: number } | null;
  streak: Streak | null; perActiveDay: number; weekdays: number[]; weeks: number;
}
/** Figures of the days a..b (both included) that belong to a chosen year. */
export function rangeStats(ds: DaySeries, a: number, b: number): RangeStats {
  const lo = Math.max(a, ds.start); const hi = Math.min(b, ds.start + ds.counts.length - 1);
  let commits = 0; let days = 0; let active = 0; let busiest: RangeStats['busiest'] = null; const weekdays = new Array<number>(7).fill(0);
  for (let o = lo; o <= hi; o++) {
    const i = o - ds.start; if (!ds.included[i]) continue;
    days++; const c = ds.counts[i] as number; commits += c;
    if (c > 0) { active++; weekdays[weekdayOf(o)] = (weekdays[weekdayOf(o)] as number) + c; if (!busiest || c > busiest.n) busiest = { o, n: c }; }
  }
  return { commits, days, activeDays: active, busiest, streak: topStreaks(ds, 1, lo, hi)[0] ?? null, perActiveDay: active ? commits / active : 0, weekdays, weeks: days / 7 };
}

/** Commits of each month of the year (12 values) for one Wrapped; months with no data are null. */
export function monthsOfYear(y: YearSummary): (number | null)[] {
  const out: (number | null)[] = new Array(12).fill(null);
  const a = ord(y.start); const b = ord(y.end);
  for (let m = 0; m < 12; m++) {
    const yy = Number(y.end.slice(0, 4));
    const s = monthStart(yy, m); const e = monthStart(yy, m + 1) - 1;
    if (e < a || s > b) continue;
    out[m] = 0;
  }
  for (const [d, c] of Object.entries(y.days)) { const m = Number(d.slice(5, 7)) - 1; if (out[m] !== null) out[m] = (out[m] as number) + c; }
  return out;
}

/** Commits per day of the year for the calendar: week columns and weekday rows. */
export interface CalCell { o: number; n: number; col: number; row: number; inRange: boolean }
export function calendarCells(y: YearSummary): { cells: CalCell[]; cols: number; max: number; months: { col: number; m: number }[] } {
  const a = ord(y.start); const b = ord(y.end);
  const first = a - weekdayOf(a);
  const cells: CalCell[] = []; let max = 0; const months: { col: number; m: number }[] = [];
  let lastM = -1;
  for (let o = a; o <= b; o++) {
    const n = y.days[isoOf(o)] ?? 0; if (n > max) max = n;
    const col = Math.floor((o - first) / 7);
    cells.push({ o, n, col, row: weekdayOf(o), inRange: true });
    const [, m] = ym(o); if (m !== lastM) { months.push({ col, m }); lastM = m; }
  }
  return { cells, cols: Math.floor((b - first) / 7) + 1, max, months };
}

/** Level 0 to 4 of a day: 0 for none, then by quartiles of the days that have commits. */
export function levelOf(n: number, thresholds: number[]): number {
  if (n <= 0) return 0;
  let l = 1; for (const t of thresholds) if (n > t) l++;
  return Math.min(4, l);
}
/** Cut points between the levels 1..4: the 25th, 50th and 75th percentile of the days with commits. */
export function levelThresholds(values: number[]): number[] {
  const v = values.filter((x) => x > 0).sort((a, b) => a - b);
  if (!v.length) return [1, 2, 3];
  const q = (p: number) => v[Math.min(v.length - 1, Math.floor(p * v.length))] as number;
  return [q(0.25), q(0.5), q(0.75)];
}
