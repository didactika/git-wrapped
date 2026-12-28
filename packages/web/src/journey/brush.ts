import { clamp } from './scale';

/** Window, zoom and brush arithmetic of the time charts. A window is a stretch [a, b] of the axis (days); the domain is the whole axis. */
export interface Win { a: number; b: number }

/** Moves the window inside the domain without changing its width (or reduces it to the domain when it is wider). */
export function clampWin(w: Win, dom: Win, minSpan = 1): Win {
  const dspan = dom.b - dom.a;
  const span = clamp(w.b - w.a, Math.min(minSpan, dspan), dspan);
  const a = clamp(w.a, dom.a, dom.b - span);
  return { a, b: a + span };
}

/** Zooms around a point: `anchor` is where the pointer is (0 left, 1 right of the window) and `factor` above 1 zooms in. */
export function zoomWin(w: Win, dom: Win, anchor: number, factor: number, minSpan = 7): Win {
  const span = w.b - w.a;
  const next = clamp(span / factor, Math.min(minSpan, dom.b - dom.a), dom.b - dom.a);
  const pivot = w.a + span * clamp(anchor, 0, 1);
  const a = pivot - next * clamp(anchor, 0, 1);
  return clampWin({ a, b: a + next }, dom, minSpan);
}

/** Pans by a fraction of the window width (negative is to the left). */
export const panWin = (w: Win, dom: Win, frac: number): Win => clampWin({ a: w.a + (w.b - w.a) * frac, b: w.b + (w.b - w.a) * frac }, dom);

/** A drag from x0 to x1 (pixels) as a range of whole days, in order and inside the window. A drag of less than `minPx` is a click: null. */
export function brushRange(x0: number, x1: number, invert: (px: number) => number, win: Win, minPx = 4): Win | null {
  if (Math.abs(x1 - x0) < minPx) return null;
  const a = invert(Math.min(x0, x1)); const b = invert(Math.max(x0, x1));
  const lo = Math.floor(clamp(a, win.a, win.b)); const hi = Math.ceil(clamp(b, win.a, win.b));
  return hi > lo ? { a: lo, b: hi } : null;
}

/** Zoom factor of a pinch from the distance between the fingers at the start and now. */
export const pinchFactor = (d0: number, d1: number): number => (d0 > 0 && d1 > 0 ? d1 / d0 : 1);

/** Dragging a handle of the navigator: `edge` is which side moves. The other side stays and the window never gets narrower than `minSpan`. */
export function moveEdge(w: Win, dom: Win, edge: 'a' | 'b', v: number, minSpan = 7): Win {
  if (edge === 'a') return { a: clamp(v, dom.a, w.b - Math.min(minSpan, w.b - dom.a)), b: w.b };
  return { a: w.a, b: clamp(v, w.a + Math.min(minSpan, dom.b - w.a), dom.b) };
}

export const sameWin = (x: Win | null, y: Win | null): boolean => (x === null || y === null ? x === y : x.a === y.a && x.b === y.b);
