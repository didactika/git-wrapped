import { hashStr, type ChordKind, type MeterName, type ModeName } from './theory';

/** One instrument line of a cue. Patterns have one character per sixteenth note of the bar. */
export interface Layer {
  /** Pattern of one bar, or one per bar to cycle through. Drums: X accent, x normal, o ghost. Pitched lines: digits are chord tones (0 root, 1 third, 2 fifth, 3 seventh, 4 octave, 5 third up, 6 fifth up, 7 seventh up). */
  p: string | string[];
  /** Instrument. A list changes it from bar to bar. */
  voice?: string | string[];
  /** Loudness 0…1 (default 1). */
  v?: number;
  /** Bar of the cue where the line comes in, and where it stops. */
  from?: number; until?: number;
  /** The line is heard only from this energy up, so a quiet year leaves it out. */
  min?: number;
  /** Octaves above the default register, and note length in sixteenths. */
  oct?: number; len?: number;
}
/** A melody that repeats every `span` bars: [bar, sixteenth, scale degree (7 = an octave up), length in sixteenths]. */
export interface Lead { voice: string; motif: [number, number, number, number][]; span: number; v?: number; from?: number; until?: number; oct?: number; min?: number }
export interface Pad { voice: string; v?: number; from?: number; until?: number; oct?: number; min?: number }
export interface Texture { kind: 'wind' | 'tape' | 'whirr'; v: number; from?: number }
export type ImpactKind = 'boom' | 'gong' | 'slam' | 'bell' | 'pop';
export type TickKind = 'tick' | 'click' | 'marimba' | 'blip' | 'bell' | 'type';

type Nullable<T> = { [K in keyof T]?: T[K] | null };
export interface Section { at: number; set: Nullable<Omit<Cue, 'id' | 'sections'>>; /** A named hit that sounds when the section starts. */ hit?: string }

/** The piece of music of one screen. */
export interface Cue {
  id: string;
  bpm: number;
  /** The tempo glides from here to `bpm` over `ramp` bars. */
  from?: number; ramp?: number;
  meter: MeterName;
  /** MIDI note of the tonic (the pad register) and the scale. */
  root: number; mode: ModeName;
  /** Scale degree of the chord of each bar. */
  prog: number[]; chord?: ChordKind;
  /** Delay of the off-beat sixteenths, 0…0.4. */
  swing?: number;
  kick?: Layer; snare?: Layer; clap?: Layer; hat?: Layer; ohat?: Layer; shaker?: Layer; perc?: Layer;
  bass?: Layer; arp?: Layer; lead?: Lead; pad?: Pad; tex?: Texture;
  /** Sends: small room, big hall, tempo-synced delay (beats and feedback). */
  space: { room: number; hall: number; delay: number; beats: number; fb: number };
  /** Low-pass of the cue in Hz, and its saturation 0…1. */
  tone: number; drive?: number;
  /** Level trim in dB, so every cue sounds as loud as the others. */
  trim: number;
  /** 0 calm … 1 festive. Lines with `min` and the density of the arpeggio follow it. */
  energy: number;
  /** The cue opens at `from` of its loudness and reaches the full one after `bars`. */
  dyn?: { from: number; bars: number };
  /** How its named hits sound. */
  kit: { impact: ImpactKind; tick: TickKind };
  /** How the cue is announced: a rising noise, a slow swell, or nothing but the impact. */
  entry: 'riser' | 'swell' | 'none';
  sections?: Section[];
}

const L = (p: string | string[], o: Partial<Layer> = {}): Layer => ({ p, ...o });

