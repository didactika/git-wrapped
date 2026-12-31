import type { Gran } from './data.types';

/** What the person has pinned in a chart: the detail panel shows it. */
export type Pin =
  | { kind: 'bucket'; a: number; b: number; g: Gran }
  | { kind: 'day'; o: number }
  | { kind: 'year'; key: string }
  | { kind: 'month'; key: string; m: number }
  | { kind: 'hour'; h: number }
  | { kind: 'weekday'; d: number }
  | { kind: 'lang'; name: string; year: string | null }
  | { kind: 'repo'; name: string; year: string | null };
