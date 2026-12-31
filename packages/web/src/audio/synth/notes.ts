import type { Note } from './synth.types';
import { ramp } from './kit';

const saw: Note = (k, { out, t, v, f, vv, d }) => {
  const end = t + d + 0.15;
  const lp = k.filt('lowpass', 500, 1.4);
  lp.frequency.setValueAtTime(v === 'reese' ? 1100 : 1500, t);
  lp.frequency.exponentialRampToValueAtTime(v === 'reese' ? 280 : 420, t + Math.max(0.12, d));
  const dets = v === 'reese' ? [-14, 14] : [-5, 5];
  for (const dt of dets) {
    const o = k.osc('sawtooth', f, t, end, dt);
    const g = k.ctx.createGain();
    g.gain.value = 0.4;
    o.connect(g);
    g.connect(lp);
  }
  const s = k.osc('sine', f, t, end);
  const sg = k.ctx.createGain();
  sg.gain.value = 0.3;
  s.connect(sg);
  sg.connect(lp);
  const env = k.ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(vv * 0.32, t + 0.008);
  env.gain.setValueAtTime(vv * 0.32, t + d);
  env.gain.exponentialRampToValueAtTime(0.0001, end);
  lp.connect(env);
  env.connect(out);
};

/** The pitched instruments, by the name a cue gives them. */
export const NOTES: Record<string, Note> = {
  sub: (k, { out, t, f, vv, d }) => {
    const end = t + d + 0.25;
    const o = k.osc('sine', f, t, end);
    const o2 = k.osc('sine', f * 2, t, end);
    const g = k.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vv * 0.34, t + 0.012);
    g.gain.setValueAtTime(vv * 0.34, t + d);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    const g2 = k.ctx.createGain();
    g2.gain.value = 0.6;
    o.connect(g);
    o2.connect(g2);
    g2.connect(g);
    g.connect(out);
  },
  saw,
  reese: saw,
  pluck: (k, { out, t, f, vv, d }) => {
    const o = k.osc('triangle', f, t, t + d + 0.5);
    const hi = Math.min(5000, Math.max(900, f * 7));
    const lo = Math.min(1500, Math.max(260, f * 2.4));
    const lp = k.filt('lowpass', hi);
    ramp(lp.frequency, hi, lo, t, t + Math.max(0.2, d + 0.15));
    const o2 = k.osc('square', f, t, t + d + 0.5);
    const g2 = k.ctx.createGain();
    g2.gain.value = 0.18;
    o.connect(lp);
    o2.connect(g2);
    g2.connect(lp);
    lp.connect(k.shape(out, t, vv * 0.42, 0.005, Math.max(0.2, d + 0.15)));
  },
  marimba: (k, { out, t, f, vv }) => {
    const o = k.osc('sine', f, t, t + 0.6);
    o.connect(k.shape(out, t, vv * 0.5, 0.002, 0.34));
    const h = k.osc('sine', f * 4, t, t + 0.2);
    h.connect(k.shape(out, t, vv * 0.14, 0.001, 0.05));
    const n = k.noiseSrc(t, t + 0.02);
    const nf = k.filt('bandpass', Math.min(5000, f * 3), 1.5);
    n.connect(nf);
    nf.connect(k.shape(out, t, vv * 0.1, 0.0005, 0.01));
  },
  keys: (k, { out, t, f, vv, d }) => {
    const lp = k.filt('lowpass', 4200);
    lp.connect(k.shape(out, t, vv * 0.4, 0.003, Math.max(0.15, Math.min(0.9, d + 0.2))));
    for (const [m, g] of [
      [1, 1],
      [2, 0.3],
      [3, 0.08],
    ] as const) {
      const o = k.osc('sine', f * m, t, t + 1.2);
      const gg = k.ctx.createGain();
      gg.gain.value = g;
      o.connect(gg);
      gg.connect(lp);
    }
    const tine = k.osc('sine', f * 7, t, t + 0.1);
    tine.connect(k.shape(out, t, vv * 0.04, 0.001, 0.04));
  },
  bell: (k, { out, t, f, vv, d }) => {
    const ring = Math.min(2.6, 0.9 + d * 1.2);
    for (const [m, g, hold] of [
      [1, 1, 1],
      [2.76, 0.32, 0.55],
      [5.4, 0.1, 0.3],
    ] as const) {
      const hz = f * m;
      if (hz > 9000) continue;
      const o = k.osc('sine', hz, t, t + ring * hold + 0.1);
      o.connect(k.shape(out, t, vv * 0.3 * g, 0.002, ring * hold));
    }
  },
  glass: (k, { out, t, f, vv, d }) => {
    const ring = Math.min(2.2, 0.5 + d * 1.5);
    for (const [m, g] of [
      [1, 1],
      [2.01, 0.22],
      [3.99, 0.07],
    ] as const) {
      const o = k.osc('sine', f * m, t, t + ring + 0.1);
      o.connect(k.shape(out, t, vv * 0.28 * g, 0.014, ring));
    }
  },
  blip: (k, { out, t, f, vv, d }) => {
    const o = k.osc('square', f, t, t + 0.3);
    const lp = k.filt('lowpass', 2300);
    o.connect(lp);
    lp.connect(k.shape(out, t, vv * 0.2, 0.003, Math.max(0.07, Math.min(0.2, d))));
  },
  brass: (k, { out, t, f, vv, d }) => {
    const end = t + d + 0.2;
    const lp = k.filt('lowpass', 600, 0.8);
    lp.frequency.setValueAtTime(500, t);
    lp.frequency.exponentialRampToValueAtTime(2600, t + 0.1);
    lp.frequency.exponentialRampToValueAtTime(1500, t + Math.max(0.2, d));
    for (const dt of [-7, 7]) {
      const o = k.osc('sawtooth', f, t, end, dt);
      o.connect(lp);
    }
    const env = k.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(vv * 0.16, t + 0.04);
    env.gain.setValueAtTime(vv * 0.16, t + d);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    lp.connect(env);
    env.connect(out);
  },
  choir: (k, { out, t, f, vv, d }) => {
    const end = t + d + 0.3;
    const env = k.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(vv * 0.2, t + 0.12);
    env.gain.setValueAtTime(vv * 0.2, t + d);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    env.connect(out);
    const src = k.ctx.createGain();
    for (const dt of [-8, 8]) k.osc('sawtooth', f, t, end, dt).connect(src);
    for (const [fr, q, g] of [
      [760, 7, 1],
      [1150, 9, 0.6],
    ] as const) {
      const bp = k.filt('bandpass', fr, q);
      const gg = k.ctx.createGain();
      gg.gain.value = g;
      src.connect(bp);
      bp.connect(gg);
      gg.connect(env);
    }
  },
  // A square blip of a console, short and filtered.
  beep: (k, { out, t, f, vv, d }) => {
    const len = Math.max(0.05, Math.min(0.14, d));
    const o = k.osc('square', f, t, t + len + 0.1);
    const lp = k.filt('lowpass', 1900);
    o.connect(lp);
    lp.connect(k.shape(out, t, vv * 0.17, 0.002, len));
  },
  // The narrow pulse of a sound chip.
  pulse: (k, { out, t, f, vv, d }) => {
    const end = t + d + 0.06;
    const o = k.ctx.createOscillator();
    o.setPeriodicWave(k.pulseWave());
    o.frequency.value = f;
    o.start(t);
    o.stop(end);
    const lp = k.filt('lowpass', 3400);
    o.connect(lp);
    const env = k.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(vv * 0.2, t + 0.004);
    env.gain.setValueAtTime(vv * 0.14, t + d * 0.7);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    lp.connect(env);
    env.connect(out);
  },
  tri: (k, { out, t, f, vv, d }) => {
    const end = t + d + 0.08;
    const o = k.osc('triangle', f, t, end);
    const env = k.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(vv * 0.45, t + 0.005);
    env.gain.setValueAtTime(vv * 0.45, t + d);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    o.connect(env);
    env.connect(out);
  },
  // Vibraphone: a clean bar with the slow tremolo of its fans.
  vibes: (k, { out, t, f, vv, d }) => {
    const ring = Math.min(1.8, 0.6 + d * 1.4);
    const trem = k.ctx.createGain();
    trem.gain.value = 0.8;
    const lfo = k.osc('sine', 5.2, t, t + ring + 0.1);
    const lg = k.ctx.createGain();
    lg.gain.value = 0.2;
    lfo.connect(lg);
    lg.connect(trem.gain);
    trem.connect(out);
    for (const [m, g, hold] of [
      [1, 1, 1],
      [4, 0.16, 0.35],
    ] as const) {
      const o = k.osc('sine', f * m, t, t + ring * hold + 0.1);
      o.connect(k.shape(trem, t, vv * 0.4 * g, 0.004, ring * hold));
    }
  },
  // Thumb piano: a tine with the small buzz of its attack.
  kalimba: (k, { out, t, f, vv }) => {
    for (const [m, g, a, len] of [
      [1, 1, 0.003, 0.7],
      [2.03, 0.12, 0.002, 0.25],
      [5.9, 0.1, 0.001, 0.05],
    ] as const) {
      if (f * m > 9000) continue;
      const o = k.osc('sine', f * m, t, t + len + 0.1);
      o.connect(k.shape(out, t, vv * 0.45 * g, a, len));
    }
  },
  pizz: (k, { out, t, f, vv }) => {
    const o = k.osc('triangle', f, t, t + 0.35);
    const s2 = k.osc('sawtooth', f, t, t + 0.35, 4);
    const g2 = k.ctx.createGain();
    g2.gain.value = 0.22;
    const lp = k.filt('lowpass', Math.min(3200, f * 6));
    ramp(lp.frequency, Math.min(3200, f * 6), Math.max(200, f * 1.6), t, t + 0.14);
    o.connect(lp);
    s2.connect(g2);
    g2.connect(lp);
    lp.connect(k.shape(out, t, vv * 0.48, 0.003, 0.22));
  },
  // Double bass, plucked.
  upright: (k, { out, t, f, vv, d }) => {
    const len = Math.max(0.25, Math.min(0.8, d + 0.15));
    const o = k.osc('triangle', f, t, t + len + 0.1);
    ramp(o.frequency, f * 1.03, f, t, t + 0.05);
    const o2 = k.osc('sine', f * 2, t, t + len + 0.1);
    const g2 = k.ctx.createGain();
    g2.gain.value = 0.35;
    const lp = k.filt('lowpass', 900);
    o.connect(lp);
    o2.connect(g2);
    g2.connect(lp);
    lp.connect(k.shape(out, t, vv * 0.52, 0.008, len));
    const n = k.noiseSrc(t, t + 0.02);
    const nf = k.filt('bandpass', 700, 1);
    n.connect(nf);
    nf.connect(k.shape(out, t, vv * 0.14, 0.0005, 0.012));
  },
  // A stab of brass: a short, hard chord note.
  stab: (k, { out, t, f, vv, d }) => {
    const len = Math.max(0.12, Math.min(0.5, d));
    const lp = k.filt('lowpass', 700, 1);
    ramp(lp.frequency, 700, 2800, t, t + 0.03);
    for (const dt of [-9, 9]) k.osc('sawtooth', f, t, t + len + 0.2, dt).connect(lp);
    k.osc('square', f / 2, t, t + len + 0.2).connect(lp);
    lp.connect(k.shape(out, t, vv * 0.15, 0.012, len));
  },
  // Electric piano off a worn record: the pitch wavers.
  rhodes: (k, { out, t, f, vv, d }) => {
    const len = Math.max(0.3, Math.min(1.3, d + 0.35));
    const lp = k.filt('lowpass', 2400);
    const wow = k.osc('sine', 0.8 + k.r() * 0.5, t, t + len + 0.1);
    const depth = k.ctx.createGain();
    depth.gain.value = 9;
    wow.connect(depth);
    for (const [m, g] of [
      [1, 1],
      [2, 0.22],
      [3, 0.06],
    ] as const) {
      const o = k.osc('sine', f * m, t, t + len + 0.1);
      depth.connect(o.detune);
      const gg = k.ctx.createGain();
      gg.gain.value = g;
      o.connect(gg);
      gg.connect(lp);
    }
    lp.connect(k.shape(out, t, vv * 0.4, 0.006, len));
  },
};
