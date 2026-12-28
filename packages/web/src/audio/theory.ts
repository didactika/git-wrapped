/** The musical rules of the soundtrack, as plain data and pure functions so they can be tested without sound. */
export type ModeName = 'major' | 'minor' | 'dorian' | 'lydian' | 'mixolydian';
export type Timbre = 'warm' | 'glass' | 'deep';
export type ArpName = 'up' | 'pluck' | 'wide' | 'clean' | 'bells' | 'none';
export type PulseName = 'none' | 'soft' | 'build' | 'drive';

export const MODES: Record<ModeName, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10],
};

export interface Mood {
  /** MIDI note of the tonic in the pad register. */
  root: number; mode: ModeName; bpm: number; timbre: Timbre; arp: ArpName; pulse: PulseName;
  /** Scale degrees of the four bars. */
  prog: number[];
  /** 0 calm … 1 festive. */
  energy: number;
  /** Plays one octave lower and slower. */
  low?: boolean;
}

/** MIDI note of a scale degree (any integer: degrees past 6 go up an octave, negative ones down). */
export function scaleNote(mode: ModeName, degree: number, root: number): number {
  const s = MODES[mode]; const oct = Math.floor(degree / 7); const d = ((degree % 7) + 7) % 7;
  return root + oct * 12 + (s[d] as number);
}
/** A seventh chord on a degree: root, third, fifth and seventh of the scale. */
export const chordNotes = (m: Mood, bar: number): number[] => { const d = m.prog[((bar % 4) + 4) % 4] as number; return [0, 2, 4, 6].map((k) => scaleNote(m.mode, d + k, m.root)); };
export const midiHz = (n: number): number => 440 * Math.pow(2, (n - 69) / 12);

/** Arpeggio patterns: index into the chord tones (4 = the root an octave up), null = rest. One entry per sixteenth. */
export const PATTERNS: Record<Exclude<ArpName, 'none'>, (number | null)[]> = {
  up: [0, null, 1, null, 2, null, 3, null, 4, null, 3, null, 2, null, 1, null],
  pluck: [0, null, null, 2, null, null, 1, null, null, 3, null, null, 2, null, null, null],
  wide: [0, null, null, null, null, null, null, null, 2, null, null, null, 4, null, null, null],
  clean: [0, 2, 1, 3, 0, 2, 1, 3, 4, 2, 1, 3, 0, 2, 1, 3],
  bells: [4, null, null, 2, null, 3, null, null, 4, null, 1, null, null, 3, null, 2],
};

const PROGS = { warm: [0, 5, 3, 4], rise: [0, 1, 3, 4], bright: [0, 4, 5, 3], drive: [5, 3, 0, 4], dream: [0, 2, 5, 4], hold: [0, 0, 3, 3] };
const base = (over: Partial<Mood>): Mood => ({ root: 48, mode: 'major', bpm: 88, timbre: 'warm', arp: 'pluck', pulse: 'soft', prog: PROGS.warm, energy: 0.5, ...over });

