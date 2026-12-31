import type { PlayCue } from '../design';

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const bump = (c: PlayCue, e: number): void => {
  c.energy = clamp(c.energy + e, 0.05, 1);
};
