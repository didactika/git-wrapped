/**
 * Pure logic of the player (no DOM): screen mode, stage size, grouping by acts and jumps.
 * Tested in Node; the engine only uses it.
 */

/** From this width the player is a landscape stage; below it, an upright screen. */
export const WIDE_MIN = 900;
export const WIDE_QUERY = `(min-width: ${WIDE_MIN}px)`;
/** Ratio of the landscape stage. */
export const STAGE_RATIO = 16 / 9;
/** The stage never grows wider than this: on huge screens it stays centred over the ambient background. */
export const STAGE_MAX_W = 2400;

/** From here (tablet) the screen uses the landscape composition; the sheets still rise from the bottom up to `WIDE_MIN`. */
export const TABLET_MIN = 641;
export const TABLET_QUERY = `(min-width: ${TABLET_MIN}px)`;
/** Ratio of the stage on a tablet. */
export const TABLET_RATIO = 4 / 3;

/** A phone on its side: the stage takes the whole screen. */
export const LANDSCAPE_PHONE_QUERY = `(orientation: landscape) and (max-height: 500px) and (pointer: coarse) and (min-width: ${TABLET_MIN}px)`;
/** Height the stage is composed at on a phone on its side; it is then scaled down whole, so every px minimum shrinks with it. */
export const LANDSCAPE_PHONE_H = 480;
/** The smallest text of a screen as it is seen there, in px: what comes out smaller once scaled is written larger. */
export const LANDSCAPE_PHONE_TEXT = 9;
/** A swipe that starts on something draggable moves the story only when it is a flick, no longer than this. */
export const FLICK_MS = 300;

/** Where a finger that moved (dx, dy) in `ms` leads. On something draggable (`onDrag`) a slow gesture is a drag. */
export function swipeDir(dx: number, dy: number, ms: number, onDrag: boolean): -1 | 0 | 1 {
  if (Math.abs(dx) <= 60 || Math.abs(dx) <= Math.abs(dy) * 1.5 || (onDrag && ms > FLICK_MS)) return 0;
  return dx < 0 ? 1 : -1;
}

export type Mode = 'wide' | 'narrow';
export const modeFor = (viewportWidth: number): Mode => (viewportWidth >= WIDE_MIN ? 'wide' : 'narrow');

/** The ratio that uses the box: the box's own, kept between 4:3 and 16:9. */
export const stageRatio = (availW: number, availH: number): number =>
  Math.max(TABLET_RATIO, Math.min(STAGE_RATIO, availW / Math.max(1, availH)));

/** Largest stage of the given ratio (16:9 by default) that fits in the available box. */
export function stageBox(
  availW: number,
  availH: number,
  ratio = STAGE_RATIO,
  maxW = STAGE_MAX_W,
): { w: number; h: number } {
  const w = Math.max(0, Math.min(availW, availH * ratio, maxW));
  return { w: Math.floor(w), h: Math.floor(w / ratio) };
}

export interface ActGroup {
  act: number | string;
  start: number;
  count: number;
}

/** Groups consecutive screens of the same act (`acts[i]` is the act of screen i). */
export function actGroups(acts: readonly (number | string)[]): ActGroup[] {
  const out: ActGroup[] = [];
  acts.forEach((a, i) => {
    const last = out[out.length - 1];
    if (last && last.act === a) last.count++;
    else out.push({ act: a, start: i, count: 1 });
  });
  return out;
}

/** Index of the screen that starts the act before or after that of `idx` (stays at the ends). */
export function jumpAct(groups: readonly ActGroup[], idx: number, dir: -1 | 1): number {
  const at = groups.findIndex((g) => idx >= g.start && idx < g.start + g.count);
  if (at < 0) return idx;
  const cur = groups[at] as ActGroup;
  if (dir > 0) return groups[at + 1]?.start ?? idx;
  return idx > cur.start ? cur.start : (groups[at - 1]?.start ?? idx);
}

/** Next index, going round to the start. */
export const wrapIndex = (i: number, n: number): number => (n <= 0 ? 0 : ((i % n) + n) % n);

/** Screen autoplay moves to: null on the last one, the story does not start over by itself. */
export const autoNext = (i: number, n: number): number | null => (i + 1 < n ? i + 1 : null);

/** Where a touch at (x, y) inside a w × h stage leads: the side edges, except the top strip. */
export function tapDir(x: number, y: number, w: number, h: number): -1 | 0 | 1 {
  if (w <= 0 || h <= 0 || y / h < 0.12) return 0;
  const fx = x / w;
  return fx < 0.14 ? -1 : fx > 0.86 ? 1 : 0;
}

/** Dots of the streak that fit on the screen: four rows of ten on phones, five of eight in landscape. */
export const STREAK_DOTS = 40;

/** If the streak is longer its last days are shown, with their real number: from which one and how many are before. */
export function streakDots(n: number): { first: number; before: number } {
  const before = Math.max(0, n - STREAK_DOTS);
  return { first: before + 1, before };
}
