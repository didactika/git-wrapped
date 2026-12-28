/** The musical rules of the soundtrack as plain data and pure functions, so they are tested without making a sound. */
export type ModeName = 'major' | 'minor' | 'dorian' | 'phrygian' | 'lydian' | 'mixolydian' | 'harmonicMinor';

export const MODES: Record<ModeName, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
};

/** A bar in sixteenth notes (`steps`) and the number of sixteenths in one beat (`beat`). The tempo is always quarter notes per minute. */
export type MeterName = '4/4' | '3/4' | '6/8' | '5/4';
export const METERS: Record<MeterName, { steps: number; beat: number }> = {
  '4/4': { steps: 16, beat: 4 }, '3/4': { steps: 12, beat: 4 }, '6/8': { steps: 12, beat: 6 }, '5/4': { steps: 20, beat: 4 },
};

/** MIDI note of a scale degree (any integer: degrees past 6 go up an octave, negative ones down). */
export function scaleNote(mode: ModeName, degree: number, root: number): number {
  const s = MODES[mode]; const oct = Math.floor(degree / 7); const d = ((degree % 7) + 7) % 7;
  return root + oct * 12 + (s[d] as number);
}
export const midiHz = (n: number): number => 440 * Math.pow(2, (n - 69) / 12);
export const dbToGain = (db: number): number => Math.pow(10, db / 20);
export const gainToDb = (g: number): number => 20 * Math.log10(Math.max(1e-9, g));

export type ChordKind = 'triad' | 'seventh' | 'sus' | 'open' | 'power';
/** The tones of a chord built on a scale degree. Index 0 is the root and 1, 2 and 3 are the third, fifth and seventh (or their replacements). */
export function chordTones(mode: ModeName, degree: number, root: number, kind: ChordKind = 'seventh'): number[] {
  const ks = kind === 'triad' ? [0, 2, 4, 7] : kind === 'sus' ? [0, 1, 4, 6] : kind === 'open' ? [0, 4, 8, 9] : kind === 'power' ? [0, 4, 7, 11] : [0, 2, 4, 6];
  // Besides the four chord tones: the root and the third an octave up, the fifth up, and the seventh up.
  const [a, b, c, d] = ks.map((k) => scaleNote(mode, degree + k, root)) as [number, number, number, number];
  return [a, b, c, d, a + 12, b + 12, c + 12, d + 12];
}

/** A step pattern: one character per sixteenth. '.' and ' ' are rests. */
export function parsePattern(p: string, steps: number): string {
  if (p.length === steps) return p;
  // A shorter pattern repeats, a longer one is cut: an authoring slip never breaks the bar.
  return Array.from({ length: steps }, (_, i) => p[i % Math.max(1, p.length)] ?? '.').join('');
}
/** Velocity of a drum character: X accent, x normal, o ghost. */
export const charVel = (ch: string | undefined): number => (ch === 'X' ? 1 : ch === 'x' ? 0.72 : ch === 'o' ? 0.34 : 0);

/** Deterministic random numbers (mulberry32), so the music and its tests repeat exactly. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Times of the sixteenth notes of a cue, with an optional tempo ramp (the tempo glides from `from` to `to` over `rampSteps`). */
export class Timeline {
  private times: number[];
  constructor(readonly start: number, readonly bpm: number, readonly from: number, readonly rampSteps: number) { this.times = [start]; }
  bpmAt(k: number): number { return this.rampSteps > 0 && k < this.rampSteps ? this.from + (this.bpm - this.from) * (k / this.rampSteps) : this.bpm; }
  /** Absolute time of sixteenth number k. */
  at(k: number): number {
    while (this.times.length <= k) { const i = this.times.length - 1; this.times.push((this.times[i] as number) + 60 / (this.bpmAt(i) * 4)); }
    return this.times[k] as number;
  }
  /** Index of the first sixteenth at or after time t. */
  firstAtOrAfter(t: number): number {
    let k = 0; while (this.at(k) < t - 1e-9) k++;
    return k;
  }
}

/**
 * The moment a change of cue lands: the first line of the bar at least `minLead` seconds away; if it is farther than `maxWait`, the first half-bar line,
 * and failing that the first beat. Always a point of the metrical grid of the cue that is playing.
 */
export function quantizeSwitch(tl: Timeline, meter: MeterName, now: number, minLead: number, maxWait: number): { step: number; time: number; unit: 'bar' | 'half' | 'beat' } {
  const { steps, beat } = METERS[meter]; const earliest = now + minLead;
  const next = (unit: number) => { let k = Math.max(0, Math.ceil(tl.firstAtOrAfter(earliest) / unit) * unit); while (tl.at(k) < earliest) k += unit; return k; };
  const bar = next(steps);
  if (tl.at(bar) - now <= maxWait) return { step: bar, time: tl.at(bar), unit: 'bar' };
  const half = steps % (2 * beat) === 0 ? next(steps / 2) : -1;
  if (half >= 0 && tl.at(half) - now <= maxWait) return { step: half, time: tl.at(half), unit: 'half' };
  const b = next(beat);
  return { step: b, time: tl.at(b), unit: 'beat' };
}
