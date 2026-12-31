import { rng } from '../theory';

export const ramp = (p: AudioParam, from: number, to: number, t0: number, t1: number): void => {
  p.setValueAtTime(from, t0);
  p.exponentialRampToValueAtTime(to, t1);
};

/** The building blocks every instrument is made of, on the audio context of the player. */
export class Kit {
  private noise: AudioBuffer;
  readonly r = rng(11);

  constructor(readonly ctx: BaseAudioContext) {
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = nb.getChannelData(0);
    const r = rng(99);
    for (let i = 0; i < nd.length; i++) nd[i] = r() * 2 - 1;
    this.noise = nb;
  }

  osc(type: OscillatorType, hz: number, t0: number, t1: number, detune = 0): OscillatorNode {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.value = hz;
    o.detune.value = detune;
    o.start(t0);
    o.stop(t1);
    return o;
  }
  noiseSrc(t0: number, t1: number): AudioBufferSourceNode {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    s.start(t0, this.r() * 1.5);
    s.stop(t1);
    return s;
  }
  filt(type: BiquadFilterType, f: number, q = 0.7): BiquadFilterNode {
    const b = this.ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  }
  /** A gain that rises over `a` seconds to `peak` and falls exponentially, so it ends after `a + d`. */
  shape(to: AudioNode, t: number, peak: number, a: number, d: number): GainNode {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    g.connect(to);
    return g;
  }

  private pulseShape: PeriodicWave | null = null;
  /** A pulse with a quarter of duty, built from its harmonics. */
  pulseWave(): PeriodicWave {
    if (!this.pulseShape) {
      const n = 24;
      const re = new Float32Array(n);
      const im = new Float32Array(n);
      for (let k = 1; k < n; k++) {
        re[k] = Math.sin((k * Math.PI) / 2) / (k * Math.PI);
        im[k] = (1 - Math.cos((k * Math.PI) / 2)) / (k * Math.PI);
      }
      this.pulseShape = this.ctx.createPeriodicWave(re, im);
    }
    return this.pulseShape;
  }

  private dustBuf: AudioBuffer | null = null;
  /** Three seconds of the specks of a record: sparse clicks of uneven size. */
  crackle(): AudioBuffer {
    if (!this.dustBuf) {
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 3, sr);
      const d = buf.getChannelData(0);
      const r = rng(41);
      for (let k = 0; k < 66; k++) {
        const at = Math.floor(r() * (d.length - 200));
        const size = 0.15 + r() ** 3 * 0.85;
        for (let i = 0; i < 60; i++) d[at + i] = (r() * 2 - 1) * size * Math.exp(-i / 9);
      }
      this.dustBuf = buf;
    }
    return this.dustBuf;
  }
}