/** The 23 screens of the story, each with its own piece. */
export const CUES: Record<string, Cue> = {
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
  // The people reached: a warm gospel feel in twelve-eight with handclaps and a choir.
  people: {
    id: 'people', bpm: 86, meter: '6/8', root: 57, mode: 'major', prog: [0, 3, 0, 4, 5, 3, 0, 4], chord: 'triad',
    kick: L('X.....x.....', { voice: 'soft', v: 0.7 }), clap: L('..x...x...x.', { v: 0.6 }), shaker: L('xxxxxxxxxxxx', { v: 0.3, from: 1 }),
    bass: L('0.....2.....', { voice: 'pluck', v: 0.75 }), arp: L('0.1.2.4.2.1.', { voice: 'keys', oct: 1, v: 0.5, from: 1 }),
    pad: { voice: 'choir', v: 0.95 }, space: { room: 0.2, hall: 0.55, delay: 0.1, beats: 1.5, fb: 0.3 }, tone: 7500, trim: 0, energy: 0.58,
    kit: { impact: 'pop', tick: 'marimba' }, entry: 'riser',
  },
  // The world: wide open chords with long echoes and almost no rhythm.
  globe: {
    id: 'globe', bpm: 66, meter: '4/4', root: 50, mode: 'lydian', prog: [0, 4, 5, 3], chord: 'open',
    arp: L('4...6...5...7...', { voice: 'glass', oct: 1, v: 0.7, len: 10 }), bass: L('0...............', { voice: 'sub', v: 0.7, len: 16 }), shaker: L('....o.......o...', { v: 0.35, from: 1 }),
    pad: { voice: 'air', v: 0.9 }, tex: { kind: 'wind', v: 0.2 }, space: { room: 0.05, hall: 0.9, delay: 0.55, beats: 0.75, fb: 0.55 }, tone: 9500, trim: 1, energy: 0.38,
    kit: { impact: 'bell', tick: 'bell' }, entry: 'swell',
  },
  // The plugin: a synth-pop build whose melody climbs a step with every bar, like the curve of its users.
  plugin: {
    id: 'plugin', bpm: 120, meter: '4/4', root: 52, mode: 'major', prog: [0, 1, 2, 3, 4, 5, 3, 4], chord: 'triad',
    kick: L('X...X...X...X...', { voice: 'deep', v: 0.9 }), clap: L('....x.......x...', { v: 0.7 }), hat: L('..x...x...x...x.', { v: 0.55 }),
    bass: L('..0...0...0...0.', { voice: 'saw', v: 0.7 }), arp: L('0.1.2.1.0.1.2.4.', { voice: 'blip', oct: 1, v: 0.6, from: 1 }),
    lead: { voice: 'brass', motif: [[0, 0, 7, 4], [0, 4, 9, 4], [0, 8, 11, 8]], span: 1, from: 3, v: 0.45 },
    pad: { voice: 'strings', v: 0.5, from: 2 }, space: { room: 0.2, hall: 0.3, delay: 0.3, beats: 0.75, fb: 0.3 }, tone: 8500, drive: 0.2, trim: 0, energy: 0.7,
    dyn: { from: 0.6, bars: 4 }, kit: { impact: 'slam', tick: 'blip' }, entry: 'riser',
  },
  // The pulse: a heartbeat with a low drone and small, soft ECG beeps.
  pulse: {
    id: 'pulse', bpm: 68, meter: '4/4', root: 42, mode: 'phrygian', prog: [0, 0, 1, 0], chord: 'sus',
    kick: L('X.x.........X.x.', { voice: 'heart', v: 0.9 }), bass: L('0...............', { voice: 'sub', v: 0.8, len: 16 }), arp: L('......4.........', { voice: 'blip', oct: 1, v: 0.35, len: 2 }),
    pad: { voice: 'deep', v: 0.4 }, space: { room: 0.1, hall: 0.6, delay: 0.25, beats: 0.75, fb: 0.4 }, tone: 3800, trim: 3, energy: 0.28,
    kit: { impact: 'boom', tick: 'blip' }, entry: 'swell',
  },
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

/** Level trim of each piece in dB, measured so that all of them sound equally loud (scripts/audio-report.mjs prints the table to use). */
export const TRIM_DB: Record<string, number> = {"open":4.5,"commits":5,"lines":-1,"calendar":-10.5,"streak":-4.5,"biggest":-15,"clock":-12,"chrono":-8.5,"words":-7.5,"languages":6,"repos":8,"pipes":-6,"people":8.5,"globe":1,"plugin":-2,"pulse":-8,"net":-9.5,"reviews":9.5,"growth":2.5,"archetype":-4,"badges":-9.5,"print":-2,"share":-9};
for (const [id, c] of Object.entries(CUES)) c.trim = TRIM_DB[id] ?? 0;

/** The order of the screens in the story. */
export const SLIDE_ORDER = ['open', 'commits', 'lines', 'calendar', 'streak', 'biggest', 'clock', 'chrono', 'words', 'languages', 'repos', 'pipes', 'people', 'globe', 'plugin', 'pulse', 'net', 'reviews', 'growth', 'archetype', 'badges', 'print', 'share'] as const;

/** What the music learns from the year of the person. */
export interface MusicProfile {
  archetype?: string | null; modifier?: string | null;
  commits?: number; streak?: number; nightPct?: number; dawnPct?: number; pipelinePct?: number | null; reviews?: number; accounts?: number;
  languages?: string[];
}

/** Key, tempo, mode, melody and brass of each archetype's theme. */
export interface Theme { root: number; bpm: number; mode: ModeName; lead: string; motif: number }
const THEMES: Record<string, Theme> = {
  scalpel: { root: 50, bpm: 108, mode: 'lydian', lead: 'glass', motif: 0 }, cartographer: { root: 45, bpm: 88, mode: 'dorian', lead: 'brass', motif: 1 },
  cathedral: { root: 45, bpm: 64, mode: 'major', lead: 'choir', motif: 2 }, gardener: { root: 53, bpm: 80, mode: 'major', lead: 'marimba', motif: 3 },
  lighthouse: { root: 55, bpm: 72, mode: 'lydian', lead: 'bell', motif: 4 }, firefighter: { root: 52, bpm: 124, mode: 'mixolydian', lead: 'brass', motif: 5 },
  alchemist: { root: 49, bpm: 92, mode: 'harmonicMinor', lead: 'glass', motif: 6 }, clockmaker: { root: 46, bpm: 100, mode: 'major', lead: 'keys', motif: 7 },
  storm: { root: 54, bpm: 128, mode: 'minor', lead: 'brass', motif: 8 }, bridge: { root: 55, bpm: 94, mode: 'mixolydian', lead: 'pluck', motif: 9 },
};
const MODES_BY_HASH: ModeName[] = ['major', 'dorian', 'lydian', 'mixolydian', 'minor'];
const LEADS_BY_HASH = ['brass', 'glass', 'bell', 'keys', 'marimba', 'choir'];
export function themeOf(id: string | null | undefined): Theme | null {
  if (!id) return null;
  const known = THEMES[id]; if (known) return known;
  // A rule of the team's own gets a theme made from its name, always the same.
  const h = hashStr(id);
  return { root: 45 + (h % 12), bpm: 80 + ((h >>> 4) % 48), mode: MODES_BY_HASH[(h >>> 8) % MODES_BY_HASH.length] as ModeName, lead: LEADS_BY_HASH[(h >>> 12) % LEADS_BY_HASH.length] as string, motif: (h >>> 16) % 10 };
}

/** Ten variations of the heroic motif: [bar, sixteenth, degree, length]. They share the shape (a call, a rise, an answer and a landing) and differ in rhythm and contour. */
export const MOTIFS: [number, number, number, number][][] = [
  [[0, 0, 7, 8], [0, 8, 11, 4], [0, 12, 9, 4], [1, 0, 7, 8], [1, 8, 4, 4], [1, 12, 7, 4], [2, 0, 9, 8], [2, 8, 11, 4], [2, 12, 14, 4], [3, 0, 14, 16]],
  [[0, 0, 7, 4], [0, 4, 8, 4], [0, 8, 9, 8], [1, 0, 11, 12], [2, 0, 9, 4], [2, 4, 11, 4], [2, 8, 13, 8], [3, 0, 14, 16]],
  [[0, 0, 7, 16], [1, 0, 9, 16], [2, 0, 11, 16], [3, 0, 14, 16]],
  [[0, 0, 7, 6], [0, 6, 9, 2], [0, 8, 11, 8], [1, 0, 9, 6], [1, 6, 7, 2], [1, 8, 9, 8], [2, 0, 11, 6], [2, 6, 13, 2], [2, 8, 14, 8], [3, 0, 14, 16]],
  [[0, 0, 11, 12], [1, 0, 9, 4], [1, 4, 11, 4], [1, 8, 14, 8], [2, 0, 11, 12], [3, 0, 14, 16]],
  [[0, 0, 7, 2], [0, 2, 7, 2], [0, 4, 11, 4], [0, 8, 9, 2], [0, 10, 9, 2], [0, 12, 14, 4], [1, 0, 11, 8], [2, 0, 7, 2], [2, 2, 7, 2], [2, 4, 11, 4], [3, 0, 14, 16]],
  [[0, 0, 7, 8], [0, 8, 8, 8], [1, 0, 10, 8], [1, 8, 11, 8], [2, 0, 12, 8], [2, 8, 11, 8], [3, 0, 14, 16]],
  [[0, 0, 7, 3], [0, 3, 9, 3], [0, 6, 11, 3], [0, 9, 9, 3], [0, 12, 11, 4], [1, 0, 14, 12], [2, 0, 11, 4], [2, 4, 9, 4], [2, 8, 11, 8], [3, 0, 14, 16]],
  [[0, 0, 7, 4], [0, 4, 7, 4], [0, 8, 11, 4], [0, 12, 11, 4], [1, 0, 14, 4], [1, 4, 14, 4], [1, 8, 11, 8], [2, 0, 12, 8], [2, 8, 11, 8], [3, 0, 7, 8], [3, 8, 14, 8]],
  [[0, 0, 7, 8], [0, 8, 9, 8], [1, 0, 11, 8], [1, 8, 9, 8], [2, 0, 7, 8], [2, 8, 11, 8], [3, 0, 14, 16]],
];

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const LANG_VOICES = ['pluck', 'bell', 'marimba', 'keys', 'blip', 'glass', 'brass'];
/** The instrument that stands for a programming language: the same one every time. */
export const languageVoice = (name: string): string => LANG_VOICES[hashStr(name.toLowerCase()) % LANG_VOICES.length] as string;

/** Copy of a cue, so the data never changes the shared table. */
const copy = (c: Cue): Cue => structuredClone(c);

/**
 * The cue of a screen, shaped by the data of the year: more commits mean a faster and more intense piece, a long streak a denser one,
 * the archetype its key, tempo, instrument and melody, and the modifier the mood (night, dawn, bursts, lightning, languages).
 */
export function cueFor(slide: string, p: MusicProfile = {}): Cue {
  const base = CUES[slide]; if (!base) throw new Error(`No cue for the screen "${slide}"`);
  const c = copy(base);
  const commits = clamp(Math.log10(Math.max(1, p.commits ?? 300)) / 4, 0, 1); // 10 commits = 0.25, 1000 = 0.75
  const streak = clamp((p.streak ?? 7) / 30, 0, 1);
  const bump = (e: number) => { c.energy = clamp(c.energy + e, 0.05, 1); };

  if (slide === 'commits') { c.bpm = Math.round(c.bpm * (0.9 + 0.3 * commits)); if (c.from) c.from = Math.round(c.from * (0.9 + 0.3 * commits)); bump((commits - 0.6) * 0.5); }
  if (slide === 'streak') { c.bpm = Math.round(c.bpm * (0.94 + 0.14 * streak)); bump((streak - 0.25) * 0.4); const k = 1 - 0.5 * streak; for (const l of [c.hat, c.bass, c.snare, c.arp, c.clap]) if (l?.from) l.from = Math.max(1, Math.round(l.from * k)); if (c.lead?.from) c.lead.from = Math.max(2, Math.round(c.lead.from * k)); }
  if (slide === 'chrono' || slide === 'clock') { const night = clamp((p.nightPct ?? 15) / 40, 0, 1); c.bpm = Math.round(c.bpm * (1.05 - 0.18 * night)); if (slide === 'chrono' && night > 0.7) c.root -= 2; }
  if (slide === 'languages' && p.languages?.length) {
    const list = p.languages.slice(0, 5); const voices = list.map(languageVoice);
    if (c.arp) c.arp.voice = voices.length > 1 ? voices : voices[0]; if (c.arp && list.length) c.root += hashStr(list[0] as string) % 5 - 2;
  }
  if (slide === 'pipes') {
    const pct = p.pipelinePct ?? 90; c.bpm = Math.round(c.bpm * (0.96 + 0.08 * clamp((pct - 60) / 40, 0, 1)));
    const sec = c.sections?.[0]; if (sec && pct < 85) { sec.set.mode = 'mixolydian'; sec.set.chord = 'seventh'; }
    if (sec && pct < 70) { sec.set.mode = 'dorian'; sec.hit = 'tick'; }
  }
  if (slide === 'reviews' && (p.reviews ?? 0) > 0) c.bpm = Math.round(c.bpm * (0.96 + 0.1 * clamp(Math.log10(1 + (p.reviews ?? 0)) / 3, 0, 1)));
  if (slide === 'people' && (p.accounts ?? 0) > 0) bump(clamp(Math.log10(1 + (p.accounts ?? 0)) / 6, 0, 1) * 0.2);
  if (slide === 'archetype') {
    const th = themeOf(p.archetype);
    if (th) {
      c.root = th.root; c.bpm = th.bpm; c.mode = th.mode; c.from = undefined; c.ramp = undefined;
      if (c.lead) { c.lead.voice = th.lead; c.lead.motif = MOTIFS[th.motif % MOTIFS.length] as Lead['motif']; }
      c.id = `archetype`;
    }
  }
  // The rest of the screens take their key from the archetype, so the whole story shares one tonal centre, but keep their own tempo and mode.
  else if (p.archetype) { const th = themeOf(p.archetype); if (th) c.root = shiftRoot(c.root, th.root); }

  switch (p.modifier) {
    case 'night': c.bpm = Math.round(c.bpm * 0.88); c.tone *= 0.8; c.space.hall = clamp(c.space.hall + 0.15, 0, 1); break;
    case 'dawn': c.tone *= 1.1; c.space.delay = clamp(c.space.delay + 0.1, 0, 1); break;
    case 'bursty': c.swing = (c.swing ?? 0) + 0.08; bump(0.05); break;
    case 'lightning': c.bpm = Math.round(c.bpm * 1.1); bump(0.08); break;
    case 'steady': c.swing = 0; break;
    case 'polyglot': if (c.arp && typeof c.arp.voice === 'string') c.arp.voice = [c.arp.voice, 'marimba', 'bell']; break;
    default:
  }
  if (c.from) c.from = Math.min(c.from, c.bpm - 4);
  return c;
}
/** Moves a tonic to the pitch class of the archetype's, within a fifth of where it was, so each screen keeps its register. */
export function shiftRoot(root: number, target: number): number {
  const pc = ((target % 12) + 12) % 12; let r = root - (((root % 12) + 12) % 12) + pc;
  while (r - root > 6) r -= 12; while (root - r > 6) r += 12;
  return r;
}

/** Reads the music profile from a bundle's stats and profile (kept structural so this file needs no other module). */
export function profileOf(b: { profile: { archetype?: { id: string } | null; modifier?: string | null }; stats: Record<string, any> }): MusicProfile {
  const s = b.stats;
  return {
    archetype: b.profile.archetype?.id ?? null, modifier: b.profile.modifier ?? null, commits: s['volume.commits'], streak: s['streak.longest'], nightPct: s['rhythm.nightPct'], dawnPct: s['rhythm.dawnPct'],
    pipelinePct: s['delivery.successPct'] ?? null, reviews: (s['collab.reviewsGiven'] ?? 0) + (s['collab.reviewsReceived'] ?? 0), accounts: s.impact?.accounts,
    languages: Array.isArray(s['code.languages']) ? s['code.languages'].map((l: { name: string }) => l.name).filter((n: unknown) => typeof n === 'string') : [],
  };
}
