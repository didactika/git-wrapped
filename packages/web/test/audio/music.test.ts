import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { SLIDES } from '@git-wrapped/core';
import { CUES, MOTIFS, SLIDE_ORDER, cueFor, languageVoice, shiftRoot, themeOf, type Cue } from '../../src/audio/cues';
import coffee from '../../../module-api/test/fixtures/coffee';
import { registerModules } from '../../src/app/modules';
import { LINES, type DesignScore, type PlayCue } from '../../src/audio/design';
import arcade from '../../src/story/designs/arcade/music';
import blueprint from '../../src/story/designs/blueprint/music';
import botanical from '../../src/story/designs/botanical/music';
import cosmos from '../../src/story/designs/cosmos/music';
import magazine from '../../src/story/designs/magazine/music';
import poster from '../../src/story/designs/poster/music';
import terminal from '../../src/story/designs/terminal/music';
import transit from '../../src/story/designs/transit/music';
import vinyl from '../../src/story/designs/vinyl/music';
import { STAGGERS, planFor } from '../../src/audio/engine/choreo';
import { DRUMS } from '../../src/audio/synth/drums';
import { IMPACTS } from '../../src/audio/synth/effects';
import { NOTES } from '../../src/audio/synth/notes';
import { PADS } from '../../src/audio/synth/pads';
import { TEXTURES } from '../../src/audio/synth/textures';
import { Conductor, LOOKAHEAD, SWITCH_LEAD, SWITCH_WAIT, effective, type Ev } from '../../src/audio/engine/conductor';
import {
  METERS,
  MODES,
  Timeline,
  chordTones,
  midiHz,
  parsePattern,
  quantizeSwitch,
  rng,
  scaleNote,
} from '../../src/audio/theory';

/** Runs a conductor on a virtual clock and collects what it plays. */
function run(c: Conductor, from: number, to: number, step = 0.05): Ev[] {
  const out: Ev[] = [];
  for (let t = from; t < to; t += step) {
    const evs = c.plan(t + LOOKAHEAD);
    for (const e of evs) if (e.t < t - 1e-9) throw new Error(`late event ${e.k} ${e.t} at ${t}`);
    out.push(...evs);
  }
  return out;
}
const pcs = (mode: keyof typeof MODES, root: number): Set<number> => new Set(MODES[mode].map((s) => (root + s) % 12));

