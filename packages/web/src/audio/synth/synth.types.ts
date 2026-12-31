import type { Cue } from '../cues';
import type { Kit } from './kit';

/** The strip of the mix one piece plays through. */
export interface Bus {
  in: GainNode;
  tone: BiquadFilterNode;
  out: GainNode;
  cue: Cue;
  base: number;
  retire?: number;
}

/** A percussion voice: `vv` is its velocity and `alt` its accent. */
export type Drum = (k: Kit, hit: { out: AudioNode; t: number; v: string; vv: number; alt: boolean }) => void;
/** A pitched voice: `f` is the frequency of `midi`, `d` its length. */
export type Note = (
  k: Kit,
  note: { out: AudioNode; t: number; v: string; f: number; vv: number; d: number; midi: number },
) => void;
/** One tone of a held chord. */
export type Partial = (
  k: Kit,
  tone: { f: number; i: number; t: number; end: number; lp: AudioNode; v: string; per: number },
) => void;
/** A bed of noise: `n` is the noise and `env` its envelope. */
export type Texture = (k: Kit, bed: { n: AudioBufferSourceNode; env: GainNode; t: number; end: number }) => void;
/** A big hit in the key of `root`. */
export type Impact = (k: Kit, hit: { out: AudioNode; t: number; vel: number; root: number }) => void;
