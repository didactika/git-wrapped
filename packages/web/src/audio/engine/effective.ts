import type { Cue, Layer } from '../cues';
import type { PlayCue } from '../design';

/** The instrument the design of a cue has in place of another. */
export const subOf = (cue: PlayCue, v: string): string => cue.sub?.[v] ?? v;
export const pick = <T>(a: T | T[] | undefined, bar: number): T | undefined =>
  Array.isArray(a) ? a[((bar % a.length) + a.length) % a.length] : a;

/** The cue as it is at a bar: the cue itself with the sections that already started laid over it. */
export function effective(cue: Cue, bar: number): Cue {
  let e: Cue = cue;
  for (const s of cue.sections ?? []) {
    if (bar < s.at) continue;
    e = { ...e };
    for (const [k, v] of Object.entries(s.set)) {
      if (v === null) delete (e as unknown as Record<string, unknown>)[k];
      else (e as unknown as Record<string, unknown>)[k] = v;
    }
  }
  return e;
}

/** Whether a line plays at a bar with this energy. */
export const on = (l: Layer | undefined, bar: number, energy: number): l is Layer =>
  !!l && bar >= (l.from ?? 0) && (l.until === undefined || bar < l.until) && energy >= (l.min ?? 0);
