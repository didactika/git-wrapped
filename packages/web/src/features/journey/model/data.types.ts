export type Gran = 'day' | 'week' | 'month';

export interface DaySeries {
  /** Ordinal of the first day; the day at index i is start + i. */
  start: number;
  /** Commits of each day (0 where there is nothing, or the day belongs to a year that is left out). */
  counts: number[];
  /** True for the days of a chosen year. */
  included: boolean[];
}

export interface Bucket {
  /** First day (ordinal) and the day after the last. */
  a: number;
  b: number;
  value: number;
  included: boolean;
}

export interface Streak {
  a: number;
  b: number;
  len: number;
}

export interface RangeStats {
  commits: number;
  days: number;
  activeDays: number;
  busiest: { o: number; n: number } | null;
  streak: Streak | null;
  perActiveDay: number;
  weekdays: number[];
  weeks: number;
}

/** Commits per day of the year for the calendar: week columns and weekday rows. */
export interface CalCell {
  o: number;
  n: number;
  col: number;
  row: number;
  inRange: boolean;
}
