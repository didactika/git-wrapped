import type { Cue } from './cues';
import type { Ev } from './score';
import { dbToGain, midiHz, rng } from './theory';

/** The loudest the soft clipper lets through (-3.4 dBFS); the master level below it keeps the music well under that. */
export const CEILING = 0.68;
/** Steady level of the master gain: moderate, so it sits under the voice of the person and the page. */
export const MASTER_LEVEL = 0.62;
/** Gain into the compressor: the instruments are written loud, and this brings the whole mix to a moderate level. */
export const PRE_GAIN = 0.34;

interface Bus { in: GainNode; tone: BiquadFilterNode; out: GainNode; cue: Cue; base: number; retire?: number }

const ramp = (p: AudioParam, from: number, to: number, t0: number, t1: number): void => { p.setValueAtTime(from, t0); p.exponentialRampToValueAtTime(to, t1); };

/** Impulse response of a room: decorrelated noise that fades out and darkens, so the tail is smooth and never shrill. */
export function impulse(ctx: BaseAudioContext, seconds: number, rt60: number, pre: number, seed: number): AudioBuffer {
  const sr = ctx.sampleRate; const len = Math.floor(sr * seconds); const buf = ctx.createBuffer(2, len, sr); const r = rng(seed);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch); let y = 0; const p = Math.floor(pre * sr);
    for (let i = p; i < len; i++) {
      const t = (i - p) / sr; const a = 0.55 * Math.exp(-t / (rt60 * 0.35)) + 0.07; // the tail loses its highs
      y += a * ((r() * 2 - 1) - y);
      d[i] = y * Math.exp((-6.91 * t) / rt60) * Math.min(1, (i - p) / (0.004 * sr));
    }
  }
  return buf;
}

/** The sound engine: the mix, the effects and the instruments. It builds on any audio context, so the same code plays live and renders offline for the tests. */
export class Rig {
  readonly master: GainNode; readonly duck: GainNode;
  private mix: GainNode; private room: ConvolverNode; private hall: ConvolverNode; private dIn: GainNode; private dL: DelayNode; private dR: DelayNode; private dFb: GainNode[];
  private noise: AudioBuffer; private fx: Bus; private buses = new Map<number, Bus>(); private r = rng(11);

  constructor(readonly ctx: BaseAudioContext) {
    const c = ctx;
    this.mix = c.createGain();
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 34; hp.Q.value = 0.71; const hp2 = c.createBiquadFilter(); hp2.type = 'highpass'; hp2.frequency.value = 34; hp2.Q.value = 0.71;
    const pre = c.createGain(); pre.gain.value = PRE_GAIN; const low = c.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 110; low.gain.value = -4;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -19; comp.knee.value = 14; comp.ratio.value = 3; comp.attack.value = 0.012; comp.release.value = 0.26;
    const shelf = c.createBiquadFilter(); shelf.type = 'highshelf'; shelf.frequency.value = 6500; shelf.gain.value = -4;
    const top = c.createBiquadFilter(); top.type = 'lowpass'; top.frequency.value = 12000; top.Q.value = 0.5;
    const clip = c.createWaveShaper(); const curve = new Float32Array(2049); for (let i = 0; i < curve.length; i++) { const x = (i / 1024) - 1; curve[i] = (CEILING * Math.tanh(1.6 * x)) / Math.tanh(1.6); } clip.curve = curve; clip.oversample = '2x';
    this.master = c.createGain(); this.master.gain.value = 0; this.duck = c.createGain();
    this.mix.connect(pre); pre.connect(hp); hp.connect(hp2); hp2.connect(low); low.connect(comp); comp.connect(shelf); shelf.connect(top); top.connect(clip); const dc = c.createBiquadFilter(); dc.type = 'highpass'; dc.frequency.value = 18; dc.Q.value = 0.5; clip.connect(dc); dc.connect(this.master); this.master.connect(this.duck); this.duck.connect(c.destination);

    this.room = c.createConvolver(); this.room.buffer = impulse(c, 1.1, 0.75, 0.012, 3); this.hall = c.createConvolver(); this.hall.buffer = impulse(c, 3.6, 3.1, 0.026, 5);
    const rg = c.createGain(); rg.gain.value = 0.8; this.room.connect(rg); rg.connect(this.mix); const hg = c.createGain(); hg.gain.value = 0.7; this.hall.connect(hg); hg.connect(this.mix);
    // Ping-pong echo, tempo-synced, darker at every repeat.
    this.dIn = c.createGain(); this.dL = c.createDelay(3); this.dR = c.createDelay(3); const f1 = c.createGain(); const f2 = c.createGain(); this.dFb = [f1, f2];
    const lpL = c.createBiquadFilter(); lpL.type = 'lowpass'; lpL.frequency.value = 2600; const lpR = c.createBiquadFilter(); lpR.type = 'lowpass'; lpR.frequency.value = 2600;
    const merge = c.createChannelMerger(2); const og = c.createGain(); og.gain.value = 0.8;
    this.dL.delayTime.value = this.dR.delayTime.value = 0.375; f1.gain.value = f2.gain.value = 0.3;
    this.dIn.connect(this.dL); this.dL.connect(lpL); lpL.connect(f1); f1.connect(this.dR); this.dR.connect(lpR); lpR.connect(f2); f2.connect(this.dL);
    lpL.connect(merge, 0, 0); lpR.connect(merge, 0, 1); merge.connect(og); og.connect(this.mix);

    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const nd = nb.getChannelData(0); const r = rng(99); for (let i = 0; i < nd.length; i++) nd[i] = r() * 2 - 1; this.noise = nb;
    this.fx = this.makeBus({ id: 'fx', space: { room: 0.3, hall: 0.5, delay: 0, beats: 1, fb: 0 }, tone: 14000, trim: 0 } as unknown as Cue, 0, false);
  }

