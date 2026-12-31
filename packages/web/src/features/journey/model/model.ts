import type { Gran } from './data.types';
import type { Win } from '../lib/brush.types';
import type { Pin } from './model.types';

export const samePin = (a: Pin | null, b: Pin | null): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The state shared by the cards of the explorer. */
export interface Filters {
  years: ReadonlySet<string>;
  repos: ReadonlySet<string>;
  range: Win | null;
}
