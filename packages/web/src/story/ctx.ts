import type { Stats, TFn, WrappedBundle } from '@git-wrapped/core';

/** Todo lo que necesita una pantalla (o una vista de detalle) para hablar con la persona. */
export interface Ctx { b: WrappedBundle; s: Stats; t: TFn; n: (v: number) => string; /** Decimal con un máximo de un decimal, según el idioma. */ d: (v: number) => string; locale: string; name: string }

/** Nombre traducido si existe; si no, el nombre propio de la regla (por idioma) o el identificador. */
export function label(x: Ctx, key: string, id: string, field: 'name' | 'description' = 'name'): string {
  const tr = x.t(key);
  if (tr !== key) return tr;
  const c = x.b.profile.custom?.[id]?.[field];
  if (typeof c === 'string') return c;
  if (c) return c[x.locale] ?? c[x.locale.split('-')[0] as string] ?? c.en ?? Object.values(c)[0] ?? id;
  return id;
}

/** Texto de una clave que puede no existir: devuelve null en lugar de la propia clave. */
export function maybe(x: Ctx, key: string, vars?: Record<string, string | number>): string | null {
  const v = x.t(key, vars);
  return v === key ? null : v;
}

const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
export const monthName = (locale: string, ym: string): string => new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(utc(`${ym}-01`));
export const monthLong = (locale: string, ym: string): string => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(utc(`${ym}-01`));
export const dayLabel = (locale: string, iso: string): string => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(utc(iso));
export const dayLong = (locale: string, iso: string): string => new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(utc(iso));
export const weekdayShort = (locale: string, iso: string): string => new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(utc(iso));

/** Meses (AAAA-MM) que cubre el periodo, hasta 12. */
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

/** Suma o resta días a una fecha AAAA-MM-DD. */
export const addDays = (iso: string, n: number): string => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
/** Día de la semana (0 = lunes) de una fecha AAAA-MM-DD. */
export const weekdayOf = (iso: string): number => (utc(iso).getUTCDay() + 6) % 7;
