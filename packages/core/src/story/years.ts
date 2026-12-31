/**
 * Which years of an instance are published, and the light file of a person: what the site holds about all their years without
 * loading any of them. The build and the browser apply the same rule.
 */
import type { WrappedBundle } from './bundle';
import type { DesignChoice } from './designs';
import { dayOf, DEFAULT_ROLLOVER, resolvePeriod } from '../activity/period';
import type { PersonEvents } from '../activity/events.types';

/** `open`: the years an administrator has enabled. `automaticFrom`: from this year on, each one opens by itself on its day. */
export interface YearsRule { open: 'all' | number[] | { last: number } | { from: number }; automaticFrom?: number; closed: number[] }

/** What the archive holds of a year. `older`: entries of an earlier statistics version; `changed`: computed with other inputs; `incomplete`: computed when not everything could be read. */
export interface ArchivedYear { year: number; people: number; older: number; changed: number; incomplete: number }

export interface YearsContext { now: Date; timezone: string; publishOn?: string | null; rollover?: string }

/**
 * The day (YYYY-MM-DD) the Wrapped of a year is generated: `publish_on` of that year, or of the following one when the day comes
 * before the change of year; without `publish_on`, the first of January that follows it.
 */
export function opensOn(year: number, c: Pick<YearsContext, 'publishOn' | 'rollover'>): string {
  if (!c.publishOn) return `${year + 1}-01-01`;
  return `${c.publishOn < (c.rollover ?? DEFAULT_ROLLOVER) ? year + 1 : year}-${c.publishOn}`;
}

/** The year of the current Wrapped (the one that has just ended until the day of the change). */
const currentYear = (c: YearsContext): number => Number(resolvePeriod({ mode: 'calendar-year', rollover: c.rollover }, c.now, c.timezone).label);

export function yearAvailable(rule: YearsRule, year: number, c: YearsContext): boolean {
  if (rule.closed.includes(year)) return false;
  const { open } = rule;
  if (open === 'all') return true;
  if (Array.isArray(open)) { if (open.includes(year)) return true; } else if ('from' in open) { if (year >= open.from) return true; } else {
    const main = currentYear(c);
    if (year <= main && year > main - open.last) return true;
  }
  return rule.automaticFrom !== undefined && year >= rule.automaticFrom && dayOf(c.now.toISOString(), c.timezone) >= opensOn(year, c);
}

/** The next year that will open by itself, and its day. null when no year will. */
export function nextYear(rule: YearsRule, c: YearsContext): { year: number; date: string } | null {
  if (rule.automaticFrom === undefined) return null;
  const today = dayOf(c.now.toISOString(), c.timezone);
  const last = Math.max(rule.automaticFrom, currentYear(c)) + rule.closed.length + 1;
  for (let year = rule.automaticFrom; year <= last; year++) {
    const date = opensOn(year, c);
    if (date > today && !rule.closed.includes(year) && !yearAvailable(rule, year, c)) return { year, date };
  }
  return null;
}

/**
 * What happened in the years that are not published is left out before anything is computed. A change opened in one of them and
 * merged in a published year is kept: its merge belongs to the published one.
 */
export function eventsOfYears(events: PersonEvents, shown: (date: string) => boolean): PersonEvents {
  return {
    ...events,
    commits: events.commits.filter((e) => shown(e.date)),
    pulls: events.pulls.filter((p) => shown(p.createdAt) || (!!p.mergedAt && shown(p.mergedAt))),
    reviews: events.reviews.filter((e) => shown(e.date)),
    issues: events.issues.filter((i) => shown(i.createdAt)),
    pipelines: events.pipelines.filter((e) => shown(e.date)),
  };
}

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
 * The summary as the light file holds it: the days of the calendar are the commits of each day counted from `start`, without
 * dates and without the zeros at the end. The commits of each month are not written: they are the sum of those days.
 */
export type StoredSummary = Omit<YearSummary, 'days' | 'monthly'> & { days: number[] };

const DAY_MS = 86_400_000;
const dayIndex = (start: string, date: string): number => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY_MS);

export function packSummary(s: YearSummary): StoredSummary {
  const counts: number[] = [];
  for (const [date, n] of Object.entries(s.days)) if (n) counts[dayIndex(s.start, date)] = n;
  const { monthly: _monthly, ...rest } = s;
  return { ...rest, days: Array.from(counts, (n) => n ?? 0) };
}

export function unpackSummary(s: StoredSummary): YearSummary {
  const first = Date.parse(`${s.start}T00:00:00Z`);
  const days: Record<string, number> = {};
  const months = new Map<string, number>();
  s.days.forEach((n, i) => {
    if (!n) return;
    const date = new Date(first + i * DAY_MS).toISOString().slice(0, 10);
    days[date] = n;
    months.set(date.slice(0, 7), (months.get(date.slice(0, 7)) ?? 0) + n);
  });
  return { ...s, days, monthly: [...months].map(([month, commits]) => ({ month, commits })) };
}

/** A year in the light file. `file` is relative to data/people: «<id>/<year>.json», or an opaque «<name>.enc» on an encrypted site. */
export interface YearRef<S = YearSummary> { key: string; year: number; start: string; end: string; file: string; summary: S }

/** Totals of the published years only, which `over` names: they are not those of a whole career. */
export interface Totals { over: number[]; commits: number; additions: number; deletions: number; activeDays: number; reviewsGiven: number; prsMerged: number; repos: number }

export function totalsOf(years: readonly YearRef<Omit<YearSummary, 'days' | 'monthly'>>[]): Totals {
  const sum = (of: (s: Omit<YearSummary, 'days' | 'monthly'>) => number | null) => years.reduce((n, y) => n + (of(y.summary) ?? 0), 0);
  return {
    over: years.map((y) => y.year), commits: sum((s) => s.commits), additions: sum((s) => s.additions), deletions: sum((s) => s.deletions), activeDays: sum((s) => s.activeDays),
    reviewsGiven: sum((s) => s.reviewsGiven), prsMerged: sum((s) => s.prsMerged), repos: new Set(years.flatMap((y) => y.summary.repoList.map((r) => r.name))).size,
  };
}

/** The file of a person in the site: everything about their years but the Wrapped of each one. */
export interface LightPerson<S = YearSummary> {
  v: 2; id: string; name: string; login?: string;
  /** Key of the current Wrapped among `years`; null when there is none. */
  current: string | null;
  years: YearRef<S>[];
  /** The next year that will be published by itself. */
  next: { year: number; date: string } | null;
  totals: Totals;
  /** Only for an administrator of an encrypted instance: their own years that are not published yet. */
  preview?: (YearRef<S> & { design?: DesignChoice })[];
  /** Only in an encrypted file (`admin_by_link`): its personal link also administers. */
  admin?: true;
  /** Only in an encrypted file: an administrator who has no Wrapped. */
  noWrapped?: true;
}

/** A light file as it is in the site. */
export type StoredPerson = LightPerson<StoredSummary>;

export function unpackPerson(p: StoredPerson): LightPerson {
  const unpack = (y: YearRef<StoredSummary>): YearRef => ({ ...y, summary: unpackSummary(y.summary) });
  const { years, preview, ...rest } = p;
  return { ...rest, years: years.map(unpack), ...(preview ? { preview: preview.map(unpack) } : {}) };
}
