/** What the audio report measures, and the lab that the page of the report holds. */
export interface Measure {
  peakDb: number;
  rmsDb: number;
  dc: number;
  clipped: number;
  crestDb: number;
  bands: number[];
  centroid: number;
  above5k: number;
  shrillDb: number;
  loudMin: number;
  loudMax: number;
  loudPer: number[];
}

export interface PieceMeasure extends Measure {
  trim: number;
  bpm: number;
  meter: unknown;
  mode: string;
  root: number;
  onsets: number;
  events: number;
  hits: number;
}

export interface StoryMeasure extends Measure {
  jumps: number[];
  seconds: number;
}

export interface ArchetypeMeasure {
  peakDb: number;
  rmsDb: number;
  centroid: number;
  bpm: number;
  mode: string;
  root: number;
  lead: string;
}

export interface Voiced {
  voice?: string | string[];
  kind?: string;
}

export interface Cue {
  trim: number;
  bpm: number;
  meter: unknown;
  mode: string;
  root: number;
  kick?: Voiced;
  snare?: Voiced;
  clap?: Voiced;
  hat?: Voiced;
  ohat?: Voiced;
  shaker?: Voiced;
  perc?: Voiced;
  bass?: Voiced;
  arp?: Voiced;
  lead: { voice: string };
  pad?: { voice: string };
  tex?: { kind: string };
  sections?: unknown[];
  entry: unknown;
  kit: { impact: unknown };
}

/** The bundle of packages/web/src/audio that the report builds and puts in its page. */
export interface AudioLab {
  SLIDE_ORDER: string[];
  CUES: Record<string, Cue>;
  SCORES: Record<string, unknown>;
  cueFor(id: string, profile: object): Cue;
  planFor(id: string, shape: object): { after: number; name: string; o?: unknown }[];
  renderSession(
    steps: object[],
    seconds: number,
    profile: object,
  ): Promise<{ left: Float32Array; right: Float32Array; sampleRate: number; events: { k: string }[] }>;
}

declare global {
  const Lab: AudioLab;
  interface Window {
    analyseAll(seconds: number, score?: string, from?: number): Promise<Record<string, PieceMeasure>>;
    analyseStory(per: number): Promise<StoryMeasure>;
    analyseArchetypes(ids: string[]): Promise<Record<string, ArchetypeMeasure>>;
  }
}
