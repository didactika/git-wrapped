import { SLIDE_SECONDS } from '@git-wrapped/core';

declare module '../../data/site.types' {
  interface PublicConfig {
    /** `story.slide_seconds` of the configuration: the time of a normal screen. */
    slideSeconds?: number;
  }
}

/** The length, in the slide definitions, of a normal screen: those with a longer `dur` keep their proportion to it. */
export const NORMAL_DUR = 6500;
/** The clock of a screen waits for its entrance, but not for longer than this. */
const MAX_ENTRY = 4000;

/** How long a screen stays once it has arrived. */
export function slideMs(dur: number | undefined, seconds: number = SLIDE_SECONDS.default): number {
  return Math.round(((dur ?? NORMAL_DUR) / NORMAL_DUR) * seconds * 1000);
}

/** When the entrance of a screen ends: the last of its animations that do end (the endless ones decorate, they do not arrive). */
export function entryMs(slide: Element): number {
  const ends = (slide.getAnimations?.({ subtree: true }) ?? [])
    .map((a) => Number(a.effect?.getComputedTiming().endTime ?? 0))
    .filter(Number.isFinite);
  return Math.round(Math.min(MAX_ENTRY, Math.max(0, ...ends)));
}
