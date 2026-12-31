import type { Metric } from '../model';

/** What the blocks of a view need from their sheet. */
export interface BlockContext {
  reduce: boolean;
  metricText: (m: Metric, v: number) => string;
  /** What stops the animations of the view on show. */
  cancels: (() => void)[];
}
