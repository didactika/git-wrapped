import type { Layer } from '@git-wrapped/module-api/audio';

/** A line of a cue: its pattern and how it sounds. */
export const L = (p: string | string[], o: Partial<Layer> = {}): Layer => ({ p, ...o });
