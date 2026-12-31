export type ModeName = 'major' | 'minor' | 'dorian' | 'phrygian' | 'lydian' | 'mixolydian' | 'harmonicMinor';

export const MODES: Record<ModeName, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
};

/** A bar in sixteenth notes (`steps`) and the number of sixteenths in one beat (`beat`). The tempo is always quarter notes per minute. */
export type MeterName = '4/4' | '3/4' | '6/8' | '5/4';
export const METERS: Record<MeterName, { steps: number; beat: number }> = {
  '4/4': { steps: 16, beat: 4 },
  '3/4': { steps: 12, beat: 4 },
  '6/8': { steps: 12, beat: 6 },
  '5/4': { steps: 20, beat: 4 },
};

/** MIDI note of a scale degree (any integer: degrees past 6 go up an octave, negative ones down). */
export function scaleNote(mode: ModeName, degree: number, root: number): number {
  const s = MODES[mode];
  const oct = Math.floor(degree / 7);
  const d = ((degree % 7) + 7) % 7;
  return root + oct * 12 + (s[d] as number);
}
export const midiHz = (n: number): number => 440 * Math.pow(2, (n - 69) / 12);
export const dbToGain = (db: number): number => Math.pow(10, db / 20);
export const gainToDb = (g: number): number => 20 * Math.log10(Math.max(1e-9, g));

export type ChordKind = 'triad' | 'seventh' | 'sus' | 'open' | 'power';
/** The tones of a chord built on a scale degree. Index 0 is the root and 1, 2 and 3 are the third, fifth and seventh (or their replacements). */
export function chordTones(mode: ModeName, degree: number, root: number, kind: ChordKind = 'seventh'): number[] {
  const ks =
    kind === 'triad'
      ? [0, 2, 4, 7]
      : kind === 'sus'
        ? [0, 1, 4, 6]
        : kind === 'open'
          ? [0, 4, 8, 9]
          : kind === 'power'
            ? [0, 4, 7, 11]
            : [0, 2, 4, 6];
  // Besides the four chord tones: the root and the third an octave up, the fifth up, and the seventh up.
  const [a, b, c, d] = ks.map((k) => scaleNote(mode, degree + k, root)) as [number, number, number, number];
  return [a, b, c, d, a + 12, b + 12, c + 12, d + 12];
}
