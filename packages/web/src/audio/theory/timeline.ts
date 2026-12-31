import { METERS, type MeterName } from './harmony';

/** Times of the sixteenth notes of a cue, with an optional tempo ramp (the tempo glides from `from` to `to` over `rampSteps`). */
export class Timeline {
  private times: number[];
  constructor(
    readonly start: number,
    readonly bpm: number,
    readonly from: number,
    readonly rampSteps: number,
  ) {
    this.times = [start];
  }
  bpmAt(k: number): number {
    return this.rampSteps > 0 && k < this.rampSteps
      ? this.from + (this.bpm - this.from) * (k / this.rampSteps)
      : this.bpm;
  }
  /** Absolute time of sixteenth number k. */
  at(k: number): number {
    while (this.times.length <= k) {
      const i = this.times.length - 1;
      this.times.push((this.times[i] as number) + 60 / (this.bpmAt(i) * 4));
    }
    return this.times[k] as number;
  }
  /** Index of the first sixteenth at or after time t. */
  firstAtOrAfter(t: number): number {
    let k = 0;
    while (this.at(k) < t - 1e-9) k++;
    return k;
  }
}

/**
 * The moment a change of cue lands: the first line of the bar at least `minLead` seconds away; if it is farther than `maxWait`, the first half-bar line,
 * and failing that the first beat. Always a point of the metrical grid of the cue that is playing.
 */
export function quantizeSwitch(
  tl: Timeline,
  meter: MeterName,
  now: number,
  minLead: number,
  maxWait: number,
): { step: number; time: number; unit: 'bar' | 'half' | 'beat' } {
  const { steps, beat } = METERS[meter];
  const earliest = now + minLead;
  const next = (unit: number) => {
    let k = Math.max(0, Math.ceil(tl.firstAtOrAfter(earliest) / unit) * unit);
    while (tl.at(k) < earliest) k += unit;
    return k;
  };
  const bar = next(steps);
  if (tl.at(bar) - now <= maxWait) return { step: bar, time: tl.at(bar), unit: 'bar' };
  const half = steps % (2 * beat) === 0 ? next(steps / 2) : -1;
  if (half >= 0 && tl.at(half) - now <= maxWait) return { step: half, time: tl.at(half), unit: 'half' };
  const b = next(beat);
  return { step: b, time: tl.at(b), unit: 'beat' };
}
