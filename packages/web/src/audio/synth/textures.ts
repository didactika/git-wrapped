import type { Kit } from './kit';
import type { Bus, Texture } from './synth.types';

/** The beds of noise under a piece. */
export const TEXTURES: Record<string, Texture> = {
  wind: (k, { n, env, t, end }) => {
    const bp = k.filt('bandpass', 520, 1.1);
    const lfo = k.osc('sine', 0.17 + k.r() * 0.1, t, end);
    const lg = k.ctx.createGain();
    lg.gain.value = 260;
    lfo.connect(lg);
    lg.connect(bp.frequency);
    const lp = k.filt('lowpass', 2000);
    n.connect(bp);
    bp.connect(lp);
    const g = k.ctx.createGain();
    g.gain.value = 0.22;
    lp.connect(g);
    g.connect(env);
  },
  tape: (k, { n, env }) => {
    const lp = k.filt('lowpass', 3200);
    const hp = k.filt('highpass', 200);
    n.connect(lp);
    lp.connect(hp);
    const g = k.ctx.createGain();
    g.gain.value = 0.1;
    hp.connect(g);
    g.connect(env);
  },
  hum: (k, { n, env, t, end }) => {
    // Data running: the hum of a machine room and a thin stream of steps in the noise.
    for (const [hz, g] of [
      [100, 0.07],
      [151, 0.035],
    ] as const) {
      const o = k.osc('sine', hz, t, end);
      const gg = k.ctx.createGain();
      gg.gain.value = g;
      o.connect(gg);
      gg.connect(env);
    }
    const bp = k.filt('bandpass', 1500, 9);
    const lfo = k.osc('square', 7 + k.r() * 5, t, end);
    const lg = k.ctx.createGain();
    lg.gain.value = 500;
    lfo.connect(lg);
    lg.connect(bp.frequency);
    n.connect(bp);
    const g = k.ctx.createGain();
    g.gain.value = 0.06;
    bp.connect(g);
    g.connect(env);
  },
  breeze: (k, { n, env, t, end }) => {
    const bp = k.filt('bandpass', 1500, 0.7);
    const lfo = k.osc('sine', 0.11 + k.r() * 0.1, t, end);
    const lg = k.ctx.createGain();
    lg.gain.value = 600;
    lfo.connect(lg);
    lg.connect(bp.frequency);
    n.connect(bp);
    const lp = k.filt('lowpass', 3500);
    bp.connect(lp);
    const g = k.ctx.createGain();
    g.gain.value = 0.09;
    lp.connect(g);
    g.connect(env);
  },
  rumble: (k, { n, env, t, end }) => {
    const lp = k.filt('lowpass', 190, 0.8);
    n.connect(lp);
    const g = k.ctx.createGain();
    g.gain.value = 0.5;
    const lfo = k.osc('sine', 3.1, t, end);
    const lg = k.ctx.createGain();
    lg.gain.value = 0.16;
    lfo.connect(lg);
    lg.connect(g.gain);
    lp.connect(g);
    g.connect(env);
  },
  crackle: (k, { n, env, t, end }) => {
    const src = k.ctx.createBufferSource();
    src.buffer = k.crackle();
    src.loop = true;
    src.start(t, k.r() * 2);
    src.stop(end);
    const lp = k.filt('lowpass', 6000);
    src.connect(lp);
    const g = k.ctx.createGain();
    g.gain.value = 0.22;
    lp.connect(g);
    g.connect(env);
    const hiss = k.filt('bandpass', 2600, 0.5);
    n.connect(hiss);
    const hg = k.ctx.createGain();
    hg.gain.value = 0.03;
    hiss.connect(hg);
    hg.connect(env);
  },
  whirr: (k, { n, env, t, end }) => {
    // A machine: a low band of noise chopped at a fast, steady rate.
    const bp = k.filt('bandpass', 230, 5);
    n.connect(bp);
    const g = k.ctx.createGain();
    g.gain.value = 0.2;
    const lfo = k.osc('square', 9 + k.r() * 2, t, end);
    const lg = k.ctx.createGain();
    lg.gain.value = 0.1;
    lfo.connect(lg);
    lg.connect(g.gain);
    bp.connect(g);
    g.connect(env);
  },
};

/** A texture that rises and fades over its length; one with no name of its own is the machine. */
export function texture(k: Kit, b: Bus, t: number, kind: string, dur: number, vel: number): void {
  const c = k.ctx;
  const end = t + dur;
  const env = k.ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(vel, t + dur / 2);
  env.gain.linearRampToValueAtTime(0.0001, end);
  env.connect(b.in);
  const n = k.noiseSrc(t, end);
  const make = Object.hasOwn(TEXTURES, kind) ? TEXTURES[kind]! : TEXTURES.whirr!;
  make(k, { n, env, t, end });
}
