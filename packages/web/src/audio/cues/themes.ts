import { hashStr, type ModeName } from '../theory';
import type { Theme } from './cues.types';

const THEMES: Record<string, Theme> = {
  scalpel: { root: 50, bpm: 108, mode: 'lydian', lead: 'glass', motif: 0 },
  cartographer: { root: 45, bpm: 88, mode: 'dorian', lead: 'brass', motif: 1 },
  cathedral: { root: 45, bpm: 64, mode: 'major', lead: 'choir', motif: 2 },
  gardener: { root: 53, bpm: 80, mode: 'major', lead: 'marimba', motif: 3 },
  lighthouse: { root: 55, bpm: 72, mode: 'lydian', lead: 'bell', motif: 4 },
  firefighter: { root: 52, bpm: 124, mode: 'mixolydian', lead: 'brass', motif: 5 },
  alchemist: { root: 49, bpm: 92, mode: 'harmonicMinor', lead: 'glass', motif: 6 },
  clockmaker: { root: 46, bpm: 100, mode: 'major', lead: 'keys', motif: 7 },
  storm: { root: 54, bpm: 128, mode: 'minor', lead: 'brass', motif: 8 },
  bridge: { root: 55, bpm: 94, mode: 'mixolydian', lead: 'pluck', motif: 9 },
};
const MODES_BY_HASH: ModeName[] = ['major', 'dorian', 'lydian', 'mixolydian', 'minor'];
const LEADS_BY_HASH = ['brass', 'glass', 'bell', 'keys', 'marimba', 'choir'];
export function themeOf(id: string | null | undefined): Theme | null {
  if (!id) return null;
  const known = THEMES[id];
  if (known) return known;
  // A rule of the team's own gets a theme made from its name, always the same.
  const h = hashStr(id);
  return {
    root: 45 + (h % 12),
    bpm: 80 + ((h >>> 4) % 48),
    mode: MODES_BY_HASH[(h >>> 8) % MODES_BY_HASH.length] as ModeName,
    lead: LEADS_BY_HASH[(h >>> 12) % LEADS_BY_HASH.length] as string,
    motif: (h >>> 16) % 10,
  };
}
