import type { Cue } from '@git-wrapped/module-api/audio';
import { L } from './layer';

export const FINALE: Record<string, Cue> = {
  // The archetype: a heroic theme with strings, brass and timpani. Its key, tempo, melody and brass change with the archetype.
  archetype: {
    id: 'archetype', bpm: 92, meter: '4/4', root: 50, mode: 'major', prog: [0, 3, 4, 0, 5, 3, 4, 0], chord: 'triad',
    kick: L('X.......X...x...', { voice: 'tom', v: 0.95 }), snare: L('........x.......', { voice: 'snare', v: 0.5, from: 1 }), perc: L('x.xxx.xxx.xxx.xx', { voice: 'tom', v: 0.25, from: 2, min: 0.5 }),
    bass: L('0.......0.......', { voice: 'sub', v: 0.9 }),
    lead: { voice: 'brass', motif: [[0, 0, 7, 8], [0, 8, 11, 4], [0, 12, 9, 4], [1, 0, 7, 8], [1, 8, 4, 4], [1, 12, 7, 4], [2, 0, 9, 8], [2, 8, 11, 4], [2, 12, 14, 4], [3, 0, 14, 16]], span: 4, from: 0, v: 0.62 },
    arp: L('0.1.2.1.0.1.2.4.', { voice: 'pluck', oct: 1, v: 0.4, from: 2 }), pad: { voice: 'strings', v: 0.9 },
    space: { room: 0.15, hall: 0.55, delay: 0.15, beats: 0.75, fb: 0.3 }, tone: 8800, drive: 0.15, trim: 0, energy: 0.7, dyn: { from: 0.6, bars: 2 }, kit: { impact: 'boom', tick: 'bell' }, entry: 'riser',
  },
  // The badges: a glittering collection of ascending bell runs over a bouncy house beat.
  badges: {
    id: 'badges', bpm: 132, meter: '4/4', root: 55, mode: 'mixolydian', prog: [0, 3, 4, 0], chord: 'triad',
    kick: L('X...X...X...X...', { voice: 'soft', v: 0.7 }), clap: L('....x.......x...', { v: 0.6 }), hat: L('..x...x...x...x.', { v: 0.5 }), ohat: L('..............x.', { v: 0.45, from: 1 }),
    bass: L('.0..0..0.0..0...', { voice: 'pluck', v: 0.7 }), arp: L(['0.2.4.5.6.7.6.5.', '7.6.5.4.2.0.1.2.'], { voice: ['bell', 'glass'], oct: 1, v: 0.6, len: 4 }),
    pad: { voice: 'glass', v: 0.4 }, space: { room: 0.2, hall: 0.35, delay: 0.3, beats: 0.75, fb: 0.35 }, tone: 9500, trim: 0, energy: 0.74, kit: { impact: 'pop', tick: 'bell' }, entry: 'riser',
  },
  // The poster: the rattle of a printer in a fast waltz, with a lydian lead rolling out of the machine.
  print: {
    id: 'print', bpm: 138, meter: '3/4', root: 47, mode: 'lydian', prog: [0, 1, 0, 4], chord: 'sus',
    perc: L('xxxxxxxxxxxx', { voice: 'click', v: 0.4 }), kick: L('X...x...x...', { voice: 'tight', v: 0.7 }), snare: L('....o...X...', { voice: 'rim', v: 0.55, from: 1 }),
    bass: L('0.0.0.2.0.4.', { voice: 'saw', v: 0.6 }), arp: L('4.2.3.5.2.3.', { voice: 'marimba', oct: 1, v: 0.55, from: 1 }), tex: { kind: 'whirr', v: 0.3 },
    space: { room: 0.35, hall: 0.1, delay: 0.2, beats: 0.75, fb: 0.25 }, tone: 7500, drive: 0.15, trim: 0, energy: 0.58, kit: { impact: 'slam', tick: 'click' }, entry: 'riser',
  },
  // The close: a festive party with big drums, brass and confetti, that lands on a full resolved chord.
  share: {
    id: 'share', bpm: 126, meter: '4/4', root: 52, mode: 'major', prog: [0, 4, 5, 3, 0, 3, 4, 0], chord: 'triad',
    kick: L('X...X...X...X...', { voice: 'deep', v: 0.95 }), snare: L('....X.......X...', { voice: 'snare', v: 0.8 }), clap: L('....x.......x..x', { v: 0.6 }), hat: L('x.x.x.x.x.x.x.xx', { v: 0.6 }), ohat: L('..x...x...x...x.', { v: 0.4 }),
    bass: L('0.0.0.0.2.2.4.0.', { voice: 'saw', v: 0.75 }), arp: L('0.1.2.4.2.1.2.4.', { voice: 'bell', oct: 1, v: 0.6 }),
    lead: { voice: 'brass', motif: [[0, 0, 7, 4], [0, 4, 9, 4], [0, 8, 11, 4], [0, 12, 14, 4], [1, 0, 11, 8], [1, 8, 9, 8]], span: 2, v: 0.55 },
    pad: { voice: 'strings', v: 0.7 }, space: { room: 0.2, hall: 0.4, delay: 0.25, beats: 0.75, fb: 0.3 }, tone: 9500, drive: 0.2, trim: 0, energy: 0.92, kit: { impact: 'pop', tick: 'bell' }, entry: 'riser',
    sections: [{ at: 4, hit: 'finale', set: { prog: [0, 0, 0, 0], arp: { p: '0...............', voice: 'bell', oct: 1, v: 0.7, len: 16 }, bass: { p: '0...............', voice: 'sub', v: 0.9, len: 16 }, hat: null, ohat: null, clap: null, snare: null } }],
  },
};
