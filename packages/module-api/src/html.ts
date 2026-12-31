/** Helpers to write the HTML of a screen. Every text that is not written by the module itself goes through `esc`. */

export const esc = (s: unknown): string =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
  );

/** A line of text that rises from below, with a staggered delay. `html` must already be escaped. */
export const rv = (html: string, i = 0, cls = ''): string =>
  `<span class="rv${cls ? ' ' + cls : ''}" style="--i:${Number(i) || 0}"><span>${html}</span></span>`;

/** Highlighted text. `html` must already be escaped. */
export const hl = (html: string): string => `<span class="hl">${html}</span>`;

/** Odometer: every digit is a column that rolls to its value. */
export function odo(value: number, fmt: (n: number) => string): string {
  const s = fmt(value);
  let c = 0;
  let h = `<span class="odo" role="img" aria-label="${esc(s)}">`;
  for (const ch of s) {
    if (/\d/.test(ch)) {
      let st = '';
      // Each column takes the width of its final digit, so that no gap is left around a «1».
      for (let q = 0; q < 20; q++) st += `<i${q % 10 === Number(ch) ? ' class="f"' : ''}>${q % 10}</i>`;
      h += `<span class="col lead" aria-hidden="true" style="--d:${Number(ch) + 10};--c:${c++}"><span class="strip">${st}</span></span>`;
    } else h += `<span class="sep">${esc(ch)}</span>`;
  }
  return h + '</span>';
}

/** Badge icons (viewBox 24). */
export const IC: Record<string, string> = {
  arrows: '<path d="M4 9h13l-3-3M20 15H7l3 3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  spark: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',
  one: '<path d="M9 7l3-3v16"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  book: '<path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  triple: '<path d="M5 6l6 6-6 6M12 6l6 6-6 6"/>',
  bolt: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
  drops: '<path d="M8 4c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9zM17 10c2 2 3 3 3 5a3 3 0 0 1-6 0c0-2 1-3 3-5z"/>',
  eraser: '<path d="M4 16l9-9 6 6-6 6H8z"/><path d="M9 21h11"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  flame: '<path d="M12 2c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
  star: '<path d="M12 2l3 7 7 .6-5.3 4.8 1.6 7.1L12 17.8 5.7 21.5l1.6-7.1L2 9.6 9 9z"/>',
  crown: '<path d="M3 18h18l1-11-5 4-5-7-5 7-5-4z"/>',
  gift: '<rect x="4" y="9" width="16" height="11"/><path d="M12 9v11M4 13h16M12 9c-4 0-5-5-1-5 2 0 1 5 1 5zM12 9c4 0 5-5 1-5-2 0-1 5-1 5z"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
};
/** Only own keys of IC: an identifier such as «constructor» or «__proto__» never reaches the HTML. */
export const icon = (k: string): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true">${Object.hasOwn(IC, k) ? IC[k] : IC.star}</svg>`;

/** Deterministic pseudo-random generator (the same result with the same seed). */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Context passed to the functions that write a screen (see `ModuleCtx`); only what the helpers below need. */
interface HasCtx {
  has: (key: string) => boolean;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

/** `data-d` attribute if that detail view exists: without data no interaction is offered. */
export const dd = (x: Pick<HasCtx, 'has'>, key: string): string => (x.has(key) ? ` data-d="${esc(key)}"` : '');
/** «See more» button at the end of a screen (`inline`: inside a row of pills, without the entrance animation). Nothing if that view does not exist. */
export const more = (x: HasCtx, key: string, i: number, inline = false): string =>
  x.has(key)
    ? `<button type="button" class="dtl${inline ? '' : ' fi'}" data-more style="--i:${Number(i) || 0}" data-d="${esc(key)}"><span>${esc(x.t('d.more'))}</span></button>`
    : '';

/**
 * The three parts of a screen: the text on top (`paneA`), the visual (`paneV`) and the text below (`paneB`). In a tall stage
 * they stack in that order; in a wide one, both texts form a column and the visual takes the other half.
 */
export const paneA = (html: string): string => `<div class="pane pa">${html}</div>`;
export const paneV = (html: string): string => `<div class="pane pv">${html}</div>`;
export const paneB = (html: string): string => (html ? `<div class="pane pb">${html}</div>` : '');
