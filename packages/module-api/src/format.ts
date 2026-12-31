/** Date helpers for screens and detail views. They read the period of the bundle, never the clock. */
import type { WrappedBundle } from '@git-wrapped/core';

const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
export const monthName = (locale: string, ym: string): string =>
  new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(utc(`${ym}-01`));
export const monthLong = (locale: string, ym: string): string =>
  new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(utc(`${ym}-01`));
export const dayLabel = (locale: string, iso: string): string =>
  new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(utc(iso));

/** Months (YYYY-MM) covered by the period, up to 12. */
export function periodMonths(b: Pick<WrappedBundle, 'period'>): string[] {
  const out: string[] = [];
  const [y, m] = b.period.start.split('-').map(Number) as [number, number];
  const end = b.period.end.slice(0, 7);
  for (let i = 0; i < 12; i++) {
    const d = new Date(Date.UTC(y, m - 1 + i, 1));
    const ym = d.toISOString().slice(0, 7);
    out.push(ym);
    if (ym >= end) break;
  }
  return out;
}

/** Percentage of `part` over `total`, with one decimal. */
export const pctOf = (part: number, total: number): number => (total > 0 ? Math.round((part / total) * 1000) / 10 : 0);
