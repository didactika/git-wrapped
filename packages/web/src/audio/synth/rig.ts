import type { Cue } from '../cues';
import type { Ev } from '../engine/conductor.types';
import { dbToGain } from '../theory';
import { DRUMS } from './drums';
import { effect, note } from './effects';
import { impulse } from './impulse';
import { Kit, ramp } from './kit';
import { CEILING, PRE_GAIN } from './levels';
import { pad } from './pads';
import type { Bus } from './synth.types';
import { texture } from './textures';

export { CEILING, MASTER_LEVEL, PRE_GAIN } from './levels';
export { impulse } from './impulse';

/** The sound engine: the mix, the effects and the instruments. It builds on any audio context, so the same code plays live and renders offline for the tests. */
export class Rig {
  readonly master: GainNode;
  readonly duck: GainNode;
  private mix: GainNode;
  private room: ConvolverNode;
  private hall: ConvolverNode;
  private dIn: GainNode;
  private dL: DelayNode;
  private dR: DelayNode;
  private dFb: GainNode[];
  private kit: Kit;
  private fx: Bus;
  private buses = new Map<number, Bus>();

  constructor(readonly ctx: BaseAudioContext) {
    const c = ctx;
    this.mix = c.createGain();
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 34;
    hp.Q.value = 0.71;
    const hp2 = c.createBiquadFilter();
    hp2.type = 'highpass';
    hp2.frequency.value = 34;
    hp2.Q.value = 0.71;
    const pre = c.createGain();
    pre.gain.value = PRE_GAIN;
    const low = c.createBiquadFilter();
    low.type = 'lowshelf';
    low.frequency.value = 110;
    low.gain.value = -4;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -19;
    comp.knee.value = 14;
    comp.ratio.value = 3;
    comp.attack.value = 0.012;
    comp.release.value = 0.26;
    const shelf = c.createBiquadFilter();
    shelf.type = 'highshelf';
    shelf.frequency.value = 6500;
    shelf.gain.value = -4;
    const top = c.createBiquadFilter();
    top.type = 'lowpass';
    top.frequency.value = 12000;
    top.Q.value = 0.5;
    const clip = c.createWaveShaper();
    const curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) {
      const x = i / 1024 - 1;
      curve[i] = (CEILING * Math.tanh(1.6 * x)) / Math.tanh(1.6);
    }
    clip.curve = curve;
    clip.oversample = '2x';
    this.master = c.createGain();
    this.master.gain.value = 0;
    this.duck = c.createGain();
    this.mix.connect(pre);
    pre.connect(hp);
    hp.connect(hp2);
    hp2.connect(low);
    low.connect(comp);
    comp.connect(shelf);
    shelf.connect(top);
    top.connect(clip);
    const dc = c.createBiquadFilter();
    dc.type = 'highpass';
    dc.frequency.value = 18;
    dc.Q.value = 0.5;
    clip.connect(dc);
    dc.connect(this.master);
    this.master.connect(this.duck);
    this.duck.connect(c.destination);

    this.room = c.createConvolver();
    this.room.buffer = impulse(c, 1.1, 0.75, 0.012, 3);
    this.hall = c.createConvolver();
    this.hall.buffer = impulse(c, 3.6, 3.1, 0.026, 5);
    const rg = c.createGain();
    rg.gain.value = 0.8;
    this.room.connect(rg);
    rg.connect(this.mix);
    const hg = c.createGain();
    hg.gain.value = 0.7;
    this.hall.connect(hg);
    hg.connect(this.mix);
    // Ping-pong echo, tempo-synced, darker at every repeat.
    this.dIn = c.createGain();
    this.dL = c.createDelay(3);
    this.dR = c.createDelay(3);
    const f1 = c.createGain();
    const f2 = c.createGain();
    this.dFb = [f1, f2];
    const lpL = c.createBiquadFilter();
    lpL.type = 'lowpass';
    lpL.frequency.value = 2600;
    const lpR = c.createBiquadFilter();
    lpR.type = 'lowpass';
    lpR.frequency.value = 2600;
    const merge = c.createChannelMerger(2);
    const og = c.createGain();
    og.gain.value = 0.8;
    this.dL.delayTime.value = this.dR.delayTime.value = 0.375;
    f1.gain.value = f2.gain.value = 0.3;
    this.dIn.connect(this.dL);
    this.dL.connect(lpL);
    lpL.connect(f1);
    f1.connect(this.dR);
    this.dR.connect(lpR);
    lpR.connect(f2);
    f2.connect(this.dL);
    lpL.connect(merge, 0, 0);
    lpR.connect(merge, 0, 1);
    merge.connect(og);
    og.connect(this.mix);

