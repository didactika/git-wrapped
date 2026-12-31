import type { DesignChoice } from './designs';

/** `open`: the years an administrator has enabled. `automaticFrom`: from this year on, each one opens by itself on its day. */
export interface YearsRule {
  open: 'all' | number[] | { last: number } | { from: number };
  automaticFrom?: number;
  closed: number[];
}

/** What the archive holds of a year. `older`: entries of an earlier statistics version; `changed`: computed with other inputs; `incomplete`: computed when not everything could be read. */
export interface ArchivedYear {
  year: number;
  people: number;
  older: number;
  changed: number;
  incomplete: number;
}

export interface YearsContext {
  now: Date;
  timezone: string;
  publishOn?: string | null;
  rollover?: string;
}

export interface YearSummary {
  key: string;
  year: string;
  start: string;
  end: string;
  /** A year after the current Wrapped: it is still under way, so it is never compared on its own with a whole year. */
  running?: boolean;
  /** The day the data was read, when the period had not ended by then. */
  until?: string;
  commits: number;
  additions: number;
  deletions: number;
  activeDays: number;
  streak: number;
  repos: number;
  langCount: number;
  langs: { name: string; pct: number; lines: number }[];
  /** Commits of each day of the period, by date (YYYY-MM-DD). */
  days: Record<string, number>;
  busiest: { date: string; commits: number } | null;
  archetype: string | null;
  modifier: string | null;
  badges: number;
  slides: number;
  reviewsGiven: number | null;
  reviewsReceived: number | null;
  prsMerged: number | null;
  nightPct: number;
  weekendPct: number;
  peakHour: number;
  hours: number[];
  weekdays: number[];
  monthly: { month: string; commits: number }[];
  repoList: { name: string; commits: number; additions: number }[];
  network: { login: string; count: number }[] | null;
}

/**
 * The summary as the light file holds it: the days of the calendar are the commits of each day counted from `start`, without
 * dates and without the zeros at the end. The commits of each month are not written: they are the sum of those days.
 */
export type StoredSummary = Omit<YearSummary, 'days' | 'monthly'> & { days: number[] };

/** A year in the light file. `file` is relative to data/people: «<id>/<year>.json», or an opaque «<name>.enc» on an encrypted site. */
export interface YearRef<S = YearSummary> {
  key: string;
  year: number;
  start: string;
  end: string;
  file: string;
  summary: S;
}

/** Totals of the published years only, which `over` names: they are not those of a whole career. */
export interface Totals {
  over: number[];
  commits: number;
  additions: number;
  deletions: number;
  activeDays: number;
  reviewsGiven: number;
  prsMerged: number;
  repos: number;
}

/** The file of a person in the site: everything about their years but the Wrapped of each one. */
export interface LightPerson<S = YearSummary> {
  v: 2;
  id: string;
  name: string;
  login?: string;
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