  /** Master level now or at a time, with a gentle ramp. */
  fade(level: number, t: number, secs: number): void { const g = this.master.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(level, t + Math.max(0.01, secs)); }
  /** Lowers or raises the music under the voice of the page without stopping it. */
  setDuck(level: number, t: number, tc = 0.35): void { this.duck.gain.cancelScheduledValues(t); this.duck.gain.setTargetAtTime(level, t, tc); }
  /** Frees the buses of pieces that are over. */
  housekeeping(now: number): void { for (const [id, b] of this.buses) if (b.retire !== undefined && b.retire < now) { b.out.disconnect(); b.in.disconnect(); b.tone.disconnect(); this.buses.delete(id); } }
  get busCount(): number { return this.buses.size; }

  private makeBus(cue: Cue, t: number, fadeIn = true): Bus {
    const c = this.ctx; const inn = c.createGain(); const tone = c.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = Math.min(16000, cue.tone); tone.Q.value = 0.6; const out = c.createGain();
    const base = dbToGain(cue.trim); inn.gain.value = base;
    let last: AudioNode = tone; inn.connect(tone);
    if ((cue.drive ?? 0) > 0) {
      const k = 1 + (cue.drive as number) * 4; const ws = c.createWaveShaper(); const curve = new Float32Array(1025); for (let i = 0; i < curve.length; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(k * x) / Math.tanh(k); } ws.curve = curve; ws.oversample = '2x'; tone.connect(ws); last = ws;
    }
    last.connect(out); out.connect(this.mix);
    const send = (to: AudioNode, amount: number) => { if (amount <= 0) return; const g = c.createGain(); g.gain.value = amount; out.connect(g); g.connect(to); };
    send(this.room, cue.space.room * 0.7); send(this.hall, cue.space.hall * 0.7); send(this.dIn, cue.space.delay * 0.6);
    if (fadeIn) { out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(1, t + 0.03); }
    return { in: inn, tone, out, cue, base };
  }

