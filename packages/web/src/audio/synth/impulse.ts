import { rng } from '../theory';

/** Impulse response of a room: decorrelated noise that fades out and darkens, so the tail is smooth and never shrill. */
export function impulse(ctx: BaseAudioContext, seconds: number, rt60: number, pre: number, seed: number): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(2, len, sr);
  const r = rng(seed);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let y = 0;
    const p = Math.floor(pre * sr);
    for (let i = p; i < len; i++) {
      const t = (i - p) / sr;
      const a = 0.55 * Math.exp(-t / (rt60 * 0.35)) + 0.07; // the tail loses its highs
      y += a * (r() * 2 - 1 - y);
      d[i] = y * Math.exp((-6.91 * t) / rt60) * Math.min(1, (i - p) / (0.004 * sr));
    }
  }
  return buf;
}