describe('music theory', () => {
  it('builds scales and chords from degrees', () => {
    expect(scaleNote('major', 0, 48)).toBe(48);
    expect(scaleNote('major', 7, 48)).toBe(60);
    expect(scaleNote('major', -1, 48)).toBe(47);
    expect(chordTones('major', 0, 48, 'seventh').slice(0, 4)).toEqual([48, 52, 55, 59]);
    expect(chordTones('major', 5, 48, 'seventh').slice(0, 4)).toEqual([57, 60, 64, 67]);
    expect(chordTones('minor', 0, 48, 'triad').slice(0, 3)).toEqual([48, 51, 55]);
    expect(midiHz(69)).toBe(440);
  });
  it('every mode has seven ascending notes inside an octave', () => {
    for (const [name, s] of Object.entries(MODES)) {
      expect(s, name).toHaveLength(7);
      expect(s[0]).toBe(0);
      for (let i = 1; i < 7; i++) expect(s[i] as number).toBeGreaterThan(s[i - 1] as number);
      expect(s[6] as number).toBeLessThan(12);
    }
  });
  it('a pattern always fills its bar', () => {
    expect(parsePattern('x...', 16)).toHaveLength(16);
    expect(parsePattern('x.......x.......x.......', 16)).toHaveLength(16);
    expect(parsePattern('x.x.', 12)).toBe('x.x.x.x.x.x.');
  });
  it('random numbers repeat exactly', () => {
    const a = rng(5);
    const b = rng(5);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it('a tempo ramp makes later sixteenths faster', () => {
    const tl = new Timeline(10, 120, 60, 32);
    expect(tl.at(0)).toBe(10);
    expect(tl.at(1) - tl.at(0)).toBeGreaterThan(tl.at(33) - tl.at(32));
    expect(tl.at(33) - tl.at(32)).toBeCloseTo(60 / 120 / 4, 6);
  });
});

describe('the cues', () => {
  it('every screen of the story has its own cue, and only those', () => {
    const ids = SLIDES.map((s) => s.id);
    expect(ids).toHaveLength(19);
    expect(Object.keys(CUES).sort()).toEqual([...ids].sort());
    expect([...SLIDE_ORDER].sort()).toEqual([...ids].sort());
    for (const id of ids) expect(CUES[id]?.id, id).toBe(id);
  });
  it('are all different in tempo, key or mode and rhythm', () => {
    const all = Object.values(CUES);
    expect(new Set(all.map((c) => c.bpm)).size).toBe(all.length);
    const sig = (c: Cue) =>
      JSON.stringify([c.bpm, c.meter, c.mode, c.root, c.kick?.p, c.snare?.p, c.hat?.p, c.perc?.p, c.arp?.p, c.bass?.p]);
    expect(new Set(all.map(sig)).size).toBe(all.length);
    // The set has range: slow and fast, several modes, several meters and several instruments.
    expect(Math.min(...all.map((c) => c.bpm))).toBeLessThan(60);
    expect(Math.max(...all.map((c) => c.bpm))).toBeGreaterThan(130);
    expect(new Set(all.map((c) => c.mode)).size).toBeGreaterThanOrEqual(6);
    expect(new Set(all.map((c) => c.meter)).size).toBe(4);
    const voices = new Set<string>();
    for (const c of all)
      for (const l of [c.kick, c.snare, c.perc, c.bass, c.arp]) for (const v of [l?.voice ?? []].flat()) voices.add(v);
    for (const c of all) {
      if (c.pad) voices.add(c.pad.voice);
      if (c.lead) voices.add(c.lead.voice);
      if (c.tex) voices.add(c.tex.kind);
    }
    expect(voices.size).toBeGreaterThanOrEqual(25);
  });
  it('plays the piece of a screen that a module adds, shaped by the data of the module, and a default one if it has none', () => {
    registerModules([coffee]);
    const quiet = cueFor('coffee', { ext: { coffee: { cups: 1 } } });
    const loud = cueFor('coffee', { ext: { coffee: { cups: 900 } } });
    expect(quiet.id).toBe('coffee');
    expect(loud.energy).toBeGreaterThan(quiet.energy);
    expect(cueFor('mugs').id).toBe('mugs');
    expect(() => cueFor('nothing')).toThrow(/No cue/);
    expect(planFor('coffee', { odoCols: 0, counts: 0, big: false, items: 2 }).map((x) => x.name)).toEqual([
      'chime',
      'chime',
      'reveal',
    ]);
    registerModules([]);
  });
  it('match their intent', () => {
    expect(CUES.open!.from).toBeLessThan(CUES.open!.bpm);
    expect(CUES.commits!.from).toBeLessThan(CUES.commits!.bpm); // they accelerate
    expect(CUES.chrono!.bpm).toBeLessThan(CUES.clock!.bpm);
    expect(CUES.chrono!.tex?.kind).toBe('wind');
    expect(CUES.chrono!.kit.impact).toBe('gong');
    expect(CUES.reviews!.perc?.voice).toBe('type');
    expect(CUES.reviews!.kit.tick).toBe('type');
    const pipes = CUES.pipes!;
    expect(pipes.mode).toBe('phrygian');
    expect(pipes.sections?.[0]?.set.mode).toBe('major');
    expect(pipes.sections?.[0]?.hit).toBe('resolve');
    expect(CUES.share!.sections?.some((s) => s.hit === 'finale')).toBe(true);
    // The streak adds a layer at a time.
    const st = CUES.streak!;
    const froms = [st.hat, st.bass, st.snare, st.arp, st.clap].map((l) => l?.from ?? 0);
    expect([...froms].sort((a, b) => a - b)).toEqual(froms.slice().sort((a, b) => a - b));
    expect(new Set(froms).size).toBe(5);
    expect(CUES.lines!.swing).toBeGreaterThan(0);
  });
  it('use the shape of every meter in their patterns', () => {
    for (const c of Object.values(CUES)) {
      const steps = METERS[c.meter].steps;
      const layers = [
        c.kick,
        c.snare,
        c.clap,
        c.hat,
        c.ohat,
        c.shaker,
        c.perc,
        c.bass,
        c.arp,
        ...(c.sections ?? []).flatMap((s) => [s.set.kick, s.set.snare, s.set.bass, s.set.arp, s.set.perc]),
      ];
      for (const l of layers) if (l) for (const p of [l.p].flat()) expect(p.length, `${c.id} ${p}`).toBe(steps);
    }
  });
  it('shape themselves to the data of the year', () => {
    const quiet = cueFor('commits', { commits: 20 });
    const busy = cueFor('commits', { commits: 4000 });
    expect(busy.bpm).toBeGreaterThan(quiet.bpm);
    expect(busy.energy).toBeGreaterThan(quiet.energy);
    const short = cueFor('streak', { streak: 2 });
    const long = cueFor('streak', { streak: 40 });
    expect(long.bpm).toBeGreaterThan(short.bpm);
    expect(long.bass!.from!).toBeLessThan(short.bass!.from!);
    expect(long.energy).toBeGreaterThan(short.energy);
    expect(cueFor('chrono', { nightPct: 45 }).bpm).toBeLessThan(cueFor('chrono', { nightPct: 2 }).bpm);
    const vs = cueFor('languages', { languages: ['TypeScript', 'Python', 'Go', 'Rust'] }).arp!.voice as string[];
    expect(vs).toHaveLength(4);
    expect(vs).toEqual(['TypeScript', 'Python', 'Go', 'Rust'].map(languageVoice));
    expect(languageVoice('Go')).toBe(languageVoice('go'));
    expect(cueFor('pipes', { pipelinePct: 97 }).sections![0]!.set.mode).toBe('major');
    expect(cueFor('pipes', { pipelinePct: 75 }).sections![0]!.set.mode).toBe('mixolydian');
    expect(cueFor('commits', { modifier: 'lightning' }).bpm).toBeGreaterThan(cueFor('commits', {}).bpm);
    expect(cueFor('commits', { modifier: 'night' }).bpm).toBeLessThan(cueFor('commits', {}).bpm);
    expect(CUES.commits!.bpm).toBe(108); // the table is never changed by the data
  });
  it('give each archetype its own theme: key, tempo, mode, instrument and melody', () => {
    const ids = [
      'scalpel',
      'cartographer',
      'cathedral',
      'gardener',
      'lighthouse',
      'firefighter',
      'alchemist',
      'clockmaker',
      'storm',
      'bridge',
    ];
    const themes = ids.map((id) => cueFor('archetype', { archetype: id }));
    expect(new Set(themes.map((c) => c.bpm)).size).toBe(10);
    expect(new Set(themes.map((c) => JSON.stringify(c.lead!.motif))).size).toBe(10);
    expect(new Set(themes.map((c) => c.mode)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(themes.map((c) => c.lead!.voice)).size).toBeGreaterThanOrEqual(5);
    expect(new Set(themes.map((c) => c.root)).size).toBeGreaterThanOrEqual(8);
    expect(MOTIFS).toHaveLength(10);
    // A rule of the team's own gets a theme made from its name, always the same.
    expect(themeOf('my-custom')).toEqual(themeOf('my-custom'));
    expect(themeOf('my-custom')).not.toEqual(themeOf('another-one'));
    expect(themeOf(null)).toBeNull();
    // The other screens share the key of the archetype but keep their own register.
    for (const id of ids)
      expect(Math.abs(cueFor('commits', { archetype: id }).root - CUES.commits!.root)).toBeLessThanOrEqual(6);
    expect(shiftRoot(52, 50)).toBe(50);
    expect(shiftRoot(40, 57)).toBe(45);
  });
});

describe('the conductor', () => {
  it('plays every cue in its own key, in range and in time', () => {
    for (const id of SLIDE_ORDER) {
      const cue = cueFor(id);
      const c = new Conductor();
      const T0 = 5;
      c.setCue(cue, T0);
      const evs = run(c, T0, T0 + 20);
      expect(evs.length, id).toBeGreaterThan(25);
      expect(
        evs.some((e) => e.k === 'cue' && e.cue.id === id),
        id,
      ).toBe(true);

      const keys = pcs(cue.mode, cue.root);
      for (const e of evs) {
        expect(e.t).toBeGreaterThanOrEqual(T0);
        if (e.k === 'note' || e.k === 'drum')
          (expect(e.vel, `${id} ${e.k}`).toBeGreaterThan(0), expect(e.vel).toBeLessThanOrEqual(1.3));
        if (e.k === 'note') {
          expect(e.midi, id).toBeGreaterThanOrEqual(28);
          expect(e.midi, id).toBeLessThanOrEqual(88);
          expect(e.dur).toBeGreaterThan(0);
          if (!cue.sections) expect(keys.has(e.midi % 12), `${id} note ${e.midi} outside the scale`).toBe(true);
        }
        if (e.k === 'pad') {
          expect(e.midis).toHaveLength(4);
          expect(e.dur).toBeGreaterThan(0);
        }
      }
      // It is music, not noise: a beat grid of its own. Every drum lands on a sixteenth of the cue (or a swung one).
      if (!cue.from && !cue.swing && !cue.sections) {
        const tl = new Timeline(T0 + 0.1, cue.bpm, cue.bpm, 0);
        for (const e of evs)
          if (e.k === 'drum') {
            const k = Math.round((e.t - tl.at(0)) / (60 / cue.bpm / 4));
            expect(Math.abs(e.t - tl.at(k)), id).toBeLessThan(0.007);
          }
      }
    }
  });
  it('plays different music on every screen', () => {
    const fp = (id: string) => {
      const c = new Conductor();
      c.setCue(cueFor(id), 0);
      const evs = run(c, 0, 12);
      const count = (k: string, v?: string) => evs.filter((e) => e.k === k && (!v || ('v' in e && e.v === v))).length;
      return [evs.length, count('drum', 'kick'), count('drum', 'hat'), count('note'), count('pad')].join();
    };
    expect(new Set(SLIDE_ORDER.map(fp)).size).toBeGreaterThanOrEqual(18);
  });
  it('brings in layers one bar at a time in the streak and holds back a quiet year', () => {
    const c = new Conductor();
    c.setCue(cueFor('streak'), 0);
    const evs = run(c, 0, 20);
    const bar = (60 / 118) * 4;
    const firstHat = (evs.find((e) => e.k === 'drum' && e.v === 'hat') as Ev).t;
    const firstBass = (evs.find((e) => e.k === 'note' && e.midi < 50) as Ev).t;
    expect(firstHat).toBeGreaterThan(0.1 + bar - 0.1);
    expect(firstBass).toBeGreaterThan(firstHat);
    const quiet = new Conductor();
    quiet.setCue(cueFor('biggest', {}), 0);
    expect(effective(CUES.biggest!, 0).perc?.min).toBe(0.5);
    expect(run(quiet, 0, 16).filter((e) => e.k === 'drum' && e.v === 'tom').length).toBeGreaterThan(0);
    const q2 = cueFor('biggest');
    q2.energy = 0.3;
    const c2 = new Conductor();
    c2.setCue(q2, 0);
    expect(run(c2, 0, 16).filter((e) => e.k === 'drum' && e.v === 'tom')).toHaveLength(0);
  });
  it('resolves the pipelines into a major cadence and ends the share on one chord', () => {
    const pipes = cueFor('pipes');
    const c = new Conductor();
    c.setCue(pipes, 0);
    const evs = run(c, 0, 12);
    const r = evs.find((e) => e.k === 'pad' && e.v === 'strings' && e.dur >= 2.9);
    expect(r).toBeTruthy();
    expect(r!.t).toBeCloseTo(0.1 + ((2 * 60) / pipes.bpm) * 4, 1);
    const s = new Conductor();
    s.setCue(cueFor('share'), 0);
    const e2 = run(s, 0, 16);
    const fin = e2.filter((e) => e.k === 'pad' && e.dur === 5);
    expect(fin).toHaveLength(1);
    expect(fin[0]!.t).toBeCloseTo(0.1 + ((4 * 60) / 126) * 4, 1);
  });

  describe('transitions', () => {
    it('land on the beat grid of the piece that is playing, never off it', () => {
      const r = rng(3);
      for (let n = 0; n < 60; n++) {
        const a = CUES[SLIDE_ORDER[n % SLIDE_ORDER.length] as string] as Cue;
        const b = CUES[SLIDE_ORDER[(n * 7 + 3) % SLIDE_ORDER.length] as string] as Cue;
        const c = new Conductor();
        c.setCue(a, 0);
        const t0 = 0.1;
        const when = 0.5 + r() * 20;
        run(c, 0, when);
        const T = c.setCue(b, when);
        const tl = new Timeline(t0, a.bpm, a.from ?? a.bpm, a.ramp ? a.ramp * METERS[a.meter].steps : 0);
        const k = tl.firstAtOrAfter(T - 1e-6);
        const { steps, beat } = METERS[a.meter];
        expect(Math.abs(tl.at(k) - T), `${a.id}->${b.id}`).toBeLessThan(1e-6);
        expect(k % beat, `${a.id}->${b.id} step ${k}`).toBe(0);
        expect(T - when).toBeGreaterThanOrEqual(SWITCH_LEAD - 1e-9);
        if (T - when <= SWITCH_WAIT) {
          expect(k % steps === 0 || k % (steps / 2) === 0 || k % beat === 0).toBe(true);
        }
        expect(T - when).toBeLessThan(SWITCH_WAIT + 2.5); // never a long silence waiting for a line
      }
    });
    it('prefer the bar line, and fall back to the half bar or the beat when it is too far', () => {
      const tl = new Timeline(0, 52, 52, 0); // a bar is 4.6 s
      const q = quantizeSwitch(tl, '4/4', 0.2, SWITCH_LEAD, SWITCH_WAIT);
      expect(q.unit).toBe('beat');
      expect(q.step % 4).toBe(0);
      const fast = new Timeline(0, 140, 140, 0);
      expect(quantizeSwitch(fast, '4/4', 0.2, SWITCH_LEAD, SWITCH_WAIT).unit).toBe('bar');
      const mid = new Timeline(0, 80, 80, 0);
      const m = quantizeSwitch(mid, '4/4', 0.1, SWITCH_LEAD, SWITCH_WAIT);
      expect(['bar', 'half']).toContain(m.unit);
      expect(m.time).toBeGreaterThanOrEqual(0.1 + SWITCH_LEAD);
    });
    it('are musical: a rise towards the change, the old piece closes, an impact at the change and the new one starts on it', () => {
      const c = new Conductor();
      c.setCue(cueFor('commits'), 0);
      const before = run(c, 0, 3.3);
      const T = c.setCue(cueFor('chrono'), 3.3);
      const after = run(c, 3.3, T + 3);
      const first = before.find((e) => e.k === 'cue') as Extract<Ev, { k: 'cue' }>;
      expect(after.some((e) => e.k === 'fx' && e.name === 'swell' && e.t < T && e.t + e.dur >= T - 1e-6)).toBe(true);
      expect(after.some((e) => e.k === 'bus' && e.id === first.id && e.op === 'sweep' && e.t + e.dur <= T + 1e-6)).toBe(
        true,
      );
      expect(after.some((e) => e.k === 'bus' && e.id === first.id && e.op === 'out' && Math.abs(e.t - T) < 1e-6)).toBe(
        true,
      );
      const imp = after.find((e) => e.k === 'fx' && e.name === 'impact') as Extract<Ev, { k: 'fx' }>;
      expect(imp.t).toBeCloseTo(T, 6);
      expect(imp.kind).toBe('gong');
      const start = after.find((e) => e.k === 'cue' && e.cue.id === 'chrono') as Ev;
      expect(start.t).toBeCloseTo(T, 6);
      // Nothing of the old piece sounds from the change on, and nothing of the new one before it.
      for (const e of after) if ('id' in e && e.id === first.id && e.k !== 'bus') expect(e.t).toBeLessThan(T);
      for (const e of after)
        if ('id' in e && e.id !== first.id && e.k !== 'cue') expect(e.t).toBeGreaterThanOrEqual(T - 1e-6);
      expect(after.some((e) => e.k === 'fx' && e.name === 'riser')).toBe(false); // a calm piece is announced by a swell, a lively one by a riser
      const c2 = new Conductor();
      c2.setCue(cueFor('chrono'), 0);
      run(c2, 0, 3);
      const T2 = c2.setCue(cueFor('pipes'), 3);
      expect(run(c2, 3, T2 + 0.5).some((e) => e.k === 'fx' && e.name === 'riser')).toBe(true);
    });
    it('keep the latest request when the person goes through the screens fast', () => {
      const c = new Conductor();
      c.setCue(cueFor('open'), 0);
      run(c, 0, 2);
      const T = c.setCue(cueFor('commits'), 2);
      const T2 = c.setCue(cueFor('lines'), 2.1);
      expect(T2).toBe(T);
      const evs = run(c, 2, T + 2);
      expect(evs.filter((e) => e.k === 'cue').map((e) => (e as Extract<Ev, { k: 'cue' }>).cue.id)).toEqual(['lines']);
      // A request too close to the change goes after it, still on the grid.
      const c3 = new Conductor();
      c3.setCue(cueFor('open'), 0);
      const first = run(c3, 0, 2);
      const A = c3.setCue(cueFor('commits'), 2);
      const seen = run(c3, 2, A - 0.2);
      c3.setCue(cueFor('lines'), A - 0.2);
      const ids = [...first, ...seen, ...run(c3, A - 0.2, A + 8)]
        .filter((e) => e.k === 'cue')
        .map((e) => (e as Extract<Ev, { k: 'cue' }>).cue.id);
      expect(ids).toEqual(['open', 'commits', 'lines']);
    });
  });

  describe('hits', () => {
    it('sound in the key of the cue, on the grid when they are near a sixteenth', () => {
      const cue = cueFor('commits');
      const c = new Conductor();
      c.setCue(cue, 0);
      run(c, 0, 2);
      const sixteenth = (k: number) => new Timeline(0.1, cue.bpm, cue.from ?? cue.bpm, (cue.ramp ?? 0) * 16).at(k);
      const k = 30;
      c.hit('impact', 0, { at: sixteenth(k) + 0.04, vel: 0.77 });
      const evs = run(c, 2, 6);
      const imp = evs.find((e) => e.k === 'fx' && e.name === 'impact' && e.vel === 0.77) as Ev;
      expect(imp.t).toBeCloseTo(sixteenth(k), 4);
      const keys = pcs(cue.mode, cue.root);
      c.hit('reveal', 6, { at: 6.5 });
      c.hit('chime', 6, { at: 6.6, i: 4 });
      const notes = run(c, 6, 7.5).filter((e) => e.k === 'note' && e.t >= 6.5 - 1e-9 && e.t < 6.8) as Extract<
        Ev,
        { k: 'note' }
      >[];
      expect(notes.length).toBeGreaterThanOrEqual(3);
      for (const n of notes) expect(keys.has(n.midi % 12) || n.v === 'bell' || n.v === 'glass').toBe(true);
    });
    it('draw a ratchet that slows down before the number lands', () => {
      const cue = cueFor('commits');
      const c = new Conductor();
      c.setCue(cue, 0);
      run(c, 0, 3.4);
      c.hit('ratchet', 3.4, { at: 3.5, dur: 1.2, n: 12 });
      const ev = run(c, 3.4, 6).filter((e) => e.k === 'drum' && e.v === 'click') as Ev[];
      const gaps = ev
        .slice(0, 12)
        .map((e, i, a) => (i ? e.t - (a[i - 1] as Ev).t : 0))
        .slice(1);
      expect(gaps.length).toBe(11);
      expect(gaps[gaps.length - 1] as number).toBeGreaterThan((gaps[0] as number) * 2);
      expect((ev[11] as Ev).t).toBeLessThan(3.5 + 1.25);
    });
    it('are dropped when the person has already moved to another screen', () => {
      const c = new Conductor();
      c.setCue(cueFor('commits'), 0);
      run(c, 0, 2);
      c.hit('impact', 2, { at: 2.6, vel: 0.77 });
      c.setCue(cueFor('lines'), 2.1);
      expect(run(c, 2.1, 6).filter((e) => e.k === 'fx' && e.name === 'impact' && e.vel === 0.77)).toHaveLength(0);
    });
    it('wait for the change to land when the cue is still on its way', () => {
      const c = new Conductor();
      c.setCue(cueFor('open'), 0);
      run(c, 0, 2.0);
      const T = c.setCue(cueFor('commits'), 2.0);
      c.hit('impact', 2.0, { at: 2.1, vel: 0.77 });
      const imp = run(c, 2.0, T + 1).filter((e) => e.k === 'fx' && e.name === 'impact' && e.vel === 0.77);
      expect(imp).toHaveLength(1);
      expect(imp[0]!.t).toBeGreaterThanOrEqual(T);
    });
  });
});

describe('the hits of each screen', () => {
  it('a rolling figure gets a ratchet that ends before it lands, and a screen with big text gets an impact', () => {
    const p = planFor('commits', { odoCols: 3, counts: 0, big: true, items: 0 });
    const r = p.find((x) => x.name === 'ratchet')!;
    const i = p.find((x) => x.name === 'impact')!;
    expect(r.after + (r.o?.dur ?? 0)).toBeLessThan(i.after + 0.2);
    expect(i.after).toBeGreaterThan(r.after);
    expect(planFor('open', { odoCols: 0, counts: 0, big: true, items: 0 }).some((x) => x.name === 'impact')).toBe(true);
    expect(planFor('lines', { odoCols: 0, counts: 2, big: false, items: 0 }).map((x) => x.name)).toEqual([
      'ratchet',
      'impact',
    ]);
  });
  it('items that come in one by one get a chime or a tick each, and the close gets confetti', () => {
    const b = planFor('badges', { odoCols: 0, counts: 0, big: false, items: 6 }).filter((x) => x.name === 'chime');
    expect(b).toHaveLength(6);
    for (let i = 1; i < 6; i++) expect(b[i]!.after - b[i - 1]!.after).toBeCloseTo(STAGGERS.badges!.step, 6);
    expect(
      planFor('streak', { odoCols: 0, counts: 1, big: true, items: 30 }).some((x) => x.name === 'ratchet' && x.o?.even),
    ).toBe(true);
    expect(planFor('share', { odoCols: 0, counts: 0, big: false, items: 0 }).some((x) => x.name === 'confetti')).toBe(
      true,
    );
    for (const id of SLIDE_ORDER)
      for (const x of planFor(id, { odoCols: 4, counts: 1, big: true, items: 12 })) {
        expect(x.after, id).toBeGreaterThanOrEqual(0);
        expect(x.after, id).toBeLessThan(6.5);
      }
  });
});

describe('the soundtrack of the story', () => {
  /** A stand-in for the browser: it counts the audio contexts and answers every call. */
  const created: FakeCtx[] = [];
  const node = (): unknown => {
    const store = new Map<string | symbol, unknown>();
    const f: unknown = new Proxy(function () {}, {
      get: (_t, k) => {
        if (k === 'connect' || k === 'disconnect') return () => f;
        if (!store.has(k)) store.set(k, typeof k === 'string' && /^(value|currentTime)$/.test(k) ? 0 : node());
        return store.get(k);
      },
      set: (_t, k, v) => {
        store.set(k, v);
        return true;
      },
      apply: () => f,
    });
    return f;
  };
  class FakeCtx {
    sampleRate = 48000;
    currentTime = 0;
    state = 'suspended';
    closed = false;
    destination = node();
    onstatechange: (() => void) | null = null;
    constructor() {
      created.push(this);
    }
    resume() {
      this.state = 'running';
      this.onstatechange?.();
      return Promise.resolve();
    }
    suspend() {
      this.state = 'suspended';
      return Promise.resolve();
    }
    close() {
      this.closed = true;
      this.state = 'closed';
      return Promise.resolve();
    }
    createBuffer(ch: number, len: number) {
      return { getChannelData: () => new Float32Array(len), length: len, numberOfChannels: ch };
    }
  }
  for (const m of [
    'createGain',
    'createBiquadFilter',
    'createDynamicsCompressor',
    'createWaveShaper',
    'createConvolver',
    'createDelay',
    'createChannelMerger',
    'createOscillator',
    'createBufferSource',
  ])
    (FakeCtx.prototype as unknown as Record<string, () => unknown>)[m] = node as () => unknown;
  const win = new EventTarget() as EventTarget & Record<string, unknown>;
  const doc = new EventTarget() as EventTarget & Record<string, unknown>;
  doc.hidden = false;
  const nav0 = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const setup = (active: boolean) => {
    created.length = 0;
    Object.assign(globalThis, {
      window: Object.assign(win, { AudioContext: FakeCtx, setInterval, clearInterval, setTimeout, clearTimeout }),
      document: doc,
    });
    Object.defineProperty(globalThis, 'navigator', {
      value: { userActivation: { hasBeenActive: active } },
      configurable: true,
      writable: true,
    });
  };
  afterEach(() => {
    delete (globalThis as Record<string, unknown>).window;
    delete (globalThis as Record<string, unknown>).document;
    if (nav0) Object.defineProperty(globalThis, 'navigator', nav0);
    else delete (globalThis as Record<string, unknown>).navigator;
  });
  const load = async () => (await import('../../src/audio/engine/soundtrack')).soundtrack;

  it('creates no audio context until the story is open and the person has done something', async () => {
    setup(false);
    const s = await load();
    s.scene('open');
    s.hit('impact');
    s.leave();
    expect(created).toHaveLength(0);
    expect(s.active).toBe(false);
    s.enter({ commits: 100 });
    s.scene('open');
    expect(created).toHaveLength(0);
    win.dispatchEvent(new Event('pointerdown'));
    expect(created).toHaveLength(1);
    expect(s.active).toBe(true);
    win.dispatchEvent(new Event('keydown'));
    expect(created).toHaveLength(1);
    s.leave();
    await new Promise((r) => setTimeout(r, 1100));
    expect(created[0]!.closed).toBe(true);
  });
  it('starts at once when the page has already been used, and closes the context when the story is left', async () => {
    setup(true);
    const s = await load();
    s.enter({}, { duck: () => false });
    s.scene('commits');
    expect(created).toHaveLength(1);
    s.leave();
    await new Promise((r) => setTimeout(r, 1100));
    expect(created[0]!.closed).toBe(true);
    expect(s.active).toBe(false);
    // Once left, nothing wakes it up again.
    win.dispatchEvent(new Event('pointerdown'));
    s.hit('tap');
    expect(created).toHaveLength(1);
    // Coming back opens it again.
    s.enter({});
    expect(created).toHaveLength(2);
    s.leave();
    await new Promise((r) => setTimeout(r, 1100));
    expect(created[1]!.closed).toBe(true);
  });
  it('goes on with the same music when the story is reopened before the fade ends', async () => {
    setup(true);
    const s = await load();
    s.enter({});
    s.scene('open');
    s.leave();
    s.enter({});
    s.scene('open');
    await new Promise((r) => setTimeout(r, 1100));
    expect(created).toHaveLength(1);
    expect(created[0]!.closed).toBe(false);
    s.leave();
    await new Promise((r) => setTimeout(r, 1100));
    expect(created[0]!.closed).toBe(true);
  });
});

describe('what the music is made of', () => {
  it('uses no audio files, no network and no worklets, so the strict CSP of the site is kept', () => {
    const dir = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', 'src', 'audio');
    for (const f of readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((n) => n.endsWith('.ts'))) {
      const src = readFileSync(join(dir, f), 'utf8');
      expect(src, f).not.toMatch(
        /fetch\(|XMLHttpRequest|new Audio\(|<audio|audioWorklet|addModule|createObjectURL|createMediaElementSource|https?:\/\/|\.mp3|\.ogg|\.wav|decodeAudioData/,
      );
    }
  });
});

const SCORES: Record<string, DesignScore> = {
  arcade,
  blueprint,
  botanical,
  cosmos,
  magazine,
  poster,
  terminal,
  transit,
  vinyl,
};
const sha = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16);
const layersOf = (c: Cue) => [
  ...LINES.map((n) => c[n]),
  ...(c.sections ?? []).flatMap((x) => LINES.map((n) => x.set[n])),
];

describe('the music of the first design', () => {
  // Taken from the player as it was before the designs had a sound of their own: cues and everything it plays.
  const BEFORE = {
    plain: { cues: 'f5c38fe804afb728', events: 'c2358629406d0cdb' },
    full: { cues: 'ff5ac09b2b1d1ef8', events: '70a54fa9bf1d411e' },
  };
  const PROFILES = {
    plain: {},
    full: {
      archetype: 'storm',
      modifier: 'polyglot',
      commits: 640,
      streak: 12,
      nightPct: 30,
      pipelinePct: 75,
      reviews: 120,
      languages: ['TypeScript', 'Python', 'Go'],
    },
  };

  it('is the same, note for note', () => {
    for (const [name, p] of Object.entries(PROFILES)) {
      const cues: unknown[] = [];
      const events: unknown[] = [];
      for (const id of SLIDE_ORDER) {
        const cue = cueFor(id, p);
        cues.push(cue);
        const c = new Conductor();
        c.setCue(cue, 0);
        for (const h of planFor(id, { odoCols: 3, counts: 1, big: true, items: 6 }))
          c.hit(h.name, 0, { ...h.o, at: h.after });
        for (const h of ['tap', 'open', 'select', 'next', 'prev', 'close', 'chime']) c.hit(h, 0, { at: 3 });
        for (let t = 0; t < 16; t += 0.05) events.push(...c.plan(t + LOOKAHEAD));
      }
      expect({ cues: sha(cues), events: sha(events) }, name).toEqual(BEFORE[name as keyof typeof BEFORE]);
    }
  });
});

describe('the music of each design', () => {
  // A voice the synthesiser has: one of its tables, `ep` (played by the electric piano) or a pad that is the pair of saws.
  const VOICES = [DRUMS, NOTES, PADS, TEXTURES, IMPACTS].flatMap((table) => Object.keys(table));
  const played = (v: string) =>
    VOICES.includes(v) || ['ep', 'warm', 'strings', 'glass', 'deep', 'air', 'choir', 'boom', 'slam'].includes(v);

  it('every design that has one is here', () => {
    const dir = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', 'src', 'story', 'designs');
    const all = readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);
    expect(Object.keys(SCORES).sort()).toEqual(all.filter((d) => d !== 'classic').sort());
    for (const d of Object.keys(SCORES))
      expect(readFileSync(join(dir, d, 'index.ts'), 'utf8'), d).toMatch(/^  music,$/m);
    for (const [d, s] of Object.entries(SCORES)) {
      expect(Object.keys(s.screens).sort(), d).toEqual([...SLIDE_ORDER].sort());
      expect(Object.keys(s.trim).sort(), d).toEqual([...SLIDE_ORDER].sort());
    }
  });

  it.each(Object.entries(SCORES))('%s gives every screen a valid piece', (design, score) => {
    for (const id of SLIDE_ORDER) {
      const at = `${design} ${id}`;
      const cue = cueFor(id, { score });
      const steps = METERS[cue.meter].steps;
      for (const l of layersOf(cue))
        if (l)
          for (const p of [l.p].flat()) {
            expect(p, at).toHaveLength(steps);
            expect(p, at).not.toMatch(/[89]/);
          }
      expect(Math.abs(cue.trim), at).toBeLessThanOrEqual(15);
      const c = new Conductor();
      c.setCue(cue, 0);
      for (const h of planFor(id, { odoCols: 3, counts: 1, big: true, items: 6 }))
        c.hit(h.name, 0, { ...h.o, at: h.after });
      const evs = run(c, 0, 16);
      expect(evs.length, at).toBeGreaterThan(20);
      const keys = pcs(cue.mode, cue.root);
      for (const e of evs) {
        if (e.k === 'note') {
          expect(e.midi, at).toBeGreaterThanOrEqual(28);
          expect(e.midi, at).toBeLessThanOrEqual(100);
          expect(played(e.v), `${at} ${e.v}`).toBe(true);
          if (!cue.sections) expect(keys.has(e.midi % 12), `${at} ${e.midi}`).toBe(true);
        }
        if (e.k === 'drum' || e.k === 'pad') expect(played(e.v), `${at} ${e.v}`).toBe(true);
        if (e.k === 'tex') expect(played(e.kind), `${at} ${e.kind}`).toBe(true);
        if (e.k === 'fx' && e.kind) expect(played(e.kind), `${at} ${e.kind}`).toBe(true);
      }
    }
  });

  it('differ from each other and from the first in rhythm and instruments, and screen from screen', () => {
    const patterns = (c: Cue) => JSON.stringify(LINES.map((n) => c[n]?.p));
    const voices = (c: Cue) => JSON.stringify([...LINES.map((n) => c[n]?.voice), c.pad?.voice]);
    const all = [cueFor, ...Object.values(SCORES).map((score) => (id: string) => cueFor(id, { score }))];
    for (const id of SLIDE_ORDER) {
      expect(new Set(all.map((f) => patterns(f(id)))).size, id).toBe(all.length);
      expect(new Set(all.map((f) => voices(f(id)))).size, id).toBe(all.length);
    }
    for (const [d, score] of Object.entries(SCORES))
      expect(new Set(SLIDE_ORDER.map((id) => patterns(cueFor(id, { score })))).size, d).toBe(SLIDE_ORDER.length);
  });

  it.each(Object.entries(SCORES))('%s keeps what each screen means', (_d, score) => {
    const of = (id: string) => cueFor(id, { score });
    expect(of('chrono').bpm).toBeLessThan(of('clock').bpm);
    expect(of('open').from!).toBeLessThan(of('open').bpm);
    expect(of('commits').from!).toBeLessThan(of('commits').bpm);
    const st = cueFor('streak', { score, streak: 0 });
    expect(new Set([st.hat, st.bass, st.snare, st.arp, st.clap].map((l) => l!.from)).size).toBe(5);
    const pipes = of('pipes');
    expect(pipes.mode).toBe('phrygian');
    expect(pipes.sections![0]!.set.mode).toBe('major');
    expect(pipes.sections![0]!.hit).toBe('resolve');
    const end = effective(of('share'), 4);
    expect(end.snare).toBeUndefined();
    expect(end.hat).toBeUndefined();
    expect(end.arp!.p).toMatch(/^0\.+$/);
  });

  it('still follows the data of the year', () => {
    const score = terminal;
    expect(cueFor('commits', { score, commits: 4000 }).bpm).toBeGreaterThan(
      cueFor('commits', { score, commits: 20 }).bpm,
    );
    expect(cueFor('streak', { score, streak: 40 }).bass!.from!).toBeLessThan(
      cueFor('streak', { score, streak: 2 }).bass!.from!,
    );
    for (const v of cueFor('languages', { score, languages: ['TypeScript', 'Go'] }).arp!.voice as string[])
      expect(score.languages).toContain(v);
    const a = cueFor('archetype', { score, archetype: 'storm' });
    expect(a.root).toBe(54);
    expect(a.bpm).toBe(Math.round(128 * score.tempo));
    expect(a.lead!.voice).toBe('pulse');
    expect(a.lead!.motif).toBe(MOTIFS[8]);
    expect(cueFor('commits', { score, modifier: 'night' }).bpm).toBeLessThan(cueFor('commits', { score }).bpm);
    expect((cueFor('commits', { score, modifier: 'polyglot' }) as PlayCue).arp!.voice).toEqual([
      'beep',
      'beep',
      'beep',
    ]);
  });

  it('reaches the screens of the modules, and a design without one plays the cues as they are', () => {
    registerModules([coffee]);
    const own = cueFor('coffee');
    const played2 = cueFor('coffee', { score: arcade });
    expect(played2.bass?.voice ?? 'tri').toBe('tri');
    expect(JSON.stringify(played2)).not.toBe(JSON.stringify(own));
    registerModules([]);
    expect(cueFor('commits', { score: undefined })).toEqual(cueFor('commits'));
  });
});