  /** Plays what the conductor planned. */
  play(e: Ev): void {
    const c = this.ctx; const t = Math.max(e.t, c.currentTime);
    switch (e.k) {
      case 'cue': {
        const b = this.makeBus(e.cue, t); this.buses.set(e.id, b);
        const secs = 60 / e.bpm * e.cue.space.beats; this.dL.delayTime.setTargetAtTime(secs, t, 0.12); this.dR.delayTime.setTargetAtTime(secs, t, 0.12);
        for (const f of this.dFb) f.gain.setTargetAtTime(e.cue.space.fb, t, 0.2);
        break;
      }
      case 'bus': {
        const b = this.buses.get(e.id); if (!b) return;
        if (e.op === 'sweep') { b.tone.frequency.cancelScheduledValues(t); ramp(b.tone.frequency, Math.min(16000, b.cue.tone), 650, t, t + Math.max(0.05, e.dur)); }
        else { b.out.gain.cancelScheduledValues(t); b.out.gain.setValueAtTime(b.out.gain.value, t); b.out.gain.setTargetAtTime(0, t, Math.max(0.05, e.dur / 4)); b.retire = t + e.dur + 4; }
        break;
      }
      case 'drum': { const b = this.buses.get(e.id); if (b) this.drum(b, t, e.v, e.vel, !!e.alt); break; }
      case 'note': { const b = this.buses.get(e.id); if (b) this.note(b, t, e.v, e.midi, e.dur, e.vel); break; }
      case 'pad': { const b = this.buses.get(e.id); if (b) this.pad(b, t, e.v, e.midis, e.dur, e.vel); break; }
      case 'tex': { const b = this.buses.get(e.id); if (b) this.tex(b, t, e.kind, e.dur, e.vel); break; }
      case 'fx': this.effect(t, e); break;
    }
  }

