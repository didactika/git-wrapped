import type { Planned } from './choreo';
import { cueFor, type MusicProfile } from '../cues';
import { Conductor, LOOKAHEAD, type HitOptions } from './conductor';
import { MASTER_LEVEL, Rig } from '../synth/rig';

type AudioCtor = typeof AudioContext;
const audioCtor = (): AudioCtor | null =>
  typeof window === 'undefined'
    ? null
    : (window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext ?? null);

export interface EnterOptions {
  /** True while the music should sit low: the story is paused by the person or a detail sheet is open. */
  duck?: () => boolean;
}

/** Level the music drops to under a pause or a detail sheet. */
const DUCKED = 0.3;
const FADE_IN = 1.6;
const FADE_OUT = 0.7;

/**
 * The music of the story. It exists only while the story (the Wrapped) is on screen: `enter` when it opens, `leave` when it closes.
 * Nothing is created before the first gesture of the person (the browser blocks audio until then) or outside the story: no audio context,
 * no listeners, no timers. On `leave` the music fades out and the audio context is closed; coming back resumes it.
 */
class Soundtrack {
  private ctx: AudioContext | null = null;
  private rig: Rig | null = null;
  private cond = new Conductor();
  private open = false;
  private profile: MusicProfile = {};
  private slide: string | null = null;
  private opts: EnterOptions = {};
  private timer = 0;
  private closing = 0;
  private ducked = false;
  private listening = false;
  private pendingPlan: Planned[] = [];
  private applied: string | null = null;

  /** True while an audio context exists (the music is playing or about to). */
  get active(): boolean {
    return !!this.ctx;
  }

  /** The story opened. The music starts at the first gesture, or at once if the person has already used the page. */
  enter(profile: MusicProfile, opts: EnterOptions = {}): void {
    this.open = true;
    this.profile = profile;
    this.opts = opts;
    this.listen(true);
    if (this.closing) {
      // Back before the fade ended: the same music goes on.
      clearTimeout(this.closing);
      this.closing = 0;
      if (this.ctx && this.rig) this.rig.fade(MASTER_LEVEL, this.ctx.currentTime, 0.5);
    }
    if (
      !this.ctx &&
      typeof navigator !== 'undefined' &&
      (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive
    )
      this.start();
  }

  /** The story closed: the music fades out and the audio context is released. */
  leave(): void {
    if (!this.open) return;
    this.open = false;
    this.listen(false);
    this.slide = null;
    this.pendingPlan = [];
    const c = this.ctx;
    const r = this.rig;
    if (!c || !r) return;
    r.fade(0, c.currentTime, FADE_OUT);
    clearTimeout(this.closing);
    this.closing = window.setTimeout(() => this.release(), FADE_OUT * 1000 + 150);
  }

  /** The screen on show changed: the music moves to its piece at the next bar line. `plan` are the hits that go with its animations. */
  scene(slide: string, plan: Planned[] = []): void {
    if (!this.open) return;
    this.slide = slide;
    this.pendingPlan = plan;
    this.applied = null;
    if (this.ctx && this.ctx.state === 'running') this.apply();
  }

  /** A moment of the screen that wants a sound: `impact`, `tick`, `ratchet`, `reveal`, `chime`, `confetti`, `select`… It lands on the beat when it is near one. */
  hit(name: string, o: HitOptions = {}): void {
    const c = this.ctx;
    if (!this.open || !c || c.state !== 'running') return;
    this.cond.hit(name, c.currentTime, o);
  }

  // ───── inside ─────
  private apply(): void {
    const c = this.ctx as AudioContext;
    if (!this.slide || this.applied === this.slide) return;
    this.applied = this.slide;
    this.cond.setCue(cueFor(this.slide, this.profile), c.currentTime);
    for (const p of this.pendingPlan) this.cond.hit(p.name, c.currentTime, { ...p.o, at: c.currentTime + p.after });
    this.pendingPlan = [];
  }

  private start(): void {
    if (!this.open) return;
    if (this.ctx) {
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
      return;
    }
    const A = audioCtor();
    if (!A) return;
    try {
      const c = new A({ latencyHint: 'playback' });
      this.ctx = c;
      this.rig = new Rig(c);
      this.cond = new Conductor();
      c.onstatechange = () => {
        if (this.open && !document.hidden && (c.state === 'suspended' || (c.state as string) === 'interrupted'))
          void c.resume().catch(() => {});
        if (c.state === 'running') this.apply();
      };
      void c.resume().catch(() => {});
      this.rig.fade(MASTER_LEVEL, c.currentTime, FADE_IN);
      this.timer = window.setInterval(() => this.tick(), 60);
      if (c.state === 'running') this.apply();
    } catch {
      this.release();
    }
  }

  private tick(): void {
    const c = this.ctx;
    const r = this.rig;
    if (!c || !r || c.state !== 'running') return;
    const d = !!this.opts.duck?.();
    if (d !== this.ducked) {
      this.ducked = d;
      r.setDuck(d ? DUCKED : 1, c.currentTime);
    }
    for (const e of this.cond.plan(c.currentTime + LOOKAHEAD)) r.play(e);
    r.housekeeping(c.currentTime);
  }

  private release(): void {
    clearInterval(this.timer);
    this.timer = 0;
    clearTimeout(this.closing);
    this.closing = 0;
    const c = this.ctx;
    this.ctx = null;
    this.rig = null;
    this.cond = new Conductor();
    this.ducked = false;
    this.applied = null;
    if (c) {
      c.onstatechange = null;
      void c.close().catch(() => {});
    }
  }

  // The first gesture starts the music, any later one wakes it if the browser put it to sleep, and hiding the page pauses it.
  private go = (): void => {
    this.start();
  };
  private vis = (): void => {
    const c = this.ctx;
    if (!c || !this.open) return;
    if (document.hidden) void c.suspend().catch(() => {});
    else void c.resume().catch(() => {});
  };
  private ext = (e: Event): void => {
    const d = (e as CustomEvent<{ name?: string } & HitOptions>).detail;
    if (d?.name) this.hit(d.name, d);
  };
  private listen(on: boolean): void {
    if (on === this.listening || typeof window === 'undefined') return;
    this.listening = on;
    const f = on ? 'addEventListener' : 'removeEventListener';
    for (const ev of ['pointerdown', 'keydown', 'touchend']) window[f](ev, this.go, true);
    document[f]('visibilitychange', this.vis);
    window[f]('wrapped:hit', this.ext);
  }
}

export const soundtrack = new Soundtrack();
