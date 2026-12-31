import { weekdayOf } from '../model/data';
/** Dates and ticks of the time axis. Days are ordinals (days since 1970-01-01, UTC). */
const DAY = 86_400_000;
const cache = new Map<string, Intl.DateTimeFormat>();
function dtf(locale: string, o: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const k = `${locale}|${JSON.stringify(o)}`;
  let f = cache.get(k);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, { ...o, timeZone: 'UTC' });
    cache.set(k, f);
  }
  return f;
}
const at = (o: number) => new Date(o * DAY);

export type DateStyle = 'full' | 'day' | 'monthYear' | 'month' | 'year' | 'weekday' | 'dayMonth';
const STYLES: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  full: { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' },
  day: { day: 'numeric', month: 'short', year: 'numeric' },
  dayMonth: { day: 'numeric', month: 'short' },
  monthYear: { month: 'long', year: 'numeric' },
  month: { month: 'short' },
  year: { year: 'numeric' },
  weekday: { weekday: 'long' },
};
export const fmtDate = (o: number, locale: string, style: DateStyle = 'day'): string =>
  dtf(locale, STYLES[style]).format(at(o));
/** «3 – 9 Mar 2025» for a stretch of days a to b (b included). */
export function fmtRange(a: number, b: number, locale: string): string {
  if (a >= b) return fmtDate(a, locale);
  try {
    return dtf(locale, STYLES.day).formatRange(at(a), at(b));
  } catch {
    return `${fmtDate(a, locale)} – ${fmtDate(b, locale)}`;
  }
}
export const fmtMonthShort = (m: number, locale: string): string =>
  dtf(locale, { month: 'short' }).format(new Date(Date.UTC(2024, m, 1)));
export const fmtWeekday = (d: number, locale: string, width: 'short' | 'long' = 'short'): string =>
  dtf(locale, { weekday: width }).format(new Date(Date.UTC(2024, 0, 1 + d)));

export interface TimeTick {
  o: number;
  label: string;
  major: boolean;
}

const startOfMonth = (y: number, m: number): number => Math.floor(Date.UTC(y, m, 1) / DAY);

/** Ticks for the stretch [a, b): the largest unit (days, weeks, months, years) that fits `maxTicks`. Years and January are major ticks. */
export function timeTicks(a: number, b: number, maxTicks: number, locale: string): TimeTick[] {
  const span = b - a;
  const out: TimeTick[] = [];
  const dayStep = [1, 2, 7, 14].find((s) => span / s <= maxTicks);
  if (dayStep) {
    const first = dayStep === 1 || dayStep === 2 ? a : a + ((7 - weekdayOf(a)) % 7); // weeks start on Monday
    for (let o = Math.ceil(first); o < b; o += dayStep)
      out.push({ o, label: fmtDate(o, locale, 'dayMonth'), major: new Date(o * DAY).getUTCDate() === 1 });
    return out;
  }
  const d0 = at(a);
  const y0 = d0.getUTCFullYear();
  const m0 = d0.getUTCMonth();
  const monthStep = [1, 2, 3, 6].find((s) => span / (30.4 * s) <= maxTicks);
  if (monthStep) {
    const startIdx = y0 * 12 + m0 + (d0.getUTCDate() > 1 ? 1 : 0);
    for (let k = Math.ceil(startIdx / monthStep) * monthStep; ; k += monthStep) {
      const yy = Math.floor(k / 12);
      const mm = ((k % 12) + 12) % 12;
      const o = startOfMonth(yy, mm);
      if (o >= b) break;
      out.push({ o, label: mm === 0 ? String(yy) : fmtMonthShort(mm, locale), major: mm === 0 });
    }
    return out;
  }
  const yearStep = [1, 2, 5, 10].find((s) => span / (365.25 * s) <= maxTicks) ?? 10;
  for (let y = Math.ceil((y0 + (a > startOfMonth(y0, 0) ? 1 : 0)) / yearStep) * yearStep; ; y += yearStep) {
    const o = startOfMonth(y, 0);
    if (o >= b) break;
    if (o < a) continue;
    out.push({ o, label: String(y), major: true });
  }
  return out;
}
