import type { TableData } from './a11y.types';

/** The words that announce a point: «label: name value, name value». Series with no value are left out. */
export function speak(label: string, values: { name: string; text: string | null }[]): string {
  return `${label}: ${values
    .filter((v) => v.text !== null)
    .map((v) => `${v.name} ${v.text}`)
    .join(', ')}`;
}

/** A table with one row per point and one column per series. */
export function seriesTable(
  corner: string,
  labels: string[],
  series: { name: string; values: (number | null)[] }[],
  fmt: (n: number) => string,
): TableData {
  return {
    head: [corner, ...series.map((s) => s.name)],
    rows: labels.map((l, i) => [
      l,
      ...series.map((s) => {
        const v = s.values[i];
        return v === null || v === undefined ? '' : fmt(v);
      }),
    ]),
  };
}

/** At most `max` rows: when there are more, every k-th, so a table of daily values does not run to thousands of lines. */
export function thin<T>(rows: T[], max: number): T[] {
  if (rows.length <= max) return rows;
  const k = Math.ceil(rows.length / max);
  return rows.filter((_, i) => i % k === 0);
}

/** Next index of a point when a key is pressed in a chart of `n` points, or null when the key does nothing. `page` is how far PageUp and PageDown go. */
export function keyStep(key: string, i: number, n: number, page = 10): number | null {
  if (n <= 0) return null;
  const at = i < 0 ? 0 : i;
  const to =
    key === 'ArrowRight' || key === 'ArrowDown'
      ? i < 0
        ? 0
        : at + 1
      : key === 'ArrowLeft' || key === 'ArrowUp'
        ? i < 0
          ? n - 1
          : at - 1
        : key === 'Home'
          ? 0
          : key === 'End'
            ? n - 1
            : key === 'PageUp'
              ? at - page
              : key === 'PageDown'
                ? at + page
                : null;
  return to === null ? null : Math.max(0, Math.min(n - 1, to));
}
