/** The scenes built out of the sprites: hills, ground, the title landscape and the background. */
import { cells } from './pixel';
import { HERO, MILL } from './sprites';
import { COIN, MOON, CLOUD, TREE, BUSH } from './props';

/** A repeatable sequence in 0..1. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rect = (c: string, x: number, y: number, w: number, h: number) =>
  `<path class="c-${c}" d="M${x} ${y}h${w}v${h}h${-w}z"/>`;
/** A sprite placed in a scene, its feet or top left corner at (x, y). */
export const at = (rows: readonly string[], x: number, y: number, cls = ''): string =>
  `<g transform="translate(${x} ${y})"><g${cls ? ` class="${cls}"` : ''}>${cells(rows)}</g></g>`;

/** Hills as stepped silhouettes: `top` rows high at most, standing on the line `base`. */
function hills(c: string, cols: number, base: number, top: number, seed: number, step: number): string {
  const r = seeded(seed);
  let h = Math.round(top * 0.5);
  let d = '';
  for (let x = 0; x < cols; x += step) {
    h = Math.max(2, Math.min(top, h + Math.round((r() - 0.5) * top * 0.55)));
    d += `M${x} ${base - h}h${step}v${h}h${-step}z`;
  }
  return `<path class="c-${c}" d="${d}"/>`;
}

/** A row of ground: grass on earth with its joints. */
export function ground(cols: number, y: number, rows: number): string {
  let out = rect('d', 0, y, cols, rows) + rect('m', 0, y, cols, 2) + rect('g', 0, y + 2, cols, 1);
  for (let x = 0; x < cols; x += 4) out += rect('g', x, y + 2, 2, 1);
  let j = '';
  for (let row = 0; y + 4 + row * 4 < y + rows; row++) {
    j += `M0 ${y + 6 + row * 4}h${cols}v1h${-cols}z`;
    for (let x = row % 2 ? 4 : 0; x < cols; x += 8) j += `M${x} ${y + 3 + row * 4}h1v3h-1z`;
  }
  return `${out}<path class="c-k faint" d="${j}"/>`;
}

export interface Scene {
  cls: string;
  cols: number;
  rows: number;
  body: string;
  align?: 'bottom' | 'middle';
}
/** A drawn scene that fills its box, cropping at the sides so the cell stays square. */
export const scene = (s: Scene): string =>
  `<svg class="ar-scene ${s.cls}" viewBox="0 0 ${s.cols} ${s.rows}" preserveAspectRatio="xMidY${s.align === 'middle' ? 'Mid' : 'Max'} slice" shape-rendering="crispEdges" aria-hidden="true">${s.body}</svg>`;

/** The landscape of the title: sky, two ranges of hills, ground, the way ahead and the hero on it. */
export function landscape(cls: string, cols: number, rows: number): string {
  const gy = rows - 12;
  const r = seeded(7 + cols);
  let stars = '';
  for (let i = 0; i < cols * 0.6; i++)
    stars += rect(r() < 0.2 ? 'y' : 'w', Math.floor(r() * cols), Math.floor(r() * (rows * 0.42)), 1, 1);
  const mid = Math.floor(cols / 2);
  // Ledges of turf in the air, each a little higher than the last, on the way to the mill.
  const ledge = (x: number, y: number) =>
    rect('k', x, y, 12, 5) +
    rect('m', x + 1, y + 1, 10, 1) +
    rect('g', x + 1, y + 2, 10, 1) +
    rect('d', x + 1, y + 3, 10, 1);
  const ledges = ledge(mid + 6, gy - 24) + ledge(mid + 20, gy - 34);
  return scene({
    cls,
    cols,
    rows,
    body:
      `<g class="tw">${stars}</g>${at(MOON, cols - 24, 6)}${at(CLOUD, 6, 16, 'float')}${at(CLOUD, cols - 44, 27, 'float late')}` +
      hills('v', cols, gy, 26, 11, 4) +
      hills('b', cols, gy, 14, 5, 3) +
      at(MILL, cols - 25, gy - 15) +
      at(TREE, 4, gy - 11) +
      at(BUSH, 18, gy - 5) +
      at(TREE, cols - 40, gy - 11) +
      ledges +
      at(COIN, mid + 22, gy - 43, 'bob') +
      at(HERO, mid - 16, gy - 16, 'hero bob') +
      at(COIN, mid + 2, gy - 12, 'bob late') +
      ground(cols, gy, 12),
  });
}

/** The background of every screen: a few lit cells that blink. */
export function sky(): string {
  const r = seeded(31);
  let a = '';
  let b = '';
  for (let i = 0; i < 46; i++) {
    const x = Math.floor(r() * 100);
    const y = Math.floor(r() * 100);
    const d = `M${x} ${y}h.5v.5h-.5z`;
    if (i % 2) a += d;
    else b += d;
  }
  return `<svg class="ar-sky" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges"><path d="${a}"/><path class="late" d="${b}"/></svg>`;
}
