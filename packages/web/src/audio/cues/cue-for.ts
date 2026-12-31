import { getPath } from '@git-wrapped/core';
import type { Cue, Lead } from '@git-wrapped/module-api/audio';
import { applyScore, type PlayCue } from '../design';
import type { MusicProfile } from './cues.types';
import { bump, clamp } from './energy';
import { applyModifier } from './modifiers';
import { MOTIFS } from './motifs';
import { MODULE_CUES } from './registry';
import { shapeByData } from './shape';
import { shiftRoot } from './shift-root';
import { CUES } from './table';
import { themeOf } from './themes';

/** Copy of a cue, so the data never changes the shared table. */
const copy = (c: Cue): Cue => structuredClone(c);

/**
 * The cue of a screen, shaped by the data of the year: more commits mean a faster and more intense piece, a long streak a denser one,
 * the archetype its key, tempo, instrument and melody, and the modifier the mood (night, dawn, bursts, lightning, languages).
 */
export function cueFor(slide: string, p: MusicProfile = {}): PlayCue {
  const own = Object.hasOwn(CUES, slide) ? undefined : MODULE_CUES.get(slide);
  const base = own ? own.cue : CUES[slide];
  if (!base) throw new Error(`No cue for the screen "${slide}"`);
  const c: PlayCue = copy(base);
  const score = p.score;
  if (score) applyScore(c, score, slide);
  const sub = (v: string) => score?.sub[v] ?? v;
  shapeByData(c, slide, p);
  if (own && c.energyBy) {
    const v = getPath(p.ext?.[own.module], c.energyBy.path);
    if (typeof v === 'number' && v > 0) bump(c, clamp(Math.log10(1 + v) / c.energyBy.over, 0, 1) * c.energyBy.weight);
  }
  if (slide === 'archetype') {
    const th = themeOf(p.archetype);
    if (th) {
      c.root = th.root;
      c.bpm = Math.round(th.bpm * (score?.tempo ?? 1));
      c.mode = th.mode;
      c.from = undefined;
      c.ramp = undefined;
      if (c.lead) {
        c.lead.voice = sub(th.lead);
        c.lead.motif = MOTIFS[th.motif % MOTIFS.length] as Lead['motif'];
      }
      c.id = `archetype`;
    }
  }
  // The rest of the screens take their key from the archetype, so the whole story shares one tonal centre, but keep their own tempo and mode.
  else if (p.archetype) {
    const th = themeOf(p.archetype);
    if (th) c.root = shiftRoot(c.root, th.root);
  }

  applyModifier(c, p.modifier, sub);
  if (c.from) c.from = Math.min(c.from, c.bpm - 4);
  return c;
}
