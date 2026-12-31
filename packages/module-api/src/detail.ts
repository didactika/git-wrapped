/**
 * Model of the detail views: plain data, no DOM. A view is a header plus a list of blocks; every row, bar or chip with `to`
 * opens another view (the key is resolved by the module that owns that kind of key, or by the engine).
 */

export interface Metric {
  label: string;
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  note?: string;
}
/** A point of a series. `label` is the mark on the axis and `text` what is read when it is focused. */
export interface Point {
  label: string;
  value: number;
  text: string;
  to?: string;
  current?: boolean;
  /** Part of the value drawn apart (for example, the failures inside a total). */ fail?: number;
}
/** Legend of a stacked series: what the total without the part is, and what the part is. */
export interface Stack {
  rest: string;
  part: string;
}
export interface Row {
  label: string;
  value?: string;
  sub?: string;
  /** 0..1, length of the bar. */ share?: number;
  to?: string;
  current?: boolean;
  lead?: string;
}
export interface Chip {
  label: string;
  to?: string;
  on?: boolean;
}
export interface Part {
  label: string;
  value: string;
  target: string;
  met: boolean;
}

export type Block =
  | { kind: 'metrics'; items: Metric[] }
  | { kind: 'ring'; ratio: number; value: string; label: string }
  | { kind: 'series'; title?: string; style: 'bars' | 'line'; points: Point[]; stack?: Stack }
  | { kind: 'ranking'; title?: string; rows: Row[] }
  | { kind: 'list'; title?: string; rows: Row[] }
  | { kind: 'chips'; title?: string; chips: Chip[] }
  | { kind: 'progress'; title?: string; ratio: number; caption: string; parts: Part[] }
  | { kind: 'text'; text: string };

export interface DetailView {
  /** Key it was asked with (`day:2025-03-04`). */
  key: string;
  kicker?: string;
  title: string;
  subtitle?: string;
  /** Name of a badge icon or an emblem; a dot is drawn when it is missing. */
  icon?: string;
  /** Palette of the sheet of this view; the one of the screen it was opened from by default. */
  tone?: Tone;
  /** Shape, colour and own image (a `data:` URI) of the medal of a badge. */
  look?: { shape?: string; color?: string; image?: string; locked?: boolean };
  /** CSS colour of the medal of the header; the primary one by default. */
  accent?: string;
  blocks: Block[];
}

/** Palettes of a sheet: each has its AA version for the light and the dark theme (`data-tone`). */
export const TONES = ['blue', 'orange', 'violet', 'mint', 'pink', 'lemon', 'cyan', 'slate'] as const;
export type Tone = (typeof TONES)[number];
/** The palette of a screen: its background, or its highlight colour when the background is ink or lemon. */
export function toneOf(c: readonly string[]): Tone {
  const main = c[0] === 'ink' || c[0] === 'lemon' ? c[2] : c[0];
  return TONES.find((v) => v === main) ?? 'slate';
}
/** Colour of each language on the languages screen, by rank (the rest, neutral). */
export const LANG_COLORS = ['lemon', 'pink', 'mint', 'orange', 'white'] as const;
export const langTone = (rank: number): Tone => TONES.find((v) => v === LANG_COLORS[rank]) ?? 'slate';

export const metrics = (...items: Metric[]): Block => ({ kind: 'metrics', items });
export const ring = (ratio: number, value: string, label: string): Block => ({
  kind: 'ring',
  ratio: Math.max(0, Math.min(1, ratio)),
  value,
  label,
});
export const series = (points: Point[], title?: string, style: 'bars' | 'line' = 'bars', stack?: Stack): Block => ({
  kind: 'series',
  title,
  style,
  points,
  ...(stack ? { stack } : {}),
});
export const ranking = (rows: Row[], title?: string): Block => ({ kind: 'ranking', title, rows });
export const list = (rows: Row[], title?: string): Block => ({ kind: 'list', title, rows });
export const chips = (items: Chip[], title?: string): Block => ({ kind: 'chips', title, chips: items });
export const progress = (ratio: number, caption: string, parts: Part[], title?: string): Block => ({
  kind: 'progress',
  title,
  ratio: Math.max(0, Math.min(1, ratio)),
  caption,
  parts,
});
export const text = (t: string): Block => ({ kind: 'text', text: t });

/** Key of a view: `kind:argument`. */
export const keyOf = (kind: string, arg = ''): string => (arg ? `${kind}:${arg}` : kind);
export function parseKey(key: string): { kind: string; arg: string } {
  const i = key.indexOf(':');
  return i < 0 ? { kind: key, arg: '' } : { kind: key.slice(0, i), arg: key.slice(i + 1) };
}