  // ───── building blocks ─────
  private osc(type: OscillatorType, hz: number, t0: number, t1: number, detune = 0): OscillatorNode { const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = hz; o.detune.value = detune; o.start(t0); o.stop(t1); return o; }
  private noiseSrc(t0: number, t1: number): AudioBufferSourceNode { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; s.start(t0, this.r() * 1.5); s.stop(t1); return s; }
  private filt(type: BiquadFilterType, f: number, q = 0.7): BiquadFilterNode { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  /** A gain that rises over `a` seconds to `peak` and falls exponentially, so it ends after `a + d`. */
  private shape(to: AudioNode, t: number, peak: number, a: number, d: number): GainNode {
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(to); return g;
  }

  private drum(b: Bus, t: number, v: string, vel: number, alt: boolean): void {
    const out = b.in; const vv = Math.max(0.02, vel);
    switch (v) {
      case 'kick': case 'tight': case 'deep': case 'soft': case 'tom': case 'heart': {
        const p = { tight: [165, 48, 0.07, 0.24, 0.9], deep: [125, 38, 0.15, 0.55, 0.95], soft: [115, 52, 0.1, 0.32, 0.7], tom: [150, 78, 0.22, 0.5, 0.85], heart: [72, 44, 0.12, 0.34, 0.8], kick: [150, 45, 0.1, 0.35, 0.9] }[v] as number[];
        const o = this.osc('sine', p[0] as number, t, t + (p[3] as number) + 0.1); ramp(o.frequency, p[0] as number, p[1] as number, t, t + (p[2] as number));
        o.connect(this.shape(out, t, vv * (p[4] as number) * 0.9, 0.002, p[3] as number));
        if (v !== 'heart') { const h = this.osc('triangle', (p[1] as number) * 2.2, t, t + 0.15); h.connect(this.shape(out, t, vv * 0.2, 0.002, 0.08)); }
        if (v === 'tom') { const n = this.noiseSrc(t, t + 0.06); const f = this.filt('lowpass', 900); n.connect(f); f.connect(this.shape(out, t, vv * 0.25, 0.001, 0.04)); }
        else { const n = this.noiseSrc(t, t + 0.02); const f = this.filt('bandpass', 2200, 0.8); n.connect(f); f.connect(this.shape(out, t, vv * 0.12, 0.0005, 0.008)); }
        break;
      }
      case 'snare': { const n = this.noiseSrc(t, t + 0.3); const f = this.filt('bandpass', 1900, 0.7); n.connect(f); f.connect(this.shape(out, t, vv * 0.55, 0.001, 0.16)); const o = this.osc('triangle', 190, t, t + 0.2); ramp(o.frequency, 230, 150, t, t + 0.08); o.connect(this.shape(out, t, vv * 0.4, 0.001, 0.09)); break; }
      case 'rim': { const o = this.osc('triangle', alt ? 520 : 440, t, t + 0.1); o.connect(this.shape(out, t, vv * 0.35, 0.001, 0.035)); const n = this.noiseSrc(t, t + 0.05); const f = this.filt('bandpass', 2600, 1.5); n.connect(f); f.connect(this.shape(out, t, vv * 0.3, 0.0005, 0.03)); break; }
      case 'brush': { const n = this.noiseSrc(t, t + 0.3); const f = this.filt('bandpass', 3800, 0.6); const lp = this.filt('lowpass', 7000); n.connect(f); f.connect(lp); lp.connect(this.shape(out, t, vv * 0.3, 0.018, 0.12)); break; }
      case 'clap': for (let i = 0; i < 3; i++) { const tt = t + i * 0.011; const n = this.noiseSrc(tt, tt + 0.3); const f = this.filt('bandpass', 1300, 0.9); n.connect(f); f.connect(this.shape(out, tt, vv * 0.4, 0.0008, i === 2 ? 0.14 : 0.012)); } break;
      case 'hat': case 'ohat': { const open = v === 'ohat'; const n = this.noiseSrc(t, t + 0.3); const hp = this.filt('highpass', 6500, 0.6); const lp = this.filt('lowpass', 11000); n.connect(hp); hp.connect(lp); lp.connect(this.shape(out, t, vv * (open ? 0.16 : 0.2), 0.001, open ? 0.2 : 0.035)); break; }
      case 'shaker': { const n = this.noiseSrc(t, t + 0.2); const f = this.filt('bandpass', 5200, 1); n.connect(f); f.connect(this.shape(out, t, vv * 0.2, 0.012, 0.06)); break; }
      case 'tick': { const o = this.osc('sine', alt ? 1050 : 1500, t, t + 0.08); o.connect(this.shape(out, t, vv * 0.22, 0.0008, 0.022)); const n = this.noiseSrc(t, t + 0.02); const f = this.filt('bandpass', 3000, 2); n.connect(f); f.connect(this.shape(out, t, vv * 0.12, 0.0005, 0.008)); break; }
      case 'click': { const n = this.noiseSrc(t, t + 0.03); const f = this.filt('bandpass', 3600, 1.2); n.connect(f); f.connect(this.shape(out, t, vv * 0.3, 0.0004, 0.01)); const o = this.osc('sine', 2300, t, t + 0.03); o.connect(this.shape(out, t, vv * 0.1, 0.0004, 0.01)); break; }
      case 'type': { const n = this.noiseSrc(t, t + 0.05); const f = this.filt('bandpass', alt ? 2400 : 3200, 2.2); n.connect(f); f.connect(this.shape(out, t, vv * (alt ? 0.7 : 0.5), 0.0005, 0.014)); const o = this.osc('sine', alt ? 140 : 190, t, t + 0.06); o.connect(this.shape(out, t, vv * 0.3, 0.0005, 0.025)); break; }
      case 'clank': { const n = this.noiseSrc(t, t + 0.3); const f = this.filt('bandpass', 1100 + this.r() * 1300, 12); n.connect(f); f.connect(this.shape(out, t, vv * 0.6, 0.0005, 0.2));
        for (const fr of alt ? [330, 540] : [410, 690]) { const o = this.osc('square', fr, t, t + 0.25); const lp = this.filt('lowpass', 2200); o.connect(lp); lp.connect(this.shape(out, t, vv * 0.07, 0.0005, 0.12)); } break; }
      default: break;
    }
  }

  private note(b: Bus, t: number, v: string, midi: number, dur: number, vel: number): void {
    const out = b.in; const f = midiHz(midi); const vv = Math.max(0.02, vel); const d = Math.max(0.05, dur);
    switch (v) {
      case 'sub': { const end = t + d + 0.25; const o = this.osc('sine', f, t, end); const o2 = this.osc('sine', f * 2, t, end); const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vv * 0.34, t + 0.012); g.gain.setValueAtTime(vv * 0.34, t + d); g.gain.exponentialRampToValueAtTime(0.0001, end); const g2 = this.ctx.createGain(); g2.gain.value = 0.6; o.connect(g); o2.connect(g2); g2.connect(g); g.connect(out); break; }
      case 'saw': case 'reese': {
        const end = t + d + 0.15; const lp = this.filt('lowpass', 500, 1.4); lp.frequency.setValueAtTime(v === 'reese' ? 1100 : 1500, t); lp.frequency.exponentialRampToValueAtTime(v === 'reese' ? 280 : 420, t + Math.max(0.12, d));
        const dets = v === 'reese' ? [-14, 14] : [-5, 5]; for (const dt of dets) { const o = this.osc('sawtooth', f, t, end, dt); const g = this.ctx.createGain(); g.gain.value = 0.4; o.connect(g); g.connect(lp); }
        const s = this.osc('sine', f, t, end); const sg = this.ctx.createGain(); sg.gain.value = 0.3; s.connect(sg); sg.connect(lp);
        const env = this.ctx.createGain(); env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(vv * 0.32, t + 0.008); env.gain.setValueAtTime(vv * 0.32, t + d); env.gain.exponentialRampToValueAtTime(0.0001, end); lp.connect(env); env.connect(out); break;
      }
      case 'pluck': {
        const o = this.osc('triangle', f, t, t + d + 0.5); const hi = Math.min(5000, Math.max(900, f * 7)); const lo = Math.min(1500, Math.max(260, f * 2.4)); const lp = this.filt('lowpass', hi); ramp(lp.frequency, hi, lo, t, t + Math.max(0.2, d + 0.15));
        const o2 = this.osc('square', f, t, t + d + 0.5); const g2 = this.ctx.createGain(); g2.gain.value = 0.18; o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(this.shape(out, t, vv * 0.42, 0.005, Math.max(0.2, d + 0.15))); break;
      }
      case 'marimba': {
        const o = this.osc('sine', f, t, t + 0.6); o.connect(this.shape(out, t, vv * 0.5, 0.002, 0.34)); const h = this.osc('sine', f * 4, t, t + 0.2); h.connect(this.shape(out, t, vv * 0.14, 0.001, 0.05));
        const n = this.noiseSrc(t, t + 0.02); const nf = this.filt('bandpass', Math.min(5000, f * 3), 1.5); n.connect(nf); nf.connect(this.shape(out, t, vv * 0.1, 0.0005, 0.01)); break;
      }
      case 'keys': {
        const lp = this.filt('lowpass', 4200); lp.connect(this.shape(out, t, vv * 0.4, 0.003, Math.max(0.15, Math.min(0.9, d + 0.2))));
        for (const [m, g] of [[1, 1], [2, 0.3], [3, 0.08]] as const) { const o = this.osc('sine', f * m, t, t + 1.2); const gg = this.ctx.createGain(); gg.gain.value = g; o.connect(gg); gg.connect(lp); }
        const tine = this.osc('sine', f * 7, t, t + 0.1); tine.connect(this.shape(out, t, vv * 0.04, 0.001, 0.04)); break;
      }
      case 'bell': {
        const ring = Math.min(2.6, 0.9 + d * 1.2);
        for (const [m, g, k] of [[1, 1, 1], [2.76, 0.32, 0.55], [5.4, 0.1, 0.3]] as const) { const hz = f * m; if (hz > 9000) continue; const o = this.osc('sine', hz, t, t + ring * k + 0.1); o.connect(this.shape(out, t, vv * 0.3 * g, 0.002, ring * k)); }
        break;
      }
      case 'glass': {
        const ring = Math.min(2.2, 0.5 + d * 1.5);
        for (const [m, g] of [[1, 1], [2.01, 0.22], [3.99, 0.07]] as const) { const o = this.osc('sine', f * m, t, t + ring + 0.1); o.connect(this.shape(out, t, vv * 0.28 * g, 0.014, ring)); }
        break;
      }
      case 'blip': { const o = this.osc('square', f, t, t + 0.3); const lp = this.filt('lowpass', 2300); o.connect(lp); lp.connect(this.shape(out, t, vv * 0.2, 0.003, Math.max(0.07, Math.min(0.2, d)))); break; }
      case 'brass': {
        const end = t + d + 0.2; const lp = this.filt('lowpass', 600, 0.8); lp.frequency.setValueAtTime(500, t); lp.frequency.exponentialRampToValueAtTime(2600, t + 0.1); lp.frequency.exponentialRampToValueAtTime(1500, t + Math.max(0.2, d));
        for (const dt of [-7, 7]) { const o = this.osc('sawtooth', f, t, end, dt); o.connect(lp); }
        const env = this.ctx.createGain(); env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(vv * 0.16, t + 0.04); env.gain.setValueAtTime(vv * 0.16, t + d); env.gain.exponentialRampToValueAtTime(0.0001, end); lp.connect(env); env.connect(out); break;
      }
      case 'choir': {
        const end = t + d + 0.3; const env = this.ctx.createGain(); env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(vv * 0.2, t + 0.12); env.gain.setValueAtTime(vv * 0.2, t + d); env.gain.exponentialRampToValueAtTime(0.0001, end); env.connect(out);
        const src = this.ctx.createGain(); for (const dt of [-8, 8]) this.osc('sawtooth', f, t, end, dt).connect(src);
        for (const [fr, q, g] of [[760, 7, 1], [1150, 9, 0.6]] as const) { const bp = this.filt('bandpass', fr, q); const gg = this.ctx.createGain(); gg.gain.value = g; src.connect(bp); bp.connect(gg); gg.connect(env); } break;
      }
      default: break;
    }
  }

