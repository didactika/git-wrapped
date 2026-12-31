import type { ModeName } from '../theory';
import type { DesignScore } from '../design';

/** What the music learns from the year of the person. */
export interface MusicProfile {
  archetype?: string | null;
  modifier?: string | null;
  commits?: number;
  streak?: number;
  nightPct?: number;
  dawnPct?: number;
  pipelinePct?: number | null;
  reviews?: number;
  languages?: string[];
  /** Data of the modules (`stats.ext`), for the pieces whose energy grows with one of their numbers. */
  ext?: Record<string, unknown>;
  /** The sound of the design of the year on show; without it the cues play as they are. */
  score?: DesignScore;
}

/** Key, tempo, mode, melody and brass of each archetype's theme. */
export interface Theme {
  root: number;
  bpm: number;
  mode: ModeName;
  lead: string;
  motif: number;
}
