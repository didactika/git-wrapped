import type { Cue, Layer } from '../cues';
import type { PlayCue } from '../design';
import { METERS, Timeline, charVel, chordTones, parsePattern, quantizeSwitch, rng, scaleNote, hashStr } from '../theory/theory';

/** What the conductor asks the synthesiser to play. Times are in seconds of the audio clock. Nothing here touches Web Audio, so it is tested in plain Node. */
export type Ev =
  | { t: number; k: 'cue'; id: number; cue: Cue; bpm: number }
  | { t: number; k: 'drum'; id: number; v: string; vel: number; alt?: boolean }
  | { t: number; k: 'note'; id: number; v: string; midi: number; dur: number; vel: number }
  | { t: number; k: 'pad'; id: number; v: string; midis: number[]; dur: number; vel: number }
  | { t: number; k: 'tex'; id: number; kind: string; dur: number; vel: number }
  | { t: number; k: 'fx'; name: 'riser' | 'swell' | 'impact' | 'sparkle'; dur: number; vel: number; kind?: string; midi?: number; voice?: string }
  | { t: number; k: 'bus'; id: number; op: 'sweep' | 'out'; dur: number };

export interface HitOptions {
  /** Moment of the hit on the audio clock. Without it the hit sounds now. */
  at?: number;
  /** Length of a ratchet and number of ticks. */
  dur?: number; n?: number; even?: boolean;
  /** 0…1 */
  vel?: number;
  /** Position in a run (the 3rd badge, the 5th digit…), which sets the pitch. */
  i?: number;
}
interface PendingHit { name: string; t: number; o: HitOptions; scene: number }
interface Playing { id: number; cue: Cue; tl: Timeline; step: number; start: number; padUntil: number; texUntil: number; sectionDone: Set<number> }
interface Pending { cue: Cue; time: number; step: number }

/** Seconds of music planned ahead of the clock, and the lead a change of cue needs so nothing is already planned past it. */
export const LOOKAHEAD = 0.3;
export const SWITCH_LEAD = 0.42;
/** Longest wait for the line of a bar; beyond it the change lands on a half-bar or a beat. */
export const SWITCH_WAIT = 1.7;
const SNAP = 0.09;

const DRUMS = ['kick', 'snare', 'clap', 'hat', 'ohat', 'shaker', 'perc'] as const;
const DEFAULT_VOICE: Record<(typeof DRUMS)[number], string> = { kick: 'tight', snare: 'snare', clap: 'clap', hat: 'hat', ohat: 'ohat', shaker: 'shaker', perc: 'tick' };
/** The instrument the design of a cue has in place of another. */
const subOf = (cue: PlayCue, v: string): string => cue.sub?.[v] ?? v;
/** Small hits that are played as notes; the others are drums. */
const NOTE_TICKS = new Set(['marimba', 'blip', 'bell', 'beep', 'pulse', 'kalimba', 'vibes', 'pizz', 'glass']);
const pick = <T,>(a: T | T[] | undefined, bar: number): T | undefined => (Array.isArray(a) ? a[((bar % a.length) + a.length) % a.length] : a);

/** The cue as it is at a bar: the cue itself with the sections that already started laid over it. */
export function effective(cue: Cue, bar: number): Cue {
  let e: Cue = cue;
  for (const s of cue.sections ?? []) {
    if (bar < s.at) continue;
    e = { ...e };
    for (const [k, v] of Object.entries(s.set)) { if (v === null) delete (e as unknown as Record<string, unknown>)[k]; else (e as unknown as Record<string, unknown>)[k] = v; }
  }
  return e;
}
const on = (l: Layer | undefined, bar: number, energy: number): l is Layer => !!l && bar >= (l.from ?? 0) && (l.until === undefined || bar < l.until) && energy >= (l.min ?? 0);

export class Conductor {
  private cur: Playing | null = null; private pending: Pending | null = null; private after: Cue | null = null;
  private out: Ev[] = []; private hits: PendingHit[] = [];
  private ids = 0; private scene = 0; private rand = rng(7);

