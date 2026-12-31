import type { Cue } from '@git-wrapped/module-api/audio';
import { L } from './layer';

export const PEOPLE: Record<string, Cue> = {
  // The network: five-four pings that bounce between nodes, over a dorian pulse.
  net: {
    id: 'net', bpm: 102, meter: '5/4', root: 44, mode: 'dorian', prog: [0, 3, 4, 3], chord: 'seventh',
    kick: L('X...x...X...x...x...', { voice: 'tight', v: 0.65 }), perc: L('..x...x..x...x...x..', { voice: 'click', v: 0.5 }), hat: L('x.x.x.x.x.x.x.x.x.x.', { v: 0.4 }),
    bass: L('0.....0...2...0.....', { voice: 'saw', v: 0.65 }), arp: L('0..2..4..3..5..1..6.', { voice: 'bell', oct: 1, v: 0.65, len: 6 }),
    pad: { voice: 'glass', v: 0.4 }, space: { room: 0.15, hall: 0.35, delay: 0.55, beats: 0.75, fb: 0.5 }, tone: 8500, trim: 0, energy: 0.5, kit: { impact: 'bell', tick: 'blip' }, entry: 'riser',
  },
  // The reviews: precise staccato notes with the clatter of a typewriter and a bell at the end of each line.
  reviews: {
    id: 'reviews', bpm: 124, meter: '4/4', root: 48, mode: 'major', prog: [0, 5, 3, 4], chord: 'triad',
    perc: L(['x.xxx.x.xx.xxx.x', 'xx.x.xxx.x.xx.xX'], { voice: 'type', v: 0.7 }), kick: L('X.......X.......', { voice: 'tight', v: 0.6 }),
    bass: L('0...0...2...0...', { voice: 'pluck', v: 0.7 }), arp: L('0.2.0.2.1.2.1.4.', { voice: 'keys', oct: 1, v: 0.55, len: 1 }),
    lead: { voice: 'bell', motif: [[1, 15, 14, 8], [3, 15, 14, 8]], span: 4, from: 0, v: 0.5 },
    space: { room: 0.12, hall: 0.05, delay: 0.1, beats: 0.75, fb: 0.2 }, tone: 8500, trim: 0, energy: 0.55, kit: { impact: 'pop', tick: 'type' }, entry: 'riser',
  },
  // The growth: the second half sounds higher and fuller than the first, because it modulates up a tone with the full drums.
  growth: {
    id: 'growth', bpm: 100, from: 88, ramp: 4, meter: '4/4', root: 48, mode: 'major', prog: [0, 4, 5, 3], chord: 'seventh',
    bass: L('0.......2.......', { voice: 'sub', v: 0.8 }), arp: L('0.1.2.3.0.1.2.3.', { voice: 'keys', oct: 1, v: 0.55 }), pad: { voice: 'warm', v: 0.55 },
    kick: L('X.......x.......', { voice: 'soft', from: 2, v: 0.8 }), hat: L('x.x.x.x.x.x.x.x.', { from: 2, v: 0.5 }),
    space: { room: 0.25, hall: 0.4, delay: 0.2, beats: 0.75, fb: 0.3 }, tone: 8500, trim: 0, energy: 0.55, dyn: { from: 0.55, bars: 4 }, kit: { impact: 'boom', tick: 'marimba' }, entry: 'swell',
    sections: [{
      at: 2, set: { root: 50, prog: [1, 4, 5, 4], kick: { p: 'X...X...X...X...', voice: 'deep', v: 0.9 }, snare: { p: '....x.......X...', voice: 'snare', v: 0.7 }, hat: { p: 'x.x.x.x.x.x.x.xx', v: 0.6 },
        lead: { voice: 'brass', motif: [[0, 0, 7, 8], [0, 8, 9, 8], [1, 0, 11, 16]], span: 2, v: 0.5 }, energy: 0.75 },
    }],
  },
};
