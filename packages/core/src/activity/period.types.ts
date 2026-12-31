export type PeriodMode =
  | 'calendar-year'
  | 'rolling-12-months'
  | 'half-year'
  | 'quarter'
  | 'three-years'
  | 'custom';

export interface PeriodConfig {
  mode: PeriodMode;
  year?: number;
  /** MM-DD, only with mode custom. */
  start?: string;
  months?: number;
  compare_previous?: boolean;
  /** MM-DD from which the new year is the current one (“calendar-year” without “year”). 02-01 by default. */
  rollover?: string;
}

export interface ResolvedPeriod {
  start: string;
  end: string;
  prevStart: string;
  prevEnd: string;
  months: number;
  label: string;
}
