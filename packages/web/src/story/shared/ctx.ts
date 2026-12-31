import type { Stats, TFn, WrappedBundle } from '@git-wrapped/core';
import { numberFmt } from '../../features/admin/shared/format';

/** Everything a screen (or a detail view) needs to speak to the person. */
export interface Ctx { b: WrappedBundle; s: Stats; t: TFn; n: (v: number) => string; /** Decimal with at most one decimal place, by language. */ d: (v: number) => string; locale: string; name: string; /** Coarse pointer (finger). */ touch?: boolean; /** The design that draws the story. */ design?: string }

/**
 * How the story writes its numbers: grouped as on the rest of the site, both those a screen writes with `n` and `d` and
 * those a text takes as variables.
 */
export function figures(locale: string, t: TFn): Pick<Ctx, 'n' | 'd' | 't'> {
  const whole = numberFmt(locale); const decimal = numberFmt(locale, { maximumFractionDigits: 1 });
  const n = (v: number): string => whole.format(v);
  return { n, d: (v) => decimal.format(v), t: (key, vars) => t(key, vars, n) };
}

/** Translated name if there is one; else the rule's own name (by language) or the identifier. */
export function label(x: Ctx, key: string, id: string, field: 'name' | 'description' = 'name'): string {
  const tr = x.t(key);
  if (tr !== key) return tr;
  const c = x.b.profile.custom?.[id]?.[field];
  if (typeof c === 'string') return c;
  if (c) return c[x.locale] ?? c[x.locale.split('-')[0] as string] ?? c.en ?? Object.values(c)[0] ?? id;
  return id;
}

const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
export const monthName = (locale: string, ym: string): string => new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(utc(`${ym}-01`));
export const monthLong = (locale: string, ym: string): string => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(utc(`${ym}-01`));
export const dayLabel = (locale: string, iso: string): string => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(utc(iso));
export const dayLong = (locale: string, iso: string): string => new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(utc(iso));
export const weekdayShort = (locale: string, iso: string): string => new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(utc(iso));

/** Months (YYYY-MM) the period covers, up to 12. */
export function periodMonths(b: WrappedBundle): string[] {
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

/** Adds or subtracts days from a YYYY-MM-DD date. */
export const addDays = (iso: string, n: number): string => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
/** Weekday (0 = Monday) of a YYYY-MM-DD date. */
export const weekdayOf = (iso: string): number => (utc(iso).getUTCDay() + 6) % 7;
