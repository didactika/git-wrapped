import type { Drum } from './synth.types';
import { ramp } from './kit';

const kick: Drum = (k, { out, t, v, vv }) => {
  const p = {
    tight: [165, 48, 0.07, 0.24, 0.9],
    deep: [125, 38, 0.15, 0.55, 0.95],
    soft: [115, 52, 0.1, 0.32, 0.7],
    tom: [150, 78, 0.22, 0.5, 0.85],
    heart: [72, 44, 0.12, 0.34, 0.8],
    kick: [150, 45, 0.1, 0.35, 0.9],
  }[v] as number[];
  const o = k.osc('sine', p[0] as number, t, t + (p[3] as number) + 0.1);
  ramp(o.frequency, p[0] as number, p[1] as number, t, t + (p[2] as number));
  o.connect(k.shape(out, t, vv * (p[4] as number) * 0.9, 0.002, p[3] as number));
  if (v !== 'heart') {
    const h = k.osc('triangle', (p[1] as number) * 2.2, t, t + 0.15);
    h.connect(k.shape(out, t, vv * 0.2, 0.002, 0.08));
  }
  if (v === 'tom') {
    const n = k.noiseSrc(t, t + 0.06);
    const f = k.filt('lowpass', 900);
    n.connect(f);
    f.connect(k.shape(out, t, vv * 0.25, 0.001, 0.04));
  } else {
    const n = k.noiseSrc(t, t + 0.02);
    const f = k.filt('bandpass', 2200, 0.8);
    n.connect(f);
    f.connect(k.shape(out, t, vv * 0.12, 0.0005, 0.008));
  }
};

const hat: Drum = (k, { out, t, v, vv }) => {
  const open = v === 'ohat';
  const n = k.noiseSrc(t, t + 0.3);
  const hp = k.filt('highpass', 6500, 0.6);
  const lp = k.filt('lowpass', 11000);
  n.connect(hp);
  hp.connect(lp);
  lp.connect(k.shape(out, t, vv * (open ? 0.16 : 0.2), 0.001, open ? 0.2 : 0.035));
};

const key: Drum = (k, { out, t, v, vv }) => {
  const big = v === 'key2';
  const n = k.noiseSrc(t, t + 0.05);
  const f = k.filt('bandpass', (big ? 1500 : 2500) + k.r() * 900, 1.8);
  n.connect(f);
  f.connect(k.shape(out, t, vv * (big ? 0.6 : 0.4), 0.0004, big ? 0.022 : 0.009));
  const o = k.osc('sine', big ? 170 : 320, t, t + 0.05);
  o.connect(k.shape(out, t, vv * (big ? 0.28 : 0.1), 0.0005, 0.018));
};

const nsnare: Drum = (k, { out, t, v, vv }) => {
  const hat = v === 'nhat';
  const n = k.noiseSrc(t, t + 0.2);
  const f = k.filt('bandpass', hat ? 7000 : 2300, hat ? 1.2 : 0.8);
  const lp = k.filt('lowpass', 9000);
  n.connect(f);
  f.connect(lp);
  lp.connect(k.shape(out, t, vv * (hat ? 0.2 : 0.42), 0.0004, hat ? 0.028 : 0.085));
};

