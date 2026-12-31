/** Types of the music of a screen. The player in the web package plays them; a module only describes them as data. */

export type ModeName = 'major' | 'minor' | 'dorian' | 'phrygian' | 'lydian' | 'mixolydian' | 'harmonicMinor';
export type MeterName = '4/4' | '3/4' | '6/8' | '5/4';
export type ChordKind = 'triad' | 'seventh' | 'sus' | 'open' | 'power';

/** One instrument line of a cue. Patterns have one character per sixteenth note of the bar. */
export interface Layer {
  /** Pattern of one bar, or one per bar to cycle through. Drums: X accent, x normal, o ghost. Pitched lines: digits are chord tones (0 root, 1 third, 2 fifth, 3 seventh, 4 octave, 5 third up, 6 fifth up, 7 seventh up). */
  p: string | string[];
  /** Instrument. A list changes it from bar to bar. */
  voice?: string | string[];
  /** Loudness 0…1 (default 1). */
  v?: number;
  /** Bar of the cue where the line comes in, and where it stops. */
  from?: number;
  until?: number;
  /** The line is heard only from this energy up, so a quiet year leaves it out. */
  min?: number;
  /** Octaves above the default register, and note length in sixteenths. */
  oct?: number;
  len?: number;
}
/** A melody that repeats every `span` bars: [bar, sixteenth, scale degree (7 = an octave up), length in sixteenths]. */
export interface Lead {
  voice: string;
  motif: [number, number, number, number][];
  span: number;
  v?: number;
  from?: number;
  until?: number;
  oct?: number;
  min?: number;
}
export interface Pad {
  voice: string;
  v?: number;
  from?: number;
  until?: number;
  oct?: number;
  min?: number;
}
export interface Texture {
  kind: 'wind' | 'tape' | 'whirr';
  v: number;
  from?: number;
}
export type ImpactKind = 'boom' | 'gong' | 'slam' | 'bell' | 'pop';
export type TickKind = 'tick' | 'click' | 'marimba' | 'blip' | 'bell' | 'type';

type Nullable<T> = { [K in keyof T]?: T[K] | null };
export interface Section {
  at: number;
  set: Nullable<Omit<Cue, 'id' | 'sections'>>;
  /** A named hit that sounds when the section starts. */ hit?: string;
}

/** The piece of music of one screen. */
export interface Cue {
  id: string;
  bpm: number;
  /** The tempo glides from here to `bpm` over `ramp` bars. */
  from?: number;
  ramp?: number;
  meter: MeterName;
  /** MIDI note of the tonic (the pad register) and the scale. */
  root: number;
  mode: ModeName;
  /** Scale degree of the chord of each bar. */
  prog: number[];
  chord?: ChordKind;
  /** Delay of the off-beat sixteenths, 0…0.4. */
  swing?: number;
  kick?: Layer;
  snare?: Layer;
  clap?: Layer;
  hat?: Layer;
  ohat?: Layer;
  shaker?: Layer;
  perc?: Layer;
  bass?: Layer;
  arp?: Layer;
  lead?: Lead;
  pad?: Pad;
  tex?: Texture;
  /** Sends: small room, big hall, tempo-synced delay (beats and feedback). */
  space: { room: number; hall: number; delay: number; beats: number; fb: number };
  /** Low-pass of the cue in Hz, and its saturation 0…1. */
  tone: number;
  drive?: number;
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
  /** Optional: the energy of the piece also grows with a number of the data of the module (logarithmic scale). */
  energyBy?: { path: string; over: number; weight: number };
}
