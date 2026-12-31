export interface LocalTime {
  date: string; // YYYY-MM-DD in the chosen time zone
  hour: number;
  minute: number;
  second: number;
  weekday: number; // 0 = lunes
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function formatter(tz: string): Intl.DateTimeFormat {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      weekday: 'short',
    });
    fmtCache.set(tz, f);
  }
  return f;
}
const WD: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

export function localTime(iso: string, tz: string): LocalTime {
  const parts = formatter(tz).formatToParts(new Date(iso));
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '0';
  return {
    date: `${g('year')}-${g('month')}-${g('day')}`,
    hour: Number(g('hour')),
    minute: Number(g('minute')),
    second: Number(g('second')),
    weekday: WD[g('weekday')] ?? 0,
  };
}
