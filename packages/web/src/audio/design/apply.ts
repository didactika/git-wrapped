import type { Cue, Layer, Section } from '@git-wrapped/module-api/audio';
import { METERS } from '../theory';
import type { DesignScore, Lines, PlayCue } from './design.types';
import { LINES, type LineName } from './line-names';
import { lines } from './lines';

function put(cue: Cue, set: Partial<Record<LineName, Layer | null>>): void {
  for (const [k, v] of Object.entries(set)) {
    if (v) (cue as unknown as Record<string, unknown>)[k] = v;
    else delete (cue as unknown as Record<string, unknown>)[k];
  }
}

/** Orchestrates a copy of the cue of a screen with the score of a design. It changes the cue it is given and returns it. */
export function applyScore(c: PlayCue, s: DesignScore, slide: string): PlayCue {
  const own = Object.hasOwn(s.screens, slide) ? s.screens[slide] : undefined;
  if (own?.meter) c.meter = own.meter;
  const steps = METERS[c.meter].steps;
  const bpm = own?.bpm ?? Math.round(c.bpm * s.tempo);
  if (c.from) c.from = Math.round(c.from * (bpm / c.bpm));
  c.bpm = bpm;
  // The pipelines go from phrygian to major: that is what they tell, in every design.
  if (slide !== 'pipes') c.mode = own?.mode ?? s.modes?.[c.mode] ?? c.mode;
  if (own?.prog) c.prog = [...own.prog];
  if (s.chord && c.chord !== 'power') c.chord = s.chord;
  if (s.swing) c.swing = s.swing;
  else delete c.swing;

  const play: Lines = own ?? s.other[c.meter] ?? s.other['4/4'] ?? {};
  put(c, lines(c, s, play, steps));

  if (c.lead) c.lead = { ...c.lead, voice: s.lead, motif: own?.motif ?? c.lead.motif };
  if (c.pad) {
    if (s.pad) c.pad = { ...c.pad, voice: s.pad.voice, v: s.pad.v };
    else delete c.pad;
  }
  if (s.tex) c.tex = { ...s.tex } as Cue['tex'];
  else delete c.tex;

  c.space = { ...s.space };
  c.tone = Math.round(c.tone * s.tone);
  if (s.drive) c.drive = s.drive;
  else delete c.drive;
  if (s.entry && c.entry === 'riser') c.entry = s.entry;
  c.sub = { ...s.sub, impact: s.impact, tick: s.tick };
  c.trim = s.trim[slide] ?? c.trim;

  c.sections = c.sections?.map((sec, i): Section => {
    const set: Record<string, unknown> = { ...sec.set };
    if (set.tex !== undefined) set.tex = null;
    const after = i === 0 ? own?.after : undefined;
    if (after) Object.assign(set, lines(sec.set as Partial<Record<LineName, Layer | null>>, s, after, steps));
    else
      for (const name of LINES)
        if (set[name]) set[name] = { ...(set[name] as Layer), voice: s.kit[name]?.voice ?? (set[name] as Layer).voice };
    if (sec.set.pad) set.pad = { ...sec.set.pad, voice: s.pad?.voice ?? sec.set.pad.voice };
    if (sec.set.lead) set.lead = { ...sec.set.lead, voice: s.lead };
    if (sec.set.tone !== undefined && sec.set.tone !== null) set.tone = Math.round(sec.set.tone * s.tone);
    if (sec.set.drive !== undefined) set.drive = s.drive ?? 0;
    if (slide === 'pipes') {
      delete set.tone;
      set.drive = s.drive ?? 0;
    }
    return { ...sec, set: set as Section['set'] };
  });
  if (!c.sections) delete c.sections;
  return c;
}
