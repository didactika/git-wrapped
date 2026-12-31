/** Scales and number helpers for the statistics charts. Pure functions: nothing here touches the page. */

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, p: number): number => a + (b - a) * p;

/** A «nice» number (1, 2, 5 times a power of ten) near `range`, rounded or taken as the next one up (Heckbert). */
export function niceNum(range: number, round: boolean): number {
  if (!(range > 0) || !Number.isFinite(range)) return 1;
  const exp = Math.floor(Math.log10(range));
  const f = range / 10 ** exp;
  const nf = round ? (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) : f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nf * 10 ** exp;
}

export interface Ticks {
  ticks: number[];
  min: number;
  max: number;
  step: number;
}

/** Round axis ticks that cover [min, max], about `count` of them. The axis starts at 0 when min is 0 or more and close to it. */
export function niceTicks(min: number, max: number, count = 5): Ticks {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { ticks: [0, 1], min: 0, max: 1, step: 1 };
  if (max < min) [min, max] = [max, min];
  if (min === max) {
    if (max === 0) return { ticks: [0, 1], min: 0, max: 1, step: 1 };
    const pad = Math.abs(max) * 0.1 || 1;
    min -= pad;
    max += pad;
  }
  const step = niceNum(niceNum(max - min, false) / Math.max(1, count - 1), true);
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v / step) * step);
  return { ticks, min: lo, max: hi, step };
}

export interface Linear {
  (v: number): number;
  invert: (p: number) => number;
  d0: number;
  d1: number;
  r0: number;
  r1: number;
}
/** A straight mapping from a domain to a range. It also goes backwards (`invert`), which the cursor needs. */
export function linear(d0: number, d1: number, r0: number, r1: number): Linear {
  const k = d1 === d0 ? 0 : (r1 - r0) / (d1 - d0);
  const f = ((v: number) => r0 + (v - d0) * k) as Linear;
  f.invert = (p: number) => (k === 0 ? d0 : d0 + (p - r0) / k);
  f.d0 = d0;
  f.d1 = d1;
  f.r0 = r0;
  f.r1 = r1;
  return f;
}

/** Index of the first element that is not less than x, in a sorted array. */
export function bisectLeft(arr: ArrayLike<number>, x: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if ((arr[m] as number) < x) lo = m + 1;
    else hi = m;
  }
  return lo;
}

/** Index of the element nearest to x, in a sorted array. */
export function nearestIndex(arr: ArrayLike<number>, x: number): number {
  if (!arr.length) return -1;
  const i = bisectLeft(arr, x);
  if (i <= 0) return 0;
  if (i >= arr.length) return arr.length - 1;
  return x - (arr[i - 1] as number) <= (arr[i] as number) - x ? i - 1 : i;
}

/** 1 234 567 becomes «1.2M» in the locale; small numbers stay whole. */
export function compact(n: number, locale: string): string {
  if (Math.abs(n) < 1000) return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(n);
  return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

/** Largest value of a list of numbers or nulls, never below `floor`. */
export const maxOf = (lists: (number | null | undefined)[][], floor = 0): number => {
  let m = floor;
  for (const l of lists) for (const v of l) if (typeof v === 'number' && v > m) m = v;
  return m;
};