  private pad(b: Bus, t: number, v: string, midis: number[], dur: number, vel: number): void {
    const c = this.ctx; const end = t + dur + 0.6; const vv = Math.max(0.02, vel); const a = Math.min(1.2, dur * 0.35);
    const env = c.createGain(); env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(vv, t + a); env.gain.setValueAtTime(vv, Math.max(t + a, t + dur - 0.3)); env.gain.linearRampToValueAtTime(0.0001, end); env.connect(b.in);
    const cut = { warm: 1100, strings: 2300, glass: 3600, deep: 520, air: 2600, choir: 3000 }[v] ?? 1200;
    const lp = this.filt('lowpass', cut * 0.6, 0.5); lp.frequency.setValueAtTime(cut * 0.6, t); lp.frequency.linearRampToValueAtTime(cut, t + a); lp.connect(env);
    const per = { warm: 0.07, strings: 0.05, glass: 0.13, deep: 0.16, air: 0.05, choir: 0.05 }[v] ?? 0.08;
    midis.forEach((m, i) => {
      const f = midiHz(m);
      if (v === 'glass') { const o = this.osc('sine', f, t, end); const o2 = this.osc('triangle', f * 2, t, end, 4); const g = c.createGain(); g.gain.value = 0.3; o.connect(lp); o2.connect(g); g.connect(lp); }
      else if (v === 'deep') { this.osc('triangle', f, t, end, i % 2 ? 5 : -5).connect(lp); }
      else { const dets = v === 'strings' ? [-9, 0, 9] : [-7, 7]; for (const dt of dets) { const o = this.osc('sawtooth', f, t, end, dt); const g = c.createGain(); g.gain.value = per; o.connect(g); g.connect(v === 'choir' || v === 'air' ? this.formant(lp) : lp); } }
    });
    if (v === 'air') { const n = this.noiseSrc(t, end); const bp = this.filt('bandpass', midiHz((midis[0] as number) + 12), 4); n.connect(bp); const g = c.createGain(); g.gain.value = 0.35; bp.connect(g); g.connect(lp); }
  }
  /** A pair of vowel formants ("ah") in front of a filter, so a saw sounds like a voice. */
  private formant(to: AudioNode): AudioNode {
    const c = this.ctx; const inn = c.createGain();
    for (const [fr, q, g] of [[720, 6, 1], [1100, 8, 0.7]] as const) { const bp = this.filt('bandpass', fr, q); const gg = c.createGain(); gg.gain.value = g * 2.2; inn.connect(bp); bp.connect(gg); gg.connect(to); }
    return inn;
  }

