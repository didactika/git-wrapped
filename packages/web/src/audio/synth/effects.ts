import { midiHz, rng } from '../theory';
import { DRUMS } from './drums';
import { ramp, type Kit } from './kit';
import { NOTES } from './notes';
import type { Ev } from '../engine/conductor.types';
import type { Impact } from './synth.types';

/** A note or a drum of an effect, on the bus of the effects. */
export const note = (k: Kit, out: AudioNode, v: string, t: number, midi: number, dur: number, vel: number): void => {
  if (Object.hasOwn(NOTES, v))
    NOTES[v]!(k, { out, t, v, f: midiHz(midi), vv: Math.max(0.02, vel), d: Math.max(0.05, dur), midi });
};
const drum = (k: Kit, out: AudioNode, v: string, t: number, vel: number, alt: boolean): void => {
  if (Object.hasOwn(DRUMS, v)) DRUMS[v]!(k, { out, t, v, vv: Math.max(0.02, vel), alt });
};

/** The low boom of a change of piece; a `slam` adds a snare on top. */
const boom = (k: Kit, out: AudioNode, t: number, vel: number, kind: string): void => {
  const o = k.osc('sine', 78, t, t + 1.5);
  ramp(o.frequency, 78, 30, t, t + 0.8);
  o.connect(k.shape(out, t, vel * 0.85, 0.004, 1.1));
  const o2 = k.osc('sine', 156, t, t + 0.6);
  ramp(o2.frequency, 156, 60, t, t + 0.4);
  o2.connect(k.shape(out, t, vel * 0.25, 0.002, 0.4));
  const n = k.noiseSrc(t, t + 1.4);
  const lp = k.filt('lowpass', 1400);
  ramp(lp.frequency, 1400, 160, t, t + 0.9);
  n.connect(lp);
  lp.connect(k.shape(out, t, vel * (kind === 'slam' ? 0.6 : 0.35), 0.002, 0.9));
  if (kind === 'slam') {
    const sn = k.noiseSrc(t, t + 0.3);
    const bp = k.filt('bandpass', 1800, 0.7);
    sn.connect(bp);
    bp.connect(k.shape(out, t, vel * 0.35, 0.001, 0.14));
  }
};

/** The big hits, by name. */
export const IMPACTS: Record<string, Impact> = {
  beep: (k, { out, t, vel, root }) => {
    [root + 12, root + 24].forEach((m, i) => note(k, out, 'beep', t + i * 0.07, m, 0.07, vel * 0.9));
    const o = k.osc('sine', 70, t, t + 0.5);
    ramp(o.frequency, 110, 45, t, t + 0.25);
    o.connect(k.shape(out, t, vel * 0.5, 0.003, 0.35));
  },
  chime: (k, { out, t, vel, root }) => {
    [root + 16, root + 12].forEach((m, i) => note(k, out, 'vibes', t + i * 0.28, m, 0.7, vel * 0.8));
  },
  coin: (k, { out, t, vel, root }) => {
    note(k, out, 'pulse', t, root + 19, 0.06, vel * 0.8);
    note(k, out, 'pulse', t + 0.07, root + 24, 0.3, vel * 0.8);
  },
  wood: (k, { out, t, vel }) => {
    drum(k, out, 'wood', t, vel, true);
    drum(k, out, 'wood', t + 0.09, vel * 0.7, false);
    const o = k.osc('sine', 90, t, t + 0.4);
    o.connect(k.shape(out, t, vel * 0.45, 0.003, 0.25));
  },
  stab: (k, { out, t, vel, root }) => {
    for (const m of [root, root + 7, root + 12]) note(k, out, 'stab', t, m, 0.35, vel * 0.8);
    drum(k, out, 'deep', t, vel, false);
  },
  bell: (k, { out, t, vel, root }) => {
    for (const m of [root + 12, root + 19]) note(k, out, 'bell', t, m, 0.6, vel * 0.7);
  },
  gong: (k, { out, t, vel }) => {
    const f0 = 98;
    [1, 1.47, 2.09, 2.57, 3.23].forEach((m, i) => {
      const o = k.osc('sine', f0 * m, t, t + 3.2);
      o.connect(k.shape(out, t, (vel * 0.22) / (1 + i * 0.5), 0.02, 2.6 - i * 0.3));
    });
    const n = k.noiseSrc(t, t + 0.6);
    const lp = k.filt('lowpass', 700);
    n.connect(lp);
    lp.connect(k.shape(out, t, vel * 0.2, 0.05, 0.5));
  },
  pop: (k, { out, t, vel }) => {
    const n = k.noiseSrc(t, t + 0.3);
    const hp = k.filt('highpass', 900);
    const lp = k.filt('lowpass', 7000);
    n.connect(hp);
    hp.connect(lp);
    lp.connect(k.shape(out, t, vel * 0.4, 0.001, 0.14));
    const o = k.osc('sine', 320, t, t + 0.2);
    ramp(o.frequency, 320, 90, t, t + 0.12);
    o.connect(k.shape(out, t, vel * 0.5, 0.001, 0.14));
  },
  boom: (k, { out, t, vel }) => boom(k, out, t, vel, 'boom'),
  slam: (k, { out, t, vel }) => boom(k, out, t, vel, 'slam'),
};

/** Rises, swells, impacts and sparkles. */
export function effect(k: Kit, out: AudioNode, t: number, e: Extract<Ev, { k: 'fx' }>): void {
  const c = k.ctx;
  const vel = e.vel;
  const dur = Math.max(0.2, e.dur);
  switch (e.name) {
    case 'riser': {
      const n = k.noiseSrc(t, t + dur + 0.05);
      const bp = k.filt('bandpass', 250, 2.2);
      ramp(bp.frequency, 250, 4200, t, t + dur);
      const hp = k.filt('highpass', 140);
      n.connect(bp);
      bp.connect(hp);
      const g = k.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vel * 0.36, t + dur * 0.97);
      g.gain.linearRampToValueAtTime(0, t + dur + 0.03);
      hp.connect(g);
      g.connect(out);
      const o = k.osc('triangle', 110, t, t + dur + 0.05);
      ramp(o.frequency, 110, 330, t, t + dur);
      const og = k.ctx.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(vel * 0.1, t + dur * 0.97);
      og.gain.linearRampToValueAtTime(0, t + dur + 0.03);
      o.connect(og);
      og.connect(out);
      break;
    }
    case 'swell': {
      const n = k.noiseSrc(t, t + dur + 0.6);
      const lp = k.filt('lowpass', 300);
      ramp(lp.frequency, 300, 2300, t, t + dur);
      n.connect(lp);
      const g = k.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vel * 0.3, t + dur);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
      lp.connect(g);
      g.connect(out);
      break;
    }
    case 'impact': {
      const kind = e.kind ?? 'boom';
      const root = e.midi ?? 50;
      if (Object.hasOwn(IMPACTS, kind)) IMPACTS[kind]!(k, { out, t, vel, root });
      else boom(k, out, t, vel, kind);
      break;
    }
    case 'sparkle': {
      const base = e.midi ?? 72;
      const r = rng(Math.floor(t * 1000));
      const steps = [0, 4, 7, 12, 16, 19, 24];
      for (let i = 0; i < 7; i++) {
        const tt = t + i * (0.05 + r() * 0.05);
        const m = Math.min(96, base + (steps[i] as number));
        note(k, out, e.voice ?? 'glass', tt, m, 0.15, vel * 0.35 * (1 - i * 0.08));
      }
      break;
    }
  }
}