    this.kit = new Kit(c);
    this.fx = this.makeBus(
      { id: 'fx', space: { room: 0.3, hall: 0.5, delay: 0, beats: 1, fb: 0 }, tone: 14000, trim: 0 } as unknown as Cue,
      0,
      false,
    );
  }

  /** Master level now or at a time, with a gentle ramp. */
  fade(level: number, t: number, secs: number): void {
    const g = this.master.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(level, t + Math.max(0.01, secs));
  }
  /** Lowers or raises the music under the voice of the page without stopping it. */
  setDuck(level: number, t: number, tc = 0.35): void {
    this.duck.gain.cancelScheduledValues(t);
    this.duck.gain.setTargetAtTime(level, t, tc);
  }
  /** Frees the buses of pieces that are over. */
  housekeeping(now: number): void {
    for (const [id, b] of this.buses)
      if (b.retire !== undefined && b.retire < now) {
        b.out.disconnect();
        b.in.disconnect();
        b.tone.disconnect();
        this.buses.delete(id);
      }
  }
  get busCount(): number {
    return this.buses.size;
  }

  private makeBus(cue: Cue, t: number, fadeIn = true): Bus {
    const c = this.ctx;
    const inn = c.createGain();
    const tone = c.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = Math.min(16000, cue.tone);
    tone.Q.value = 0.6;
    const out = c.createGain();
    const base = dbToGain(cue.trim);
    inn.gain.value = base;
    let last: AudioNode = tone;
    inn.connect(tone);
    if ((cue.drive ?? 0) > 0) {
      const k = 1 + (cue.drive as number) * 4;
      const ws = c.createWaveShaper();
      const curve = new Float32Array(1025);
      for (let i = 0; i < curve.length; i++) {
        const x = i / 512 - 1;
        curve[i] = Math.tanh(k * x) / Math.tanh(k);
      }
      ws.curve = curve;
      ws.oversample = '2x';
      tone.connect(ws);
      last = ws;
    }
    last.connect(out);
    out.connect(this.mix);
    const send = (to: AudioNode, amount: number) => {
      if (amount <= 0) return;
      const g = c.createGain();
      g.gain.value = amount;
      out.connect(g);
      g.connect(to);
    };
    send(this.room, cue.space.room * 0.7);
    send(this.hall, cue.space.hall * 0.7);
    send(this.dIn, cue.space.delay * 0.6);
    if (fadeIn) {
      out.gain.setValueAtTime(0, t);
      out.gain.linearRampToValueAtTime(1, t + 0.03);
    }
    return { in: inn, tone, out, cue, base };
  }

  /** Plays what the conductor planned. */
  play(e: Ev): void {
    const c = this.ctx;
    const t = Math.max(e.t, c.currentTime);
    switch (e.k) {
      case 'cue': {
        const b = this.makeBus(e.cue, t);
        this.buses.set(e.id, b);
        const secs = (60 / e.bpm) * e.cue.space.beats;
        this.dL.delayTime.setTargetAtTime(secs, t, 0.12);
        this.dR.delayTime.setTargetAtTime(secs, t, 0.12);
        for (const f of this.dFb) f.gain.setTargetAtTime(e.cue.space.fb, t, 0.2);
        break;
      }
      case 'bus': {
        const b = this.buses.get(e.id);
        if (!b) return;
        if (e.op === 'sweep') {
          b.tone.frequency.cancelScheduledValues(t);
          ramp(b.tone.frequency, Math.min(16000, b.cue.tone), 650, t, t + Math.max(0.05, e.dur));
        } else {
          b.out.gain.cancelScheduledValues(t);
          b.out.gain.setValueAtTime(b.out.gain.value, t);
          b.out.gain.setTargetAtTime(0, t, Math.max(0.05, e.dur / 4));
          b.retire = t + e.dur + 4;
        }
        break;
      }
      case 'drum': {
        const b = this.buses.get(e.id);
        if (b && Object.hasOwn(DRUMS, e.v))
          DRUMS[e.v]!(this.kit, { out: b.in, t, v: e.v, vv: Math.max(0.02, e.vel), alt: !!e.alt });
        break;
      }
      case 'note': {
        const b = this.buses.get(e.id);
        if (b) note(this.kit, b.in, e.v, t, e.midi, e.dur, e.vel);
        break;
      }
      case 'pad': {
        const b = this.buses.get(e.id);
        if (b) pad(this.kit, b, t, e.v, e.midis, e.dur, e.vel);
        break;
      }
      case 'tex': {
        const b = this.buses.get(e.id);
        if (b) texture(this.kit, b, t, e.kind, e.dur, e.vel);
        break;
      }
      case 'fx':
        effect(this.kit, this.fx.in, t, e);
        break;
    }
  }
}