  private tex(b: Bus, t: number, kind: string, dur: number, vel: number): void {
    const c = this.ctx; const end = t + dur;
    const env = c.createGain(); env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(vel, t + dur / 2); env.gain.linearRampToValueAtTime(0.0001, end); env.connect(b.in);
    const n = this.noiseSrc(t, end);
    if (kind === 'wind') {
      const bp = this.filt('bandpass', 520, 1.1); const lfo = this.osc('sine', 0.17 + this.r() * 0.1, t, end); const lg = c.createGain(); lg.gain.value = 260; lfo.connect(lg); lg.connect(bp.frequency);
      const lp = this.filt('lowpass', 2000); n.connect(bp); bp.connect(lp); const g = c.createGain(); g.gain.value = 0.22; lp.connect(g); g.connect(env);
    } else if (kind === 'tape') {
      const lp = this.filt('lowpass', 3200); const hp = this.filt('highpass', 200); n.connect(lp); lp.connect(hp); const g = c.createGain(); g.gain.value = 0.1; hp.connect(g); g.connect(env);
    } else {
      // A machine: a low band of noise chopped at a fast, steady rate.
      const bp = this.filt('bandpass', 230, 5); n.connect(bp); const g = c.createGain(); g.gain.value = 0.2; const lfo = this.osc('square', 9 + this.r() * 2, t, end); const lg = c.createGain(); lg.gain.value = 0.1; lfo.connect(lg); lg.connect(g.gain); bp.connect(g); g.connect(env);
    }
  }

