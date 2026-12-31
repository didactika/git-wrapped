import type { Gran } from './data';
import type { Win } from '../lib/brush';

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

export const samePin = (a: Pin | null, b: Pin | null): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The state shared by the cards of the explorer. */
export interface Filters { years: ReadonlySet<string>; repos: ReadonlySet<string>; range: Win | null }
