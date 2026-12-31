import type { PeriodConfig, ResolvedPeriod } from './period.types';

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d));

function addMonths(d: Date, n: number): Date {
  const r = utc(d.getUTCFullYear(), d.getUTCMonth() + n, 1);
  const last = utc(r.getUTCFullYear(), r.getUTCMonth() + 1, 0).getUTCDate();
  r.setUTCDate(Math.min(d.getUTCDate(), last));
  return r;
}
const addDays = (d: Date, n: number) => utc(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + n);

/** Day on which the new year becomes the current one when the configuration says no other. */
export const DEFAULT_ROLLOVER = '02-01';

/** The calendar day (at midnight UTC, to operate with it) it is in a time zone at a given instant. */
function dayIn(tz: string, at: Date): Date {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(at);
  const of = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return utc(of('year'), of('month') - 1, of('day'));
}

/**
 * Turns the period configuration into concrete dates. `today` allows testing it and `tz` is the time zone the day is counted in.
 *
 * With “calendar-year” and no “year”, the year that has just ended stays current until the day `rollover` (MM-DD) of the
 * following year; with “01-01” the new year is current from its first day.
 */
export function resolvePeriod(cfg: PeriodConfig, today: Date = new Date(), tz = 'UTC'): ResolvedPeriod {
  const t = dayIn(tz, today);
  const ended = cfg.mode === 'calendar-year' && iso(t).slice(5) < (cfg.rollover ?? DEFAULT_ROLLOVER);
  const year = cfg.year ?? t.getUTCFullYear() - (ended ? 1 : 0);
  let start: Date;
  let end: Date;
  let months: number;
  let label: string;

  switch (cfg.mode) {
    case 'rolling-12-months':
      months = 12;
      end = t;
      start = addDays(addMonths(t, -12), 1);
      label = `${iso(start)} – ${iso(end)}`;
      break;
    case 'half-year':
      months = 6;
      start = utc(year, 6, 1);
      end = utc(year, 11, 31);
      label = `${year} · H2`;
      break;
    case 'quarter':
      months = 3;
      start = utc(year, 9, 1);
      end = utc(year, 11, 31);
      label = `${year} · Q4`;
      break;
    case 'three-years':
      months = 36;
      start = utc(year - 2, 0, 1);
      end = utc(year, 11, 31);
      label = `${year - 2}–${year}`;
      break;
    case 'custom': {
      months = cfg.months ?? 12;
      const [mm, dd] = (cfg.start ?? '01-01').split('-').map(Number);
      let y = cfg.year;
      if (y === undefined) {
        const thisYear = utc(t.getUTCFullYear(), mm - 1, dd);
        y = thisYear <= t ? t.getUTCFullYear() : t.getUTCFullYear() - 1;
      }
      start = utc(y, mm - 1, dd);
      end = addDays(addMonths(start, months), -1);
      label = `${iso(start)} – ${iso(end)}`;
      break;
    }
    default:
      months = 12;
      start = utc(year, 0, 1);
      end = utc(year, 11, 31);
      label = String(year);
  }
  const prevEnd = addDays(start, -1);
  const prevStart = addMonths(start, -months);
  return { start: iso(start), end: iso(end), prevStart: iso(prevStart), prevEnd: iso(prevEnd), months, label };
}

const dayFormats = new Map<string, Intl.DateTimeFormat>();

/** The day (YYYY-MM-DD) it is in the given time zone at the instant of an ISO date. */
export function dayOf(dateIso: string, tz = 'UTC'): string {
  let f = dayFormats.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
    dayFormats.set(tz, f);
  }
  const at = new Date(dateIso);
  if (Number.isNaN(at.getTime())) return dateIso.slice(0, 10);
  const parts = f.formatToParts(at);
  const of = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${of('year')}-${of('month')}-${of('day')}`;
}

/** True if the ISO date falls inside the period (inclusive), counting the day in the given time zone. */
export function inPeriod(dateIso: string, start: string, end: string, tz = 'UTC'): boolean {
  const d = dayOf(dateIso, tz);
  return d >= start && d <= end;
}

/** The instant (ISO 8601) a day starts in a time zone. */
export function startOfDay(day: string, tz = 'UTC'): string {
  const midnight = Date.parse(`${day}T00:00:00Z`);
  const f = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  /** How far the clock of the zone is ahead of UTC at an instant. */
  const offset = (t: number): number => {
    const parts = f.formatToParts(new Date(t));
    const of = (type: string) => Number(parts.find((p) => p.type === type)!.value);
    return Date.UTC(of('year'), of('month') - 1, of('day'), of('hour'), of('minute'), of('second')) - t;
  };
  return new Date(midnight - offset(midnight - offset(midnight))).toISOString().replace('.000Z', 'Z');
}