  private effect(t: number, e: Extract<Ev, { k: 'fx' }>): void {
    const c = this.ctx; const out = this.fx.in; const vel = e.vel; const dur = Math.max(0.2, e.dur);
    switch (e.name) {
      case 'riser': {
        const n = this.noiseSrc(t, t + dur + 0.05); const bp = this.filt('bandpass', 250, 2.2); ramp(bp.frequency, 250, 4200, t, t + dur); const hp = this.filt('highpass', 140); n.connect(bp); bp.connect(hp);
        const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel * 0.36, t + dur * 0.97); g.gain.linearRampToValueAtTime(0, t + dur + 0.03); hp.connect(g); g.connect(out);
        const o = this.osc('triangle', 110, t, t + dur + 0.05); ramp(o.frequency, 110, 330, t, t + dur); const og = c.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(vel * 0.1, t + dur * 0.97); og.gain.linearRampToValueAtTime(0, t + dur + 0.03); o.connect(og); og.connect(out); break;
      }
      case 'swell': {
        const n = this.noiseSrc(t, t + dur + 0.6); const lp = this.filt('lowpass', 300); ramp(lp.frequency, 300, 2300, t, t + dur); n.connect(lp);
        const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * 0.3, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6); lp.connect(g); g.connect(out); break;
      }
      case 'impact': {
        const kind = e.kind ?? 'boom'; const root = e.midi ?? 50;
        if (kind === 'bell') { for (const m of [root + 12, root + 19]) this.note(this.fx, t, 'bell', m, 0.6, vel * 0.7); break; }
        if (kind === 'gong') { const f0 = 98; [1, 1.47, 2.09, 2.57, 3.23].forEach((m, i) => { const o = this.osc('sine', f0 * m, t, t + 3.2); o.connect(this.shape(out, t, vel * 0.22 / (1 + i * 0.5), 0.02, 2.6 - i * 0.3)); }); const n = this.noiseSrc(t, t + 0.6); const lp = this.filt('lowpass', 700); n.connect(lp); lp.connect(this.shape(out, t, vel * 0.2, 0.05, 0.5)); break; }
        if (kind === 'pop') { const n = this.noiseSrc(t, t + 0.3); const hp = this.filt('highpass', 900); const lp = this.filt('lowpass', 7000); n.connect(hp); hp.connect(lp); lp.connect(this.shape(out, t, vel * 0.4, 0.001, 0.14)); const o = this.osc('sine', 320, t, t + 0.2); ramp(o.frequency, 320, 90, t, t + 0.12); o.connect(this.shape(out, t, vel * 0.5, 0.001, 0.14)); break; }
        const o = this.osc('sine', 78, t, t + 1.5); ramp(o.frequency, 78, 30, t, t + 0.8); o.connect(this.shape(out, t, vel * 0.85, 0.004, 1.1));
        const o2 = this.osc('sine', 156, t, t + 0.6); ramp(o2.frequency, 156, 60, t, t + 0.4); o2.connect(this.shape(out, t, vel * 0.25, 0.002, 0.4));
        const n = this.noiseSrc(t, t + 1.4); const lp = this.filt('lowpass', 1400); ramp(lp.frequency, 1400, 160, t, t + 0.9); n.connect(lp); lp.connect(this.shape(out, t, vel * (kind === 'slam' ? 0.6 : 0.35), 0.002, 0.9));
        if (kind === 'slam') { const sn = this.noiseSrc(t, t + 0.3); const bp = this.filt('bandpass', 1800, 0.7); sn.connect(bp); bp.connect(this.shape(out, t, vel * 0.35, 0.001, 0.14)); }
        break;
      }
      case 'sparkle': {
        const base = e.midi ?? 72; const r = rng(Math.floor(t * 1000)); const steps = [0, 4, 7, 12, 16, 19, 24];
        for (let i = 0; i < 7; i++) { const tt = t + i * (0.05 + r() * 0.05); const m = Math.min(96, base + (steps[i] as number)); this.note(this.fx, tt, 'glass', m, 0.15, vel * 0.35 * (1 - i * 0.08)); }
        break;
      }
    }
  }
}
