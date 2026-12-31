import type { PlayCue } from '../design';
import { bump, clamp } from './energy';

/** The mood of the modifier of the archetype: night, dawn, bursts, lightning, languages. `sub` gives the instrument the design has for another. */
export function applyModifier(c: PlayCue, modifier: string | null | undefined, sub: (v: string) => string): void {
  switch (modifier) {
    case 'night':
      c.bpm = Math.round(c.bpm * 0.88);
      c.tone *= 0.8;
      c.space.hall = clamp(c.space.hall + 0.15, 0, 1);
      break;
    case 'dawn':
      c.tone *= 1.1;
      c.space.delay = clamp(c.space.delay + 0.1, 0, 1);
      break;
    case 'bursty':
      c.swing = (c.swing ?? 0) + 0.08;
      bump(c, 0.05);
      break;
    case 'lightning':
      c.bpm = Math.round(c.bpm * 1.1);
      bump(c, 0.08);
      break;
    case 'steady':
      c.swing = 0;
      break;
    case 'polyglot':
      if (c.arp && typeof c.arp.voice === 'string') c.arp.voice = [c.arp.voice, sub('marimba'), sub('bell')];
      break;
    default:
  }
}