/** The character of each screen. The archetype later sets the key, tempo and timbre; the screen sets how it is played. */
const SLIDE_MOODS: Record<string, Partial<Mood>> = {
  login: { arp: 'wide', pulse: 'none', energy: 0.28, mode: 'lydian', prog: PROGS.dream },
  home: { arp: 'pluck', pulse: 'soft', energy: 0.4, mode: 'lydian', prog: PROGS.bright },
  open: { mode: 'lydian', arp: 'wide', pulse: 'none', energy: 0.4, prog: PROGS.bright },
  commits: { mode: 'major', arp: 'up', pulse: 'soft', energy: 0.58, prog: PROGS.warm },
  lines: { mode: 'dorian', arp: 'clean', pulse: 'soft', energy: 0.55, prog: PROGS.rise },
  calendar: { mode: 'major', arp: 'bells', pulse: 'none', energy: 0.4, prog: PROGS.hold },
  streak: { mode: 'mixolydian', arp: 'up', pulse: 'build', energy: 0.7, prog: PROGS.rise },
  biggest: { mode: 'minor', arp: 'clean', pulse: 'drive', energy: 0.82, prog: PROGS.drive },
  clock: { mode: 'major', arp: 'pluck', pulse: 'soft', energy: 0.45, prog: PROGS.warm },
  chrono: { mode: 'minor', arp: 'wide', pulse: 'none', energy: 0.3, prog: PROGS.hold, timbre: 'deep', low: true },
  words: { mode: 'dorian', arp: 'bells', pulse: 'none', energy: 0.4, prog: PROGS.dream },
  languages: { mode: 'dorian', arp: 'up', pulse: 'soft', energy: 0.55, prog: PROGS.bright },
  repos: { mode: 'major', arp: 'pluck', pulse: 'soft', energy: 0.5, prog: PROGS.warm },
  pipes: { mode: 'mixolydian', arp: 'clean', pulse: 'soft', energy: 0.58, prog: PROGS.bright },
  people: { mode: 'lydian', arp: 'wide', pulse: 'none', energy: 0.5, prog: PROGS.dream, timbre: 'glass' },
  globe: { mode: 'lydian', arp: 'wide', pulse: 'none', energy: 0.55, prog: PROGS.dream, timbre: 'glass' },
  plugin: { mode: 'major', arp: 'up', pulse: 'build', energy: 0.68, prog: PROGS.rise },
  pulse: { mode: 'minor', arp: 'wide', pulse: 'none', energy: 0.3, prog: PROGS.hold, timbre: 'deep', low: true },
  net: { mode: 'dorian', arp: 'bells', pulse: 'soft', energy: 0.5, prog: PROGS.bright },
  reviews: { mode: 'major', arp: 'clean', pulse: 'none', energy: 0.5, prog: PROGS.warm, timbre: 'glass' },
  growth: { mode: 'major', arp: 'up', pulse: 'build', energy: 0.7, prog: PROGS.rise },
  archetype: { mode: 'lydian', arp: 'bells', pulse: 'soft', energy: 0.62, prog: PROGS.bright },
  badges: { mode: 'major', arp: 'bells', pulse: 'soft', energy: 0.7, prog: PROGS.bright, timbre: 'glass' },
  print: { mode: 'lydian', arp: 'bells', pulse: 'none', energy: 0.45, prog: PROGS.dream, timbre: 'glass' },
  share: { mode: 'major', arp: 'up', pulse: 'drive', energy: 0.92, prog: PROGS.bright },
};

/** Key (tonic as a MIDI note near C3), tempo and timbre of each archetype. */
const ARCHETYPES: Record<string, { root: number; bpm: number; timbre: Timbre }> = {
  scalpel: { root: 50, bpm: 108, timbre: 'glass' }, cartographer: { root: 57 - 12, bpm: 88, timbre: 'warm' }, cathedral: { root: 45, bpm: 64, timbre: 'deep' },
  gardener: { root: 53, bpm: 80, timbre: 'warm' }, lighthouse: { root: 55, bpm: 72, timbre: 'glass' }, firefighter: { root: 52, bpm: 124, timbre: 'warm' },
  alchemist: { root: 49, bpm: 92, timbre: 'glass' }, clockmaker: { root: 46, bpm: 100, timbre: 'glass' }, storm: { root: 54, bpm: 128, timbre: 'warm' }, bridge: { root: 55, bpm: 94, timbre: 'warm' },
};
const MODIFIERS: Record<string, { bpm?: number; low?: boolean }> = { night: { bpm: 0.85, low: true }, dawn: { bpm: 0.95 }, steady: {}, bursty: { bpm: 1.08 }, lightning: { bpm: 1.15 }, polyglot: {} };

export function moodFor(slide: string, o: { archetype?: string | null; modifier?: string | null } = {}): Mood {
  const a = o.archetype ? ARCHETYPES[o.archetype] : undefined; const mod = o.modifier ? MODIFIERS[o.modifier] : undefined;
  const m = base({ ...(a ?? {}), ...(SLIDE_MOODS[slide] ?? {}) });
  // The archetype keeps its own timbre except where the screen asks for a special one (deep for night, glass for the globe).
  if (a && !SLIDE_MOODS[slide]?.timbre) m.timbre = a.timbre;
  if (mod?.bpm) m.bpm = Math.round(m.bpm * mod.bpm);
  if (mod?.low) m.low = true;
  if (m.low) { m.root = Math.max(36, m.root - 12); m.bpm = Math.round(m.bpm * 0.72); }
  return m;
}

/** Playing density of the arpeggio for an energy level: how many of the pattern's notes are heard. */
export const arpKeep = (energy: number): number => (energy < 0.35 ? 0.4 : energy < 0.6 ? 0.7 : 1);
