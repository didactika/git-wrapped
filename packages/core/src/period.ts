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

/** Convierte la configuración de periodo en fechas concretas. `today` permite probarlo. */
export function resolvePeriod(cfg: PeriodConfig, today: Date = new Date()): ResolvedPeriod {
  const t = utc(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const year = cfg.year ?? t.getUTCFullYear();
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

/** Verdadero si la fecha ISO cae dentro del periodo (inclusive). */
export function inPeriod(dateIso: string, start: string, end: string): boolean {
  const d = dateIso.slice(0, 10);
  return d >= start && d <= end;
}
