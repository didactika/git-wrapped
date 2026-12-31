import type { Cue } from '../cues';
import type { PlayCue } from '../design';
import { METERS, Timeline, hashStr, quantizeSwitch, rng } from '../theory';
import type { Ev, HitOptions, Pending, PendingHit, Playing } from './conductor.types';
import { hitEvents } from './hits';
import { stepEvents } from './step';

export type { Ev, HitOptions } from './conductor.types';
export { effective } from './effective';

/** Seconds of music planned ahead of the clock, and the lead a change of cue needs so nothing is already planned past it. */
export const LOOKAHEAD = 0.3;
export const SWITCH_LEAD = 0.42;
/** Longest wait for the line of a bar; beyond it the change lands on a half-bar or a beat. */
export const SWITCH_WAIT = 1.7;
const SNAP = 0.09;

export class Conductor {
  private cur: Playing | null = null;
  private pending: Pending | null = null;
  private after: Cue | null = null;
  private out: Ev[] = [];
  private hits: PendingHit[] = [];
  private ids = 0;
  private scene = 0;
  private rand = rng(7);

  get playing(): boolean {
    return !!this.cur;
  }
  get cueId(): string | null {
    return this.cur?.cue.id ?? null;
  }
  /** Time the pending change of cue lands at, if any. */
  get switchAt(): number | null {
    return this.pending?.time ?? null;
  }

  /** Asks for another piece. The first one starts at once; the next ones land on the metrical grid of the one that is playing. Returns when the new piece starts. */
  setCue(cue: Cue, now: number): number {
    this.scene++;
    this.hits = [];
    return this.request(cue, now);
  }

  private request(cue: Cue, now: number): number {
    if (!this.cur) {
      const t = now + 0.1;
      this.start(cue, t, true);
      return t;
    }
    if (this.pending) {
      if (now + SWITCH_LEAD <= this.pending.time) {
        this.pending.cue = cue;
        return this.pending.time;
      }
      this.after = cue;
      return this.pending.time;
    }
    const c = this.cur;
    const q = quantizeSwitch(c.tl, c.cue.meter, now, SWITCH_LEAD, SWITCH_WAIT);
    this.pending = { cue, time: q.time, step: q.step };
    const T = q.time;
    // The old piece closes its filter over the last stretch and the new one is announced by a rise.
    const sweepFrom = Math.max(now + 0.02, T - 1.6);
    this.out.push({ t: sweepFrom, k: 'bus', id: c.id, op: 'sweep', dur: T - sweepFrom });
    if (cue.entry !== 'none') {
      const rs = Math.max(now + 0.02, T - Math.min(2.4, Math.max(0.6, T - now)));
      this.out.push({
        t: rs,
        k: 'fx',
        name: cue.entry === 'swell' ? 'swell' : 'riser',
        dur: T - rs,
        vel: cue.entry === 'swell' ? 0.5 : 0.55,
      });
    }
    return T;
  }

  /** A hit tied to what is on the screen: it sounds in the key of the cue, on the grid when it is close to a beat. */
  hit(name: string, now: number, o: HitOptions = {}): void {
    this.hits.push({ name, t: o.at ?? now + 0.02, o, scene: this.scene });
  }

  private start(cue: Cue, t: number, first: boolean): void {
    const id = ++this.ids;
    const tl = new Timeline(t, cue.bpm, cue.from ?? cue.bpm, cue.ramp ? cue.ramp * METERS[cue.meter].steps : 0);
    this.cur = { id, cue, tl, step: 0, start: t, padUntil: -1, texUntil: -1, sectionDone: new Set() };
    this.rand = rng(hashStr(cue.id) + id);
    this.out.push({ t, k: 'cue', id, cue, bpm: cue.bpm });
    const strong = cue.entry === 'riser';
    if (first) this.out.push({ t, k: 'fx', name: 'swell', dur: 2, vel: 0.35 });
    else
      this.out.push({
        t,
        k: 'fx',
        name: 'impact',
        dur: 1.4,
        vel: strong ? 0.8 : 0.4,
        kind: (cue as PlayCue).sub?.impact ?? cue.kit.impact,
        midi: cue.root + 12,
      });
  }

  /** Everything that sounds before `until`, in order. */
  plan(until: number): Ev[] {
    for (let guard = 0; guard < 4; guard++) {
      const c = this.cur;
      if (!c) break;
      const limit = this.pending ? Math.min(until, this.pending.time) : until;
      while (c.tl.at(c.step) < limit - 1e-9) {
        this.out.push(...stepEvents(c, c.step, this.rand));
        c.step++;
      }
      if (this.pending && until > this.pending.time - 1e-9) {
        const p = this.pending;
        this.pending = null;
        const old = c;
        this.out.push({ t: p.time, k: 'bus', id: old.id, op: 'out', dur: 1.5 });
        this.start(p.cue, p.time, false);
        if (this.after) {
          const a = this.after;
          this.after = null;
          this.request(a, p.time);
        }
        continue;
      }
      break;
    }
    this.playHits(until);
    const done = this.out.filter((e) => e.t < until).sort((a, b) => a.t - b.t);
    this.out = this.out.filter((e) => e.t >= until);
    return done;
  }

  private playHits(until: number): void {
    const c = this.cur;
    if (!c || this.pending) return;
    const rest: PendingHit[] = [];
    for (const h of this.hits) {
      if (h.scene !== this.scene) continue;
      if (h.t >= until) {
        rest.push(h);
        continue;
      }
      let t = Math.max(h.t, c.start + 0.02);
      // Close to a sixteenth of the music, the hit joins it.
      const k = c.tl.firstAtOrAfter(t);
      const near = [k - 1, k]
        .filter((x) => x >= c.step - 40 && x >= 0)
        .map((x) => ({ x, d: Math.abs(c.tl.at(x) - t) }))
        .sort((a, b) => a.d - b.d)[0];
      if (near && near.d <= SNAP && c.tl.at(near.x) >= c.start) t = c.tl.at(near.x);
      const o = h.o.dur && t > h.t ? { ...h.o, dur: Math.max(0.3, h.t + h.o.dur - t) } : h.o;
      this.out.push(...hitEvents(c, h.name, t, o));
    }
    this.hits = rest;
  }
}
