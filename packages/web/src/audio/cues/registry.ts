import type { Cue } from '@git-wrapped/module-api/audio';
import { CUES } from './table';

/** Pieces of the screens that modules add, by screen. */
export const MODULE_CUES = new Map<string, { cue: Cue; module: string }>();
export const registerCue = (slide: string, module: string, cue: Cue | undefined): void => {
  MODULE_CUES.set(slide, { cue: cue ?? { ...(CUES.commits as Cue), id: slide }, module });
};
export const clearModuleCues = (): void => MODULE_CUES.clear();
