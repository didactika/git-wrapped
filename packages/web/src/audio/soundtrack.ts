import { PATTERNS, arpKeep, chordNotes, midiHz, moodFor, type Mood } from './theory';

type Sfx = 'tap' | 'next' | 'prev' | 'open' | 'close' | 'confetti';
const STEP_LOOKAHEAD = 0.45;

/** The soundtrack of the whole app: a pad, a soft bass, plucked arpeggios and a light pulse, synthesised with Web Audio (no audio files).
 *  It starts with the first gesture, follows the screen being shown and resumes after the browser pauses it. */
class Soundtrack {
  private ctx: AudioContext | null = null;
  private master!: GainNode; private dry!: GainNode; private rev!: GainNode; private dly!: GainNode; private noise!: AudioBuffer;
  private mood: Mood = moodFor('login');
  private target: Mood = this.mood;
  private energy = 0.3; private timer = 0; private nextTime = 0; private step = 0; private bar = 0; private since = 0;
  private armed = false; private wanted = false; private seed = 7;

  /** Waits for the first gesture (a click or a key) and then starts the music. */
  arm(): void {
    if (this.armed || typeof window === 'undefined' || !('AudioContext' in window)) return;
    this.armed = true;
    const go = () => { this.start(); };
    for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, go, { once: true, capture: true });
    document.addEventListener('visibilitychange', () => { if (!this.ctx || !this.wanted) return; if (document.hidden) void this.ctx.suspend(); else void this.ctx.resume(); });
  }

  start(): void {
    if (typeof window === 'undefined' || !('AudioContext' in window)) return;
    this.wanted = true;
    try {
      if (!this.ctx) this.build();
      const c = this.ctx as AudioContext;
      void c.resume();
      this.master.gain.cancelScheduledValues(c.currentTime);
      this.master.gain.setTargetAtTime(0.2, c.currentTime, 1.4);
      if (!this.timer) { this.nextTime = c.currentTime + 0.1; this.timer = window.setInterval(() => this.tick(), 90); }
    } catch { /* no audio in this browser */ }
  }

  /** Changes the character of the music. The change lands on the next bar so it never cuts. */
  scene(slide: string, o: { archetype?: string | null; modifier?: string | null } = {}): void { this.target = moodFor(slide, o); if (!this.ctx) this.mood = this.target; this.since = this.ctx?.currentTime ?? 0; }

  sfx(kind: Sfx): void {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const t = c.currentTime + 0.01; const n = (this.mood.root + 12);
    const notes: Record<Sfx, number[]> = { tap: [n + 19], next: [n + 12, n + 19], prev: [n + 19, n + 12], open: [n + 12, n + 16, n + 19], close: [n + 19, n + 16, n + 12], confetti: [n + 12, n + 16, n + 19, n + 24, n + 28] };
    notes[kind].forEach((m, i) => this.pluck(midiHz(m), t + i * (kind === 'confetti' ? 0.07 : 0.055), kind === 'confetti' ? 0.11 : 0.07, 0.35));
    if (kind === 'confetti') { this.kick(t, 0.5); this.hat(t + 0.07, 0.05); }
  }

  private build(): void {
    const c = new AudioContext(); this.ctx = c;
    this.master = c.createGain(); this.master.gain.value = 0;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 3;
    this.dry = c.createGain(); this.rev = c.createGain(); this.dly = c.createGain();
    this.rev.gain.value = 0.55; this.dly.gain.value = 0.28;
    const conv = c.createConvolver();
    const len = Math.floor(c.sampleRate * 2.8); const ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    conv.buffer = ir;
    const delay = c.createDelay(1); delay.delayTime.value = 0.375; const fb = c.createGain(); fb.gain.value = 0.34; const dlp = c.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2400;
    this.dly.connect(delay); delay.connect(dlp); dlp.connect(fb); fb.connect(delay); dlp.connect(this.master);
    this.rev.connect(conv); conv.connect(this.master); this.dry.connect(this.master);
    this.master.connect(comp); comp.connect(c.destination);
    const nb = c.createBuffer(1, c.sampleRate, c.sampleRate); const nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; this.noise = nb;
    c.onstatechange = () => { if (this.wanted && !document.hidden && (c.state === 'suspended' || (c.state as string) === 'interrupted')) void c.resume(); };
  }

  private tick(): void {
    const c = this.ctx; if (!c || c.state !== 'running') { if (c) this.nextTime = Math.max(this.nextTime, c.currentTime); return; }
    while (this.nextTime < c.currentTime + STEP_LOOKAHEAD) { this.sixteenth(this.nextTime); this.nextTime += 60 / this.mood.bpm / 4; }
  }

  private sixteenth(t: number): void {
    const s = this.step % 16;
    if (s === 0) {
      // The mood changes only on a bar line.
      if (this.target !== this.mood) this.mood = this.target;
      this.padChord(t); this.bar++;
    }
    const m = this.mood;
    const grow = m.pulse === 'build' ? Math.min(1, (t - this.since) / 7) : 1;
    this.energy += (m.energy * (m.pulse === 'build' ? 0.6 + 0.4 * grow : 1) - this.energy) * 0.12;
    const e = this.energy;
    if (s === 0 || (s === 10 && e > 0.55)) this.bassNote(t, s === 0 ? 1 : 0.7);
    if (m.pulse !== 'none') {
      const four = m.pulse === 'drive' || (m.pulse === 'build' && grow > 0.55);
      if (s % 8 === 0 || (four && s % 4 === 0)) this.kick(t, (m.pulse === 'soft' ? 0.28 : 0.4) * (0.5 + e));
      if (e > 0.6 && s % 4 === 2) this.hat(t, 0.02 + 0.03 * (e - 0.6));
    }
    if (m.arp !== 'none') {
      const idx = PATTERNS[m.arp][s]; const keep = arpKeep(e);
      if (idx !== null && idx !== undefined && (keep >= 1 || this.rand() < keep)) {
        const chord = chordNotes(m, this.bar - 1); const note = idx === 4 ? (chord[0] as number) + 12 : (chord[idx] as number);
        const up = m.low ? 0 : 12; // arpeggios sit in the middle register, never shrill
        const midi = Math.min(84, note + up);
        this.pluck(midiHz(midi), t, 0.05 + 0.04 * e, m.arp === 'clean' ? 0.16 : m.arp === 'wide' ? 0.9 : 0.34);
      }
    }
    this.step++;
  }

  private rand(): number { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }

  private padChord(t: number): void {
    const c = this.ctx as AudioContext; const m = this.mood; const dur = (60 / m.bpm) * 4;
    const notes = chordNotes(m, this.bar).slice(0, 4);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.6;
    const base = m.timbre === 'deep' ? 500 : m.timbre === 'glass' ? 1500 : 900;
    f.frequency.setValueAtTime(base * (0.7 + 0.5 * this.energy), t);
    f.frequency.linearRampToValueAtTime(base * (1.1 + 0.9 * this.energy), t + dur * 0.8);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + Math.min(1.2, dur * 0.35)); g.gain.setValueAtTime(0.13, t + dur - 0.2); g.gain.linearRampToValueAtTime(0, t + dur + 0.9);
    f.connect(g); g.connect(this.dry); const send = c.createGain(); send.gain.value = 0.7; g.connect(send); send.connect(this.rev);
    const type: OscillatorType = m.timbre === 'warm' ? 'sawtooth' : m.timbre === 'glass' ? 'sine' : 'triangle';
    notes.forEach((n, i) => {
      for (const det of [-6, 6]) {
        const o = c.createOscillator(); o.type = type; o.frequency.value = midiHz(n + (m.low || i === 0 ? 0 : 12)); o.detune.value = det;
        const og = c.createGain(); og.gain.value = type === 'sawtooth' ? 0.12 : 0.3; o.connect(og); og.connect(f); o.start(t); o.stop(t + dur + 1);
      }
    });
  }

  private bassNote(t: number, v: number): void {
    const c = this.ctx as AudioContext; const root = (chordNotes(this.mood, this.bar - 1)[0] as number) - 12;
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = midiHz(Math.max(28, root)); const g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.34 * v, t + 0.03); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    o.connect(g); g.connect(this.dry); o.start(t); o.stop(t + 1);
  }

  private pluck(hz: number, t: number, vol: number, len: number): void {
    const c = this.ctx as AudioContext; const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = hz;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(700, t + len);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    o.connect(f); f.connect(g); g.connect(this.dry); const d = c.createGain(); d.gain.value = 0.5; g.connect(d); d.connect(this.dly); const r = c.createGain(); r.gain.value = 0.5; g.connect(r); r.connect(this.rev);
    o.start(t); o.stop(t + len + 0.05);
  }

  private kick(t: number, v: number): void {
    const c = this.ctx as AudioContext; const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28); o.connect(g); g.connect(this.dry); o.start(t); o.stop(t + 0.3);
  }

  private hat(t: number, v: number): void {
    const c = this.ctx as AudioContext; const s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6500;
    const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.05); s.connect(f); f.connect(g); g.connect(this.dry); s.start(t); s.stop(t + 0.06);
  }
}

export const soundtrack = new Soundtrack();