/** The percussion, by the name a cue gives it. */
export const DRUMS: Record<string, Drum> = {
  kick,
  tight: kick,
  deep: kick,
  soft: kick,
  tom: kick,
  heart: kick,
  snare: (k, { out, t, vv }) => {
    const n = k.noiseSrc(t, t + 0.3);
    const f = k.filt('bandpass', 1900, 0.7);
    n.connect(f);
    f.connect(k.shape(out, t, vv * 0.55, 0.001, 0.16));
    const o = k.osc('triangle', 190, t, t + 0.2);
    ramp(o.frequency, 230, 150, t, t + 0.08);
    o.connect(k.shape(out, t, vv * 0.4, 0.001, 0.09));
  },
  rim: (k, { out, t, vv, alt }) => {
    const o = k.osc('triangle', alt ? 520 : 440, t, t + 0.1);
    o.connect(k.shape(out, t, vv * 0.35, 0.001, 0.035));
    const n = k.noiseSrc(t, t + 0.05);
    const f = k.filt('bandpass', 2600, 1.5);
    n.connect(f);
    f.connect(k.shape(out, t, vv * 0.3, 0.0005, 0.03));
  },
  brush: (k, { out, t, vv }) => {
    const n = k.noiseSrc(t, t + 0.3);
    const f = k.filt('bandpass', 3800, 0.6);
    const lp = k.filt('lowpass', 7000);
    n.connect(f);
    f.connect(lp);
    lp.connect(k.shape(out, t, vv * 0.3, 0.018, 0.12));
  },
  clap: (k, { out, t, vv }) => {
    for (let i = 0; i < 3; i++) {
      const tt = t + i * 0.011;
      const n = k.noiseSrc(tt, tt + 0.3);
      const f = k.filt('bandpass', 1300, 0.9);
      n.connect(f);
      f.connect(k.shape(out, tt, vv * 0.4, 0.0008, i === 2 ? 0.14 : 0.012));
    }
  },
  hat,
  ohat: hat,
  shaker: (k, { out, t, vv }) => {
    const n = k.noiseSrc(t, t + 0.2);
    const f = k.filt('bandpass', 5200, 1);
    n.connect(f);
    f.connect(k.shape(out, t, vv * 0.2, 0.012, 0.06));
  },
  tick: (k, { out, t, vv, alt }) => {
    const o = k.osc('sine', alt ? 1050 : 1500, t, t + 0.08);
    o.connect(k.shape(out, t, vv * 0.22, 0.0008, 0.022));
    const n = k.noiseSrc(t, t + 0.02);
    const f = k.filt('bandpass', 3000, 2);
    n.connect(f);
    f.connect(k.shape(out, t, vv * 0.12, 0.0005, 0.008));
  },
  click: (k, { out, t, vv }) => {
    const n = k.noiseSrc(t, t + 0.03);
    const f = k.filt('bandpass', 3600, 1.2);
    n.connect(f);
    f.connect(k.shape(out, t, vv * 0.3, 0.0004, 0.01));
    const o = k.osc('sine', 2300, t, t + 0.03);
    o.connect(k.shape(out, t, vv * 0.1, 0.0004, 0.01));
  },
  type: (k, { out, t, vv, alt }) => {
    const n = k.noiseSrc(t, t + 0.05);
    const f = k.filt('bandpass', alt ? 2400 : 3200, 2.2);
    n.connect(f);
    f.connect(k.shape(out, t, vv * (alt ? 0.7 : 0.5), 0.0005, 0.014));
    const o = k.osc('sine', alt ? 140 : 190, t, t + 0.06);
    o.connect(k.shape(out, t, vv * 0.3, 0.0005, 0.025));
  },
  clank: (k, { out, t, vv, alt }) => {
    const n = k.noiseSrc(t, t + 0.3);
    const f = k.filt('bandpass', 1100 + k.r() * 1300, 12);
    n.connect(f);
    f.connect(k.shape(out, t, vv * 0.6, 0.0005, 0.2));
    for (const fr of alt ? [330, 540] : [410, 690]) {
      const o = k.osc('square', fr, t, t + 0.25);
      const lp = k.filt('lowpass', 2200);
      o.connect(lp);
      lp.connect(k.shape(out, t, vv * 0.07, 0.0005, 0.12));
    }
  },
  // Keys of a keyboard: a short dry click with a little body (`key2` is the return key).
  key,
  key2: key,
  // A wheel over a joint of the track: two knocks, the second softer.
  rail: (k, { out, t, vv, alt }) => {
    for (const [dt, g] of [
      [0, 1],
      [0.042, 0.6],
    ] as const) {
      const tt = t + dt;
      const n = k.noiseSrc(tt, tt + 0.12);
      const f = k.filt('bandpass', alt ? 900 : 1250, 2.4);
      n.connect(f);
      f.connect(k.shape(out, tt, vv * g * 0.55, 0.0006, 0.03));
      const o = k.osc('triangle', alt ? 105 : 130, tt, tt + 0.1);
      o.connect(k.shape(out, tt, vv * g * 0.25, 0.001, 0.05));
    }
  },
  // Drums of an old console.
  nkick: (k, { out, t, vv }) => {
    const o = k.osc('triangle', 180, t, t + 0.18);
    ramp(o.frequency, 180, 46, t, t + 0.09);
    o.connect(k.shape(out, t, vv * 0.7, 0.001, 0.13));
  },
  nsnare,
  nhat: nsnare,
  // A pencil stroke, a ruler on the table and a wooden block.
  pencil: (k, { out, t, vv, alt }) => {
    const n = k.noiseSrc(t, t + 0.2);
    const f = k.filt('bandpass', alt ? 4300 : 3300, 1.4);
    ramp(f.frequency, alt ? 4300 : 3300, alt ? 2800 : 4200, t, t + 0.09);
    n.connect(f);
    f.connect(k.shape(out, t, vv * 0.28, 0.02, 0.07));
  },
  ruler: (k, { out, t, vv, alt }) => {
    const o = k.osc('sine', alt ? 1750 : 2150, t, t + 0.07);
    o.connect(k.shape(out, t, vv * 0.18, 0.0005, 0.02));
    const o2 = k.osc('triangle', alt ? 640 : 820, t, t + 0.07);
    o2.connect(k.shape(out, t, vv * 0.22, 0.0005, 0.018));
  },
  wood: (k, { out, t, vv, alt }) => {
    const o = k.osc('sine', alt ? 620 : 790, t, t + 0.12);
    o.connect(k.shape(out, t, vv * 0.45, 0.001, 0.055));
    const o2 = k.osc('sine', alt ? 1480 : 1900, t, t + 0.06);
    o2.connect(k.shape(out, t, vv * 0.1, 0.0005, 0.02));
  },
  // Seeds in a pod.
  seed: (k, { out, t, vv }) => {
    const n = k.noiseSrc(t, t + 0.2);
    const f = k.filt('bandpass', 4200 + k.r() * 900, 1.6);
    n.connect(f);
    f.connect(k.shape(out, t, vv * 0.24, 0.025, 0.07));
  },
  // The dull snare and hat of an old record.
  lofi: (k, { out, t, vv }) => {
    const n = k.noiseSrc(t, t + 0.3);
    const f = k.filt('bandpass', 1300, 0.8);
    const lp = k.filt('lowpass', 3800);
    n.connect(f);
    f.connect(lp);
    lp.connect(k.shape(out, t, vv * 0.6, 0.003, 0.14));
    const o = k.osc('triangle', 180, t, t + 0.15);
    ramp(o.frequency, 200, 140, t, t + 0.07);
    o.connect(k.shape(out, t, vv * 0.35, 0.002, 0.08));
  },
  dust: (k, { out, t, vv }) => {
    const n = k.noiseSrc(t, t + 0.1);
    const hp = k.filt('highpass', 5000, 0.5);
    const lp = k.filt('lowpass', 7800);
    n.connect(hp);
    hp.connect(lp);
    lp.connect(k.shape(out, t, vv * 0.2, 0.002, 0.03));
  },
};
