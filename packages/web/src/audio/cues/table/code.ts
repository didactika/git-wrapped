import type { Cue } from '@git-wrapped/module-api/audio';
import { L } from './layer';

export const CODE: Record<string, Cue> = {
  // The languages: a scale that runs up every bar, in a different instrument for each language.
  languages: {
    id: 'languages', bpm: 112, meter: '4/4', root: 50, mode: 'dorian', prog: [0, 3, 0, 4], chord: 'seventh',
    kick: L('X.......X.......', { voice: 'tight', v: 0.8 }), hat: L('..x...x...x...x.', { v: 0.6 }), shaker: L('x.xxx.xxx.xxx.xx', { v: 0.4, from: 1 }),
    bass: L('0...0...2...0...', { voice: 'saw', v: 0.6, from: 1 }), arp: L('0.1.2.3.4.5.6.7.', { voice: ['pluck', 'bell', 'marimba', 'keys', 'blip'], oct: 1, v: 0.7, len: 3 }),
    space: { room: 0.3, hall: 0.25, delay: 0.25, beats: 0.75, fb: 0.3 }, tone: 8500, trim: 0, energy: 0.56, kit: { impact: 'pop', tick: 'blip' }, entry: 'riser',
  },
  // The repositories: a steady march with a walking bass and brushed drums.
  repos: {
    id: 'repos', bpm: 104, meter: '4/4', root: 53, mode: 'major', prog: [0, 0, 3, 0, 4, 3, 0, 4], chord: 'seventh',
    kick: L('X...x...X...x...', { voice: 'soft', v: 0.7 }), snare: L('....o.......o..x', { voice: 'brush', v: 0.8 }), shaker: L('x.x.x.x.x.x.x.x.', { v: 0.5 }),
    bass: L('0...2...1...2...', { voice: 'pluck', v: 0.85 }), arp: L('..0...1...2...1.', { voice: 'keys', oct: 1, v: 0.55, from: 1 }),
    pad: { voice: 'warm', v: 0.4 }, space: { room: 0.35, hall: 0.15, delay: 0.1, beats: 0.75, fb: 0.25 }, tone: 7800, trim: 0, energy: 0.5,
    kit: { impact: 'boom', tick: 'marimba' }, entry: 'riser',
  },
  // The pipelines: an industrial build in phrygian that resolves into a bright major cadence, in green.
  pipes: {
    id: 'pipes', bpm: 128, meter: '4/4', root: 40, mode: 'phrygian', prog: [0, 0, 1, 0, 0, 0, 1, 0], chord: 'power',
    kick: L('X...X...X...X...', { voice: 'tight' }), snare: L('....X.......X...', { voice: 'snare', from: 1, v: 0.8 }), perc: L('..x..x..x..x.x..', { voice: 'clank', v: 0.55 }),
    hat: L('x.x.x.x.x.x.x.xx', { v: 0.5 }), bass: L('0.00.0.00.0.0.00', { voice: 'reese', v: 0.8 }), tex: { kind: 'whirr', v: 0.45 },
    space: { room: 0.3, hall: 0.2, delay: 0.1, beats: 0.75, fb: 0.2 }, tone: 6200, drive: 0.5, trim: 0, energy: 0.68, kit: { impact: 'slam', tick: 'click' }, entry: 'riser',
    sections: [{
      at: 2, hit: 'resolve',
      set: {
        mode: 'major', root: 52, prog: [4, 0, 3, 0], chord: 'triad', perc: null, tex: null, snare: { p: '....X.......X..x', voice: 'clap', v: 0.8 },
        bass: { p: '0...0...2...0...', voice: 'pluck', v: 0.85 }, arp: { p: '0.1.2.4.0.1.2.4.', voice: 'bell', oct: 1, v: 0.7 }, pad: { voice: 'warm', v: 0.7 }, drive: 0.1, tone: 9500,
      },
    }],
  },
};
