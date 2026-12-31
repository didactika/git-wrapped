/** Small formatters shared by the administration pages. All of them follow the language of the interface. */
/** Thousands are always separated, also in four figures, where some languages would not. */
export const numberFmt = (locale: string, options?: Intl.NumberFormatOptions) =>
  new Intl.NumberFormat(locale, { ...options, useGrouping: 'always' } as unknown as Intl.NumberFormatOptions);
export const compactFmt = (locale: string) =>
  new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
export const monthText = (locale: string, ym: string, style: 'short' | 'long' = 'short'): string => {
  if (!/^\d{4}-\d{2}$/.test(ym)) return ym;
  return new Intl.DateTimeFormat(locale, {
    month: style,
    year: style === 'short' ? '2-digit' : 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${ym}-01T00:00:00Z`));
};
export const monthsShort = (locale: string): string[] =>
  Array.from({ length: 12 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, i, 1))),
  );
export const monthsLong = (locale: string): string[] =>
  Array.from({ length: 12 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, i, 1))),
  );
export const dateText = (locale: string, iso: string | null | undefined, withTime = false): string => {
  if (!iso) return '–';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  return Number.isNaN(d.getTime())
    ? '–'
    : new Intl.DateTimeFormat(
        locale,
        withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium', timeZone: 'UTC' },
      ).format(d);
};
/** «3 days ago», «in 2 days». */
export function relative(locale: string, when: Date, now = new Date()): string {
  const s = (when.getTime() - now.getTime()) / 1000;
  const f = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const abs = Math.abs(s);
  if (abs < 60) return f.format(Math.round(s), 'second');
  if (abs < 3600) return f.format(Math.round(s / 60), 'minute');
  if (abs < 86400) return f.format(Math.round(s / 3600), 'hour');
  if (abs < 86400 * 45) return f.format(Math.round(s / 86400), 'day');
  return f.format(Math.round(s / (86400 * 30)), 'month');
}
export const firstName = (name: string): string =>
  name
    .replace(/\(.*?\)/g, '')
    .trim()
    .split(/\s+/)[0] || name;
export const initialsOf = (name: string): string =>
  name
    .replace(/\(.*?\)/g, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? '')
    .join('')
    .toUpperCase() || '?';
