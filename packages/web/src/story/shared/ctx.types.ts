import type { Stats, TFn, WrappedBundle } from '@git-wrapped/core';

/** Everything a screen (or a detail view) needs to speak to the person. */
export interface Ctx {
  b: WrappedBundle;
  s: Stats;
  t: TFn;
  n: (v: number) => string;
  /** Decimal with at most one decimal place, by language. */ d: (v: number) => string;
  locale: string;
  name: string;
  /** Coarse pointer (finger). */ touch?: boolean;
  /** The design that draws the story. */ design?: string;
}
