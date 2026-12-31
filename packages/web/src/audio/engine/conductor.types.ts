import type { Cue } from '../cues';
import type { Timeline } from '../theory';

/** What the conductor asks the synthesiser to play. Times are in seconds of the audio clock. Nothing here touches Web Audio, so it is tested in plain Node. */
export type Ev =
  | { t: number; k: 'cue'; id: number; cue: Cue; bpm: number }
  | { t: number; k: 'drum'; id: number; v: string; vel: number; alt?: boolean }
  | { t: number; k: 'note'; id: number; v: string; midi: number; dur: number; vel: number }
  | { t: number; k: 'pad'; id: number; v: string; midis: number[]; dur: number; vel: number }
  | { t: number; k: 'tex'; id: number; kind: string; dur: number; vel: number }
  | {
      t: number;
      k: 'fx';
      name: 'riser' | 'swell' | 'impact' | 'sparkle';
      dur: number;
      vel: number;
      kind?: string;
      midi?: number;
      voice?: string;
    }
  | { t: number; k: 'bus'; id: number; op: 'sweep' | 'out'; dur: number };

export interface HitOptions {
  /** Moment of the hit on the audio clock. Without it the hit sounds now. */
  at?: number;
  /** Length of a ratchet and number of ticks. */
  dur?: number;
  n?: number;
  even?: boolean;
  /** 0…1 */
  vel?: number;
  /** Position in a run (the 3rd badge, the 5th digit…), which sets the pitch. */
  i?: number;
}
export interface PendingHit {
  name: string;
  t: number;
  o: HitOptions;
  scene: number;
}
export interface Playing {
  id: number;
  cue: Cue;
  tl: Timeline;
  step: number;
  start: number;
  padUntil: number;
  texUntil: number;
  sectionDone: Set<number>;
}
export interface Pending {
  cue: Cue;
  time: number;
  step: number;
}
