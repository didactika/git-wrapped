import type { Cue, Lead, MeterName, ModeName, ChordKind } from '@git-wrapped/module-api/audio';
import type { LINES } from './lines';

/** A cue as the player takes it: `sub` names the instrument that stands for another in the named hits, and the hit kit of a design. */
export type PlayCue = Cue & { sub?: Record<string, string> };

export type LineName = (typeof LINES)[number];
export type Pattern = string | string[];
/** The patterns a screen plays: a line that is not named is silent. */
export type Lines = Partial<Record<LineName, Pattern>>;

export interface ScreenScore extends Lines {
  meter?: MeterName; bpm?: number; mode?: ModeName; prog?: number[];
  /** A melody of this screen (the one of the archetype still wins over it). */
  motif?: Lead['motif'];
  /** What plays from the first section on (the resolved pipelines, the second half, the finale). Without it the section keeps its own lines. */
  after?: Lines;
}

export interface DesignScore {
  /** The instrument of each line. A line with no instrument here keeps the one of the cue. */
  kit: Partial<Record<LineName, { voice: string; v?: number; oct?: number; len?: number }>>;
  lead: string; pad: { voice: string; v: number } | null;
  tex?: { kind: string; v: number; from?: number };
  /** Factor on the tempo, delay of the off-beats, and modes that stand for others (the pipelines keep theirs). */
  tempo: number; swing?: number; modes?: Partial<Record<ModeName, ModeName>>; chord?: ChordKind;
  space: { room: number; hall: number; delay: number; beats: number; fb: number };
  /** Factor on the low-pass of each cue, and saturation. */
  tone: number; drive?: number;
  entry?: Cue['entry'];
  /** Sound of the big hit and of the small ones. */
  impact: string; tick: string;
  /** Instruments that stand for others: in hits, in the themes of the archetypes and in module screens. */
  sub: Record<string, string>;
  /** The instruments a programming language is given. */
  languages: string[];
  screens: Record<string, ScreenScore>;
  /** Screens that modules add, by meter. */
  other: Partial<Record<MeterName, Lines>>;
  /** Level trim of each screen in dB, measured by scripts/audio-report.mjs. */
  trim: Record<string, number>;
}
