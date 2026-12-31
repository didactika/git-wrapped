import { METERS, charVel, chordTones, parsePattern, scaleNote } from '../theory';
import type { Ev, Playing } from './conductor.types';
import { effective, on, pick } from './effective';
import { hitEvents } from './hits';

const DRUMS = ['kick', 'snare', 'clap', 'hat', 'ohat', 'shaker', 'perc'] as const;
const DEFAULT_VOICE: Record<(typeof DRUMS)[number], string> = {
  kick: 'tight',
  snare: 'snare',
  clap: 'clap',
  hat: 'hat',
  ohat: 'ohat',
  shaker: 'shaker',
  perc: 'tick',
};

const stepDur = (c: Playing, k: number): number => 60 / (c.tl.bpmAt(k) * 4);

/** Everything the sixteenth number `k` of the piece plays. */
export function stepEvents(c: Playing, k: number, rand: () => number): Ev[] {
  const out: Ev[] = [];
  const { steps, beat } = METERS[c.cue.meter];
  const bar = Math.floor(k / steps);
  const s = k % steps;
  const e = effective(c.cue, bar);
  const energy = e.energy;
  const sd = stepDur(c, k);
  const dyn = e.dyn ? e.dyn.from + (1 - e.dyn.from) * Math.min(1, bar / e.dyn.bars) : 1;
  const gain = dyn * (0.72 + 0.4 * energy);
  const t = c.tl.at(k) + (s % 2 === 1 && e.swing ? e.swing * sd : 0);
  const id = c.id;

  if (s === 0) {
    for (const [i, sec] of (c.cue.sections ?? []).entries())
      if (sec.at === bar && bar > 0 && !c.sectionDone.has(i) && sec.hit) {
        c.sectionDone.add(i);
        out.push(...hitEvents(c, sec.hit, t, {}));
      }
    const barDur = c.tl.at((bar + 1) * steps) - c.tl.at(bar * steps);
    if (
      e.pad &&
      on({ p: '', from: e.pad.from, until: e.pad.until, min: e.pad.min }, bar, energy) &&
      t >= c.padUntil - 1e-6
    ) {
      // One chord lasts as long as the progression stays on it.
      const deg = (b: number) => effective(c.cue, b).prog[b % effective(c.cue, b).prog.length] as number;
      let run = 1;
      while (run < 4 && deg(bar + run) === deg(bar) && c.tl.at((bar + run) * steps) < c.tl.at(bar * steps) + 12) run++;
      const dur = c.tl.at((bar + run) * steps) - c.tl.at(bar * steps);
      c.padUntil = c.tl.at((bar + run) * steps);
      out.push({
        t,
        k: 'pad',
        id,
        v: e.pad.voice,
        midis: chordTones(e.mode, deg(bar), e.root, e.chord ?? 'seventh').slice(0, 4),
        dur: dur + 0.35,
        vel: (e.pad.v ?? 1) * dyn,
      });
      void barDur;
    }
    if (e.tex && bar >= (e.tex.from ?? 0))
      out.push({ t, k: 'tex', id, kind: e.tex.kind, dur: barDur * 2, vel: e.tex.v * dyn });
  }

  const deg = e.prog[bar % e.prog.length] as number;
  const tones = chordTones(e.mode, deg, e.root, e.chord ?? 'seventh');
  for (const name of DRUMS) {
    const l = e[name];
    if (!on(l, bar, energy)) continue;
    const ch = parsePattern(pick(l.p, bar) as string, steps)[s];
    const v = charVel(ch);
    if (!v) continue;
    const human = name === 'hat' || name === 'shaker' ? (rand() - 0.5) * 0.006 : 0;
    out.push({
      t: t + human,
      k: 'drum',
      id,
      v: (pick(l.voice, bar) as string | undefined) ?? DEFAULT_VOICE[name],
      vel: Math.min(1, v * (l.v ?? 1) * gain * (0.94 + rand() * 0.1)),
      alt: ch === 'X',
    });
  }
  if (on(e.bass, bar, energy)) {
    const ch = parsePattern(pick(e.bass.p, bar) as string, steps)[s];
    const idx = ch && /\d/.test(ch) ? Number(ch) : -1;
    if (idx >= 0) {
      let n = (tones[idx] as number) - 12;
      while (n < 28) n += 12;
      while (n > 52) n -= 12;
      out.push({
        t,
        k: 'note',
        id,
        v: (pick(e.bass.voice, bar) as string | undefined) ?? 'sub',
        midi: n,
        dur: (e.bass.len ?? 3) * sd,
        vel: (e.bass.v ?? 1) * gain,
      });
    }
  }
  if (on(e.arp, bar, energy)) {
    const ch = parsePattern(pick(e.arp.p, bar) as string, steps)[s];
    const idx = ch && /\d/.test(ch) ? Number(ch) : -1;
    if (idx >= 0) {
      let n = (tones[idx] as number) + 12 * ((e.arp.oct ?? 1) - 1);
      while (n > 86) n -= 12;
      while (n < 40) n += 12;
      out.push({
        t,
        k: 'note',
        id,
        v: (pick(e.arp.voice, bar) as string | undefined) ?? 'pluck',
        midi: n,
        dur: (e.arp.len ?? 2) * sd,
        vel: (e.arp.v ?? 1) * gain * (0.9 + rand() * 0.2),
      });
    }
  }
  const lead = e.lead;
  if (lead && on({ p: '', from: lead.from, until: lead.until, min: lead.min }, bar, energy)) {
    for (const [mb, ms, md, ml] of lead.motif) {
      if (mb === bar % lead.span && ms === s) {
        let n = scaleNote(e.mode, md, e.root + 12 * (lead.oct ?? 0));
        while (n > 88) n -= 12;
        out.push({ t, k: 'note', id, v: lead.voice, midi: n, dur: ml * sd * 0.96, vel: (lead.v ?? 1) * gain });
      }
    }
  }
  void beat;
  return out;
}
