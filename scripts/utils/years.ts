/** Every figure of a value multiplied by a factor; names, dates, percentages and hours stay as they are. */
export function scaled(value: any, factor: number): any {
  if (typeof value === 'number') return Math.round(value * factor);
  if (Array.isArray(value)) return value.map((item) => scaled(item, factor));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        /login|name|date|month|pct|Pct|hour$/i.test(key) && typeof item !== 'object' ? item : scaled(item, factor),
      ]),
    );
  }
  return value;
}
