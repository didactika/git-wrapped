import type { Cue } from '@git-wrapped/module-api/audio';
import { L } from './layer';

export const OPENING: Record<string, Cue> = {
  // Epic and rising: the tempo climbs, the layers enter one by one and a melody opens up.
  open: {
    id: 'open', bpm: 84, from: 64, ramp: 4, meter: '4/4', root: 50, mode: 'major', prog: [0, 4, 5, 3, 0, 4, 3, 4],
    kick: L('X.......x.......', { voice: 'tom', from: 1, v: 0.9 }),
    snare: L(['................', '................', '....X.......X...', 'xoxoxoxxxxxxxxxx'], { from: 2, v: 0.6 }),
    bass: L('0.......2.......', { voice: 'sub', v: 0.9 }),
    arp: L('0.1.2.3.4.3.2.1.', { voice: 'bell', from: 1, oct: 1, v: 0.55 }),
    lead: { voice: 'glass', motif: [[0, 0, 7, 12], [1, 0, 8, 12], [2, 0, 9, 8], [2, 8, 11, 8], [3, 0, 14, 16]], span: 4, from: 2, v: 0.6 },
    pad: { voice: 'strings', v: 0.8 }, space: { room: 0.15, hall: 0.6, delay: 0.25, beats: 0.75, fb: 0.35 }, tone: 9000, trim: 0, energy: 0.6,
    dyn: { from: 0.45, bars: 4 }, kit: { impact: 'boom', tick: 'tick' }, entry: 'riser',
  },
  // A constant pulse that speeds up with the figure: four on the floor, eighth-note bass, sixteenth plucks.
  commits: {
    id: 'commits', bpm: 108, from: 84, ramp: 3, meter: '4/4', root: 52, mode: 'mixolydian', prog: [0, 0, 3, 4], chord: 'triad',
    kick: L('X...X...X...X...', { voice: 'tight' }), hat: L('..x...x...x...x.', { v: 0.7 }), shaker: L('xoxoxoxoxoxoxoxo', { v: 0.5, from: 1 }),
    bass: L('0.0.0.0.0.0.0.0.', { voice: 'pluck', v: 0.8 }), arp: L('0.2.1.2.0.2.1.4.', { voice: 'marimba', oct: 1, from: 1, v: 0.6, min: 0.3 }),
    pad: { voice: 'warm', v: 0.45, from: 1 }, space: { room: 0.3, hall: 0.2, delay: 0.2, beats: 0.75, fb: 0.3 }, tone: 8500, trim: 0, energy: 0.62,
    kit: { impact: 'slam', tick: 'click' }, entry: 'riser',
  },
  // Added and deleted: a swung, funky groove in dorian with syncopated bass and rim shots.
  lines: {
    id: 'lines', bpm: 98, meter: '4/4', root: 43, mode: 'dorian', prog: [0, 3, 0, 4], chord: 'seventh', swing: 0.2,
    kick: L('X.....x...x.....', { voice: 'soft' }), snare: L('....x.......X..o', { voice: 'rim', v: 0.8 }), hat: L('x.x.x.x.x.x.x.x.', { v: 0.65 }),
    bass: L('0..0..2.0..4..2.', { voice: 'saw', v: 0.75 }), arp: L('..1...3...2...1.', { voice: 'keys', oct: 1, v: 0.6, from: 1 }),
    space: { room: 0.35, hall: 0.15, delay: 0.25, beats: 0.75, fb: 0.35 }, tone: 7500, drive: 0.15, trim: 0, energy: 0.55,
    kit: { impact: 'slam', tick: 'marimba' }, entry: 'riser',
  },
  // The days of the year: a gentle waltz of bells over a lydian cycle.
  calendar: {
    id: 'calendar', bpm: 90, meter: '3/4', root: 53, mode: 'lydian', prog: [0, 1, 4, 0, 2, 1, 4, 0], chord: 'seventh',
    kick: L('X...........', { voice: 'soft', v: 0.6 }), shaker: L('..x...x...x.', { v: 0.45 }),
    bass: L('0.......2...', { voice: 'pluck', v: 0.7 }), arp: L('4.2.3.5.2.3.', { voice: 'bell', oct: 1, v: 0.55 }),
    pad: { voice: 'glass', v: 0.5 }, space: { room: 0.2, hall: 0.45, delay: 0.3, beats: 0.75, fb: 0.4 }, tone: 9000, trim: 0, energy: 0.42,
    kit: { impact: 'bell', tick: 'bell' }, entry: 'swell',
  },
  // The streak: a rhythm that never stops and adds a layer at every bar.
  streak: {
    id: 'streak', bpm: 118, meter: '4/4', root: 45, mode: 'minor', prog: [0, 0, 5, 4, 0, 0, 3, 4], chord: 'triad',
    kick: L('X...X...X...X...', { voice: 'tight' }), hat: L('xxxxxxxxxxxxxxxx', { from: 1, v: 0.45 }), bass: L('0.00.0.00.00.0.0', { voice: 'saw', from: 2, v: 0.7 }),
    snare: L('....X.......X...', { from: 3, v: 0.7 }), arp: L('0.2.1.2.0.2.4.2.', { voice: 'blip', oct: 1, from: 4, v: 0.5 }), clap: L('....x.......x..x', { from: 5, v: 0.55 }),
    lead: { voice: 'brass', motif: [[0, 0, 7, 6], [0, 8, 9, 6], [1, 0, 11, 6], [1, 8, 9, 6]], span: 2, from: 6, v: 0.45 },
    pad: { voice: 'warm', v: 0.4 }, space: { room: 0.25, hall: 0.2, delay: 0.2, beats: 0.75, fb: 0.3 }, tone: 8000, drive: 0.2, trim: 0, energy: 0.72,
    dyn: { from: 0.6, bars: 6 }, kit: { impact: 'slam', tick: 'click' }, entry: 'riser',
  },
  // The biggest commit: heavy half-time drums, a growling bass and dark stabs in harmonic minor.
  biggest: {
    id: 'biggest', bpm: 74, meter: '4/4', root: 48, mode: 'harmonicMinor', prog: [0, 5, 3, 4], chord: 'power',
    kick: L('X.....x...X.....', { voice: 'deep' }), snare: L('........X.......', { voice: 'snare', v: 0.95 }), perc: L('x.x.x.x.x.x.x.x.', { voice: 'tom', v: 0.3, from: 1, min: 0.5 }),
    bass: L('0.......0.0.....', { voice: 'reese', v: 0.5 }), arp: L('..........0..2..', { voice: 'brass', oct: 0, v: 0.5, from: 1, len: 3 }),
    pad: { voice: 'deep', v: 0.4 }, space: { room: 0.15, hall: 0.5, delay: 0.1, beats: 1, fb: 0.3 }, tone: 5200, drive: 0.55, trim: 0, energy: 0.8,
    kit: { impact: 'slam', tick: 'click' }, entry: 'riser',
  },
};
