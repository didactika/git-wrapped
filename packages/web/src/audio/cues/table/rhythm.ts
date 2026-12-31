import type { Cue } from '@git-wrapped/module-api/audio';
import { L } from './layer';

export const RHYTHM: Record<string, Cue> = {
  // The busiest hour: a ticking clock, a pendulum bass and a bell on every turn of the bar.
  clock: {
    id: 'clock', bpm: 80, meter: '4/4', root: 46, mode: 'major', prog: [0, 3, 4, 0], chord: 'seventh',
    perc: L('x.X.x.X.x.X.x.X.', { voice: 'tick', v: 0.55 }), kick: L('X.......x.......', { voice: 'soft', v: 0.55 }), bass: L('0.......2.......', { voice: 'pluck', v: 0.75 }),
    arp: L('4...............', { voice: 'bell', oct: 1, v: 0.7, len: 16 }), pad: { voice: 'glass', v: 0.6 },
    space: { room: 0.25, hall: 0.4, delay: 0.15, beats: 1, fb: 0.35 }, tone: 8500, trim: 0, energy: 0.45,
    kit: { impact: 'bell', tick: 'tick' }, entry: 'swell',
  },
  // The night: slow, low and ambient, with deep bell strikes, a drone and wind, in six-eight.
  chrono: {
    id: 'chrono', bpm: 52, meter: '6/8', root: 38, mode: 'minor', prog: [0, 0, 5, 3], chord: 'sus',
    perc: L('X.....o.....', { voice: 'heart', v: 0.45 }), bass: L('0...........', { voice: 'sub', v: 0.6 }), arp: L('4.....2.....', { voice: 'bell', oct: 1, v: 0.6, len: 12 }),
    pad: { voice: 'deep', v: 0.5 }, tex: { kind: 'wind', v: 0.5 }, space: { room: 0.1, hall: 0.85, delay: 0.3, beats: 1.5, fb: 0.5 }, tone: 4200, trim: 2, energy: 0.2,
    kit: { impact: 'gong', tick: 'bell' }, entry: 'swell',
  },
  // The words: bouncy marimba conversation over claps and a shaker.
  words: {
    id: 'words', bpm: 94, meter: '4/4', root: 55, mode: 'major', prog: [0, 5, 3, 4], chord: 'triad',
    clap: L('....x.......x...', { v: 0.7 }), shaker: L('x.x.x.x.x.x.x.x.', { v: 0.55 }), kick: L('X.....x...x.....', { voice: 'soft', v: 0.7 }),
    bass: L('0.....2...0...4.', { voice: 'pluck', v: 0.7 }), arp: L(['0.1...2.3..2.1..', '..4.3.2...1.2...'], { voice: 'marimba', oct: 1, v: 0.7 }),
    pad: { voice: 'glass', v: 0.35 }, space: { room: 0.35, hall: 0.2, delay: 0.3, beats: 0.75, fb: 0.35 }, tone: 8500, trim: 0, energy: 0.52,
    kit: { impact: 'pop', tick: 'marimba' }, entry: 'riser',
  },
};
