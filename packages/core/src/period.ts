import type { PeriodConfig, ResolvedPeriod } from './types';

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

/** Día en que el año nuevo pasa a ser el actual cuando la configuración no dice otro. */
export const DEFAULT_ROLLOVER = '02-01';

/** El día de calendario (a medianoche UTC, para operar con él) que es en una zona horaria en un instante dado. */
function dayIn(tz: string, at: Date): Date {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(at);
  const of = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return utc(of('year'), of('month') - 1, of('day'));
}

/**
 * Convierte la configuración de periodo en fechas concretas. `today` permite probarlo y `tz` es la zona horaria en la que se cuenta el día.
 *
 * Con «calendar-year» y sin «year», el año que acaba de terminar sigue siendo el actual hasta el día `rollover` (MM-DD) del año
 * siguiente; con «01-01» el año nuevo es el actual desde su primer día.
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

/** El día (YYYY-MM-DD) que es en la zona horaria dada el instante de una fecha ISO. */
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

/** Verdadero si la fecha ISO cae dentro del periodo (inclusive), contando el día en la zona horaria dada. */
export function inPeriod(dateIso: string, start: string, end: string, tz = 'UTC'): boolean {
  const d = dayOf(dateIso, tz);
  return d >= start && d <= end;
}

/** El instante (ISO 8601) en que empieza un día en una zona horaria. */
export function startOfDay(day: string, tz = 'UTC'): string {
  const midnight = Date.parse(`${day}T00:00:00Z`);
  const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  /** Cuánto adelanta el reloj de la zona respecto a UTC en un instante. */
  const offset = (t: number): number => {
    const parts = f.formatToParts(new Date(t));
    const of = (type: string) => Number(parts.find((p) => p.type === type)!.value);
    return Date.UTC(of('year'), of('month') - 1, of('day'), of('hour'), of('minute'), of('second')) - t;
  };
  return new Date(midnight - offset(midnight - offset(midnight))).toISOString().replace('.000Z', 'Z');
}
