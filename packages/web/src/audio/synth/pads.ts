import { midiHz } from '../theory';
import type { Kit } from './kit';
import { NOTES } from './notes';
import type { Bus, Partial as PadPartial } from './synth.types';

/** A pair of vowel formants ("ah") in front of a filter, so a saw sounds like a voice. */
function formant(k: Kit, to: AudioNode): AudioNode {
  const c = k.ctx;
  const inn = c.createGain();
  for (const [fr, q, g] of [
    [720, 6, 1],
    [1100, 8, 0.7],
  ] as const) {
    const bp = k.filt('bandpass', fr, q);
    const gg = c.createGain();
    gg.gain.value = g * 2.2;
    inn.connect(bp);
    bp.connect(gg);
    gg.connect(to);
  }
  return inn;
}

/** How one tone of a chord sounds in each pad; the others are a pair of detuned saws. */
export const PADS: Record<string, PadPartial> = {
  glass: (k, { f, t, end, lp }) => {
    const o = k.osc('sine', f, t, end);
    const o2 = k.osc('triangle', f * 2, t, end, 4);
    const g = k.ctx.createGain();
    g.gain.value = 0.3;
    o.connect(lp);
    o2.connect(g);
    g.connect(lp);
  },
  hum: (k, { f, i, t, end, lp }) => {
    const o = k.osc(i ? 'sine' : 'triangle', i ? f : f / 2, t, end, i % 2 ? 3 : -3);
    const g = k.ctx.createGain();
    g.gain.value = i ? 0.16 : 0.4;
    o.connect(g);
    g.connect(lp);
  },
  chip: (k, { f, t, end, lp }) => {
    const o = k.osc('square', f, t, end);
    const g = k.ctx.createGain();
    g.gain.value = 0.05;
    o.connect(g);
    g.connect(lp);
  },
  space: (k, { f, t, end, lp }) => {
    for (const [dt, gain] of [
      [-6, 0.22],
      [7, 0.22],
    ] as const) {
      const o = k.osc('sine', f, t, end, dt);
      const g = k.ctx.createGain();
      g.gain.value = gain;
      o.connect(g);
      g.connect(lp);
    }
    const o = k.osc('sine', f * 3, t, end, 2);
    const g = k.ctx.createGain();
    g.gain.value = 0.03;
    o.connect(g);
    g.connect(lp);
  },
  deep: (k, { f, i, t, end, lp }) => {
    k.osc('triangle', f, t, end, i % 2 ? 5 : -5).connect(lp);
  },
};
const saws: PadPartial = (k, { f, t, end, lp, v, per }) => {
  const dets = v === 'strings' ? [-9, 0, 9] : [-7, 7];
  for (const dt of dets) {
    const o = k.osc('sawtooth', f, t, end, dt);
    const g = k.ctx.createGain();
    g.gain.value = per;
    o.connect(g);
    g.connect(v === 'choir' || v === 'air' ? formant(k, lp) : lp);
  }
};

/** A held chord, rising and falling over its length. */
export function pad(k: Kit, b: Bus, t: number, v: string, midis: number[], dur: number, vel: number): void {
  const c = k.ctx;
  const end = t + dur + 0.6;
  const vv = Math.max(0.02, vel);
  const a = Math.min(1.2, dur * 0.35);
  const env = c.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(vv, t + a);
  env.gain.setValueAtTime(vv, Math.max(t + a, t + dur - 0.3));
  env.gain.linearRampToValueAtTime(0.0001, end);
  env.connect(b.in);
  if (v === 'ep') {
    midis.forEach((m, i) =>
      NOTES.rhodes!(k, {
        out: b.in,
        t: t + i * 0.018,
        v: 'rhodes',
        f: midiHz(m + 12),
        vv: Math.max(0.02, vv * 0.34),
        d: Math.max(0.05, Math.min(1.4, dur)),
        midi: m + 12,
      }),
    );
    return;
  }
  const cut =
    { hum: 420, chip: 1500, space: 1800, warm: 1100, strings: 2300, glass: 3600, deep: 520, air: 2600, choir: 3000 }[
      v
    ] ?? 1200;
  const lp = k.filt('lowpass', cut * 0.6, 0.5);
  lp.frequency.setValueAtTime(cut * 0.6, t);
  lp.frequency.linearRampToValueAtTime(cut, t + a);
  lp.connect(env);
  const per = { warm: 0.07, strings: 0.05, glass: 0.13, deep: 0.16, air: 0.05, choir: 0.05 }[v] ?? 0.08;
  const part = Object.hasOwn(PADS, v) ? PADS[v]! : saws;
  midis.forEach((m, i) => part(k, { f: midiHz(m), i, t, end, lp, v, per }));
  if (v === 'air') {
    const n = k.noiseSrc(t, end);
    const bp = k.filt('bandpass', midiHz((midis[0] as number) + 12), 4);
    n.connect(bp);
    const g = k.ctx.createGain();
    g.gain.value = 0.35;
    bp.connect(g);
    g.connect(lp);
  }
}