  get playing(): boolean { return !!this.cur; }
  get cueId(): string | null { return this.cur?.cue.id ?? null; }
  /** Time the pending change of cue lands at, if any. */
  get switchAt(): number | null { return this.pending?.time ?? null; }

  /** Asks for another piece. The first one starts at once; the next ones land on the metrical grid of the one that is playing. Returns when the new piece starts. */
  setCue(cue: Cue, now: number): number {
    this.scene++; this.hits = [];
    return this.request(cue, now);
  }

  private request(cue: Cue, now: number): number {
    if (!this.cur) { const t = now + 0.1; this.start(cue, t, true); return t; }
    if (this.pending) {
      if (now + SWITCH_LEAD <= this.pending.time) { this.pending.cue = cue; return this.pending.time; }
      this.after = cue; return this.pending.time;
    }
    const c = this.cur; const q = quantizeSwitch(c.tl, c.cue.meter, now, SWITCH_LEAD, SWITCH_WAIT);
    this.pending = { cue, time: q.time, step: q.step };
    const T = q.time;
    // The old piece closes its filter over the last stretch and the new one is announced by a rise.
    const sweepFrom = Math.max(now + 0.02, T - 1.6);
    this.out.push({ t: sweepFrom, k: 'bus', id: c.id, op: 'sweep', dur: T - sweepFrom });
    if (cue.entry !== 'none') {
      const rs = Math.max(now + 0.02, T - Math.min(2.4, Math.max(0.6, T - now)));
      this.out.push({ t: rs, k: 'fx', name: cue.entry === 'swell' ? 'swell' : 'riser', dur: T - rs, vel: cue.entry === 'swell' ? 0.5 : 0.55 });
    }
    return T;
  }

  /** A hit tied to what is on the screen: it sounds in the key of the cue, on the grid when it is close to a beat. */
  hit(name: string, now: number, o: HitOptions = {}): void { this.hits.push({ name, t: o.at ?? now + 0.02, o, scene: this.scene }); }

  private start(cue: Cue, t: number, first: boolean): void {
    const id = ++this.ids; const tl = new Timeline(t, cue.bpm, cue.from ?? cue.bpm, cue.ramp ? cue.ramp * METERS[cue.meter].steps : 0);
    this.cur = { id, cue, tl, step: 0, start: t, padUntil: -1, texUntil: -1, sectionDone: new Set() };
    this.rand = rng(hashStr(cue.id) + id);
    this.out.push({ t, k: 'cue', id, cue, bpm: cue.bpm });
    const strong = cue.entry === 'riser';
    if (first) this.out.push({ t, k: 'fx', name: 'swell', dur: 2, vel: 0.35 }); else this.out.push({ t, k: 'fx', name: 'impact', dur: 1.4, vel: strong ? 0.8 : 0.4, kind: (cue as PlayCue).sub?.impact ?? cue.kit.impact, midi: cue.root + 12 });
  }

  /** Everything that sounds before `until`, in order. */
  plan(until: number): Ev[] {
    for (let guard = 0; guard < 4; guard++) {
      const c = this.cur; if (!c) break;
      const limit = this.pending ? Math.min(until, this.pending.time) : until;
      while (c.tl.at(c.step) < limit - 1e-9) { this.emitStep(c, c.step); c.step++; }
      if (this.pending && until > this.pending.time - 1e-9) {
        const p = this.pending; this.pending = null;
        const old = c; this.out.push({ t: p.time, k: 'bus', id: old.id, op: 'out', dur: 1.5 });
        this.start(p.cue, p.time, false);
        if (this.after) { const a = this.after; this.after = null; this.request(a, p.time); }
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
    const c = this.cur; if (!c || this.pending) return;
    const rest: PendingHit[] = [];
    for (const h of this.hits) {
      if (h.scene !== this.scene) continue;
      if (h.t >= until) { rest.push(h); continue; }
      let t = Math.max(h.t, c.start + 0.02);
      // Close to a sixteenth of the music, the hit joins it.
      const k = c.tl.firstAtOrAfter(t); const near = [k - 1, k].filter((x) => x >= c.step - 40 && x >= 0).map((x) => ({ x, d: Math.abs(c.tl.at(x) - t) })).sort((a, b) => a.d - b.d)[0];
      if (near && near.d <= SNAP && c.tl.at(near.x) >= c.start) t = c.tl.at(near.x);
      const o = h.o.dur && t > h.t ? { ...h.o, dur: Math.max(0.3, h.t + h.o.dur - t) } : h.o;
      this.emitHit(c, h.name, t, o);
    }
    this.hits = rest;
  }

  private stepDur(c: Playing, k: number): number { return 60 / (c.tl.bpmAt(k) * 4); }

  private emitStep(c: Playing, k: number): void {
    const { steps, beat } = METERS[c.cue.meter]; const bar = Math.floor(k / steps); const s = k % steps;
    const e = effective(c.cue, bar); const energy = e.energy; const sd = this.stepDur(c, k);
    const dyn = e.dyn ? e.dyn.from + (1 - e.dyn.from) * Math.min(1, bar / e.dyn.bars) : 1;
    const gain = dyn * (0.72 + 0.4 * energy);
    const t = c.tl.at(k) + (s % 2 === 1 && e.swing ? e.swing * sd : 0);
    const id = c.id;

    if (s === 0) {
      for (const [i, sec] of (c.cue.sections ?? []).entries()) if (sec.at === bar && bar > 0 && !c.sectionDone.has(i) && sec.hit) { c.sectionDone.add(i); this.emitHit(c, sec.hit, t, {}); }
      const barDur = c.tl.at((bar + 1) * steps) - c.tl.at(bar * steps);
      if (e.pad && on({ p: '', from: e.pad.from, until: e.pad.until, min: e.pad.min }, bar, energy) && t >= c.padUntil - 1e-6) {
        // One chord lasts as long as the progression stays on it.
        const deg = (b: number) => (effective(c.cue, b).prog[b % effective(c.cue, b).prog.length] as number);
        let run = 1; while (run < 4 && deg(bar + run) === deg(bar) && c.tl.at((bar + run) * steps) < c.tl.at(bar * steps) + 12) run++;
        const dur = c.tl.at((bar + run) * steps) - c.tl.at(bar * steps);
        c.padUntil = c.tl.at((bar + run) * steps);
        this.out.push({ t, k: 'pad', id, v: e.pad.voice, midis: chordTones(e.mode, deg(bar), e.root, e.chord ?? 'seventh').slice(0, 4), dur: dur + 0.35, vel: (e.pad.v ?? 1) * dyn });
        void barDur;
      }
      if (e.tex && bar >= (e.tex.from ?? 0)) this.out.push({ t, k: 'tex', id, kind: e.tex.kind, dur: barDur * 2, vel: e.tex.v * dyn });
    }

    const deg = e.prog[bar % e.prog.length] as number;
    const tones = chordTones(e.mode, deg, e.root, e.chord ?? 'seventh');
    for (const name of DRUMS) {
      const l = e[name]; if (!on(l, bar, energy)) continue;
      const ch = parsePattern(pick(l.p, bar) as string, steps)[s]; const v = charVel(ch); if (!v) continue;
      const human = name === 'hat' || name === 'shaker' ? (this.rand() - 0.5) * 0.006 : 0;
      this.out.push({ t: t + human, k: 'drum', id, v: (pick(l.voice, bar) as string | undefined) ?? DEFAULT_VOICE[name], vel: Math.min(1, v * (l.v ?? 1) * gain * (0.94 + this.rand() * 0.1)), alt: ch === 'X' });
    }
    if (on(e.bass, bar, energy)) {
      const ch = parsePattern(pick(e.bass.p, bar) as string, steps)[s]; const idx = ch && /\d/.test(ch) ? Number(ch) : -1;
      if (idx >= 0) {
        let n = (tones[idx] as number) - 12; while (n < 28) n += 12; while (n > 52) n -= 12;
        this.out.push({ t, k: 'note', id, v: (pick(e.bass.voice, bar) as string | undefined) ?? 'sub', midi: n, dur: (e.bass.len ?? 3) * sd, vel: (e.bass.v ?? 1) * gain });
      }
    }
    if (on(e.arp, bar, energy)) {
      const ch = parsePattern(pick(e.arp.p, bar) as string, steps)[s]; const idx = ch && /\d/.test(ch) ? Number(ch) : -1;
      if (idx >= 0) {
        let n = (tones[idx] as number) + 12 * ((e.arp.oct ?? 1) - 1); while (n > 86) n -= 12; while (n < 40) n += 12;
        this.out.push({ t, k: 'note', id, v: (pick(e.arp.voice, bar) as string | undefined) ?? 'pluck', midi: n, dur: (e.arp.len ?? 2) * sd, vel: (e.arp.v ?? 1) * gain * (0.9 + this.rand() * 0.2) });
      }
    }
    const lead = e.lead;
    if (lead && on({ p: '', from: lead.from, until: lead.until, min: lead.min }, bar, energy)) {
      for (const [mb, ms, md, ml] of lead.motif) {
        if (mb === bar % lead.span && ms === s) {
          let n = scaleNote(e.mode, md, e.root + 12 * (lead.oct ?? 0)); while (n > 88) n -= 12;
          this.out.push({ t, k: 'note', id, v: lead.voice, midi: n, dur: ml * sd * 0.96, vel: (lead.v ?? 1) * gain });
        }
      }
    }
    void beat;
  }

  /** The notes of the named hits, in the key of the cue that is playing. */
  private emitHit(c: Playing, name: string, t: number, o: HitOptions): void {
    const cue = effective(c.cue, Math.max(0, Math.floor(c.step / METERS[c.cue.meter].steps)));
    const id = c.id; const vel = o.vel ?? 0.8; const i = o.i ?? 0;
    const degree = (d: number) => { let n = scaleNote(cue.mode, d, cue.root + 12); while (n > 88) n -= 12; return n; };
    const vo = (v: string) => subOf(cue, v);
    const tickVoice = (cue as PlayCue).sub?.tick ?? cue.kit.tick; const noteTick = NOTE_TICKS.has(tickVoice);
    const tick = (at: number, v: number, k: number) => {
      if (noteTick) this.out.push({ t: at, k: 'note', id, v: tickVoice, midi: degree([0, 2, 4, 7, 9, 11, 14][k % 7] as number), dur: 0.08, vel: v * 0.9 });
      else this.out.push({ t: at, k: 'drum', id, v: tickVoice, vel: v, alt: k % 4 === 0 });
    };
    switch (name) {
      case 'impact': this.out.push({ t, k: 'fx', name: 'impact', dur: 1.4, vel, kind: (cue as PlayCue).sub?.impact ?? cue.kit.impact }); break;
      case 'tick': tick(t, vel * 0.6, i); break;
      case 'ratchet': {
        const n = o.n ?? 12; const dur = o.dur ?? 1.2;
        for (let j = 0; j < n; j++) tick(t + dur * (o.even ? j / n : Math.pow(j / n, 1.9)), (0.28 + 0.32 * (j / n)) * vel, j);
        break;
      }
      case 'reveal': [0, 2, 4].forEach((d, j) => this.out.push({ t: t + j * 0.075, k: 'note', id, v: vo('bell'), midi: degree(d + 7 * Math.floor(i / 3)), dur: 0.4, vel: vel * 0.6 })); break;
      case 'chime': this.out.push({ t, k: 'note', id, v: vo('glass'), midi: degree([0, 2, 4, 5, 7, 9][i % 6] as number + 7 * Math.floor(i / 6)), dur: 0.5, vel: vel * 0.6 }); break;
      case 'confetti': {
        this.out.push({ t, k: 'drum', id, v: vo('clap'), vel: 0.9 * vel }); this.out.push({ t, k: 'drum', id, v: vo('deep'), vel: 0.8 * vel }); this.out.push({ t, k: 'fx', name: 'sparkle', voice: (cue as PlayCue).sub?.glass, dur: 1.6, vel: 0.7 * vel, midi: degree(0) });
        for (let j = 0; j < 9; j++) this.out.push({ t: t + 0.05 + j * 0.045, k: 'note', id, v: vo(j % 2 ? 'glass' : 'bell'), midi: degree([0, 2, 4, 7, 9, 11, 14, 16, 18][j] as number), dur: 0.3, vel: (0.35 + 0.03 * j) * vel });
        break;
      }
      case 'resolve': {
        const ton = chordTones('major', 0, cue.root, 'triad');
        this.out.push({ t, k: 'pad', id, v: vo('strings'), midis: ton.slice(0, 4), dur: 3, vel: 0.9 });
        this.out.push({ t, k: 'note', id, v: vo('bell'), midi: ton[4] as number + 12, dur: 1.5, vel: 0.8 }); this.out.push({ t, k: 'note', id, v: vo('bell'), midi: ton[2] as number + 12, dur: 1.5, vel: 0.6 });
        this.out.push({ t, k: 'fx', name: 'impact', dur: 1.2, vel: 0.5, kind: (cue as PlayCue).sub?.impact ?? 'bell' }); this.out.push({ t, k: 'fx', name: 'sparkle', voice: (cue as PlayCue).sub?.glass, dur: 1.4, vel: 0.6, midi: ton[0] as number + 24 });
        break;
      }
      case 'finale': {
        const ton = chordTones('major', 0, cue.root, 'triad');
        this.out.push({ t, k: 'pad', id, v: vo('strings'), midis: ton.slice(0, 4), dur: 5, vel: 1 });
        for (const [j, m] of [ton[0], ton[1], ton[2], ton[4]].entries()) this.out.push({ t: t + j * 0.06, k: 'note', id, v: vo('bell'), midi: (m as number) + 12, dur: 2.5, vel: 0.65 });
        this.out.push({ t, k: 'fx', name: 'impact', dur: 2, vel: 0.9, kind: (cue as PlayCue).sub?.impact ?? 'boom' }); this.out.push({ t, k: 'fx', name: 'sparkle', voice: (cue as PlayCue).sub?.glass, dur: 2, vel: 0.7, midi: ton[0] as number + 24 });
        break;
      }
      case 'tap': this.out.push({ t, k: 'note', id, v: vo('glass'), midi: degree(7), dur: 0.2, vel: 0.35 }); break;
      case 'open': [0, 2, 4].forEach((d, j) => this.out.push({ t: t + j * 0.055, k: 'note', id, v: vo('glass'), midi: degree(d), dur: 0.3, vel: 0.4 })); break;
      case 'select': this.out.push({ t, k: 'note', id, v: vo('glass'), midi: degree(4), dur: 0.35, vel: 0.5 }); this.out.push({ t: t + 0.07, k: 'note', id, v: vo('glass'), midi: degree(7), dur: 0.35, vel: 0.45 }); break;
      case 'next': this.out.push({ t, k: 'note', id, v: vo('marimba'), midi: degree(4), dur: 0.2, vel: 0.5 }); this.out.push({ t: t + 0.06, k: 'note', id, v: vo('marimba'), midi: degree(7), dur: 0.2, vel: 0.5 }); break;
      case 'prev': this.out.push({ t, k: 'note', id, v: vo('marimba'), midi: degree(7), dur: 0.2, vel: 0.5 }); this.out.push({ t: t + 0.06, k: 'note', id, v: vo('marimba'), midi: degree(4), dur: 0.2, vel: 0.5 }); break;
      case 'close': [7, 4, 0].forEach((d, j) => this.out.push({ t: t + j * 0.055, k: 'note', id, v: vo('glass'), midi: degree(d), dur: 0.3, vel: 0.4 })); break;
      default: break;
    }
  }
}
