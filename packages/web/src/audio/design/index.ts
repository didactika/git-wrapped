/**
 * The sound of a design: data that orchestrates the piece of every screen again for the world the design draws. The cue of the
 * screen keeps what it means (its progression, how its lines come in one by one, its dynamics and its sections) and the design
 * gives it instruments, rhythm, meter, tempo, mode, space and hits. A design without a score plays the cues as they are.
 * The data of each score travels in the chunk of its design (`story/designs/<id>/music.ts`).
 */
import type { Cue, Layer, Lead, MeterName, ModeName, ChordKind, Section } from '@git-wrapped/module-api/audio';
import { METERS, parsePattern } from '../theory/theory';

/** A cue as the player takes it: `sub` names the instrument that stands for another in the named hits, and the hit kit of a design. */
export type PlayCue = Cue & { sub?: Record<string, string> };

export const LINES = ['kick', 'snare', 'clap', 'hat', 'ohat', 'shaker', 'perc', 'bass', 'arp'] as const;
export type LineName = (typeof LINES)[number];
type Pattern = string | string[];
/** The patterns a screen plays: a line that is not named is silent. */
export type Lines = Partial<Record<LineName, Pattern>>;

export interface ScreenScore extends Lines {
  meter?: MeterName; bpm?: number; mode?: ModeName; prog?: number[];
  /** A melody of this screen (the one of the archetype still wins over it). */
  motif?: Lead['motif'];
  /** What plays from the first section on (the resolved pipelines, the second half, the finale). Without it the section keeps its own lines. */
  after?: Lines;
}

export interface DesignScore {
  /** The instrument of each line. A line with no instrument here keeps the one of the cue. */
  kit: Partial<Record<LineName, { voice: string; v?: number; oct?: number; len?: number }>>;
  lead: string; pad: { voice: string; v: number } | null;
  tex?: { kind: string; v: number; from?: number };
  /** Factor on the tempo, delay of the off-beats, and modes that stand for others (the pipelines keep theirs). */
  tempo: number; swing?: number; modes?: Partial<Record<ModeName, ModeName>>; chord?: ChordKind;
  space: { room: number; hall: number; delay: number; beats: number; fb: number };
  /** Factor on the low-pass of each cue, and saturation. */
  tone: number; drive?: number;
  entry?: Cue['entry'];
  /** Sound of the big hit and of the small ones. */
  impact: string; tick: string;
  /** Instruments that stand for others: in hits, in the themes of the archetypes and in module screens. */
  sub: Record<string, string>;
  /** The instruments a programming language is given. */
  languages: string[];
  screens: Record<string, ScreenScore>;
  /** Screens that modules add, by meter. */
  other: Partial<Record<MeterName, Lines>>;
  /** Level trim of each screen in dB, measured by scripts/audio-report.mjs. */
  trim: Record<string, number>;
}

const PITCHED = new Set<LineName>(['bass', 'arp']);

function lines(base: Partial<Record<LineName, Layer | null>>, s: DesignScore, play: Lines, steps: number): Partial<Record<LineName, Layer | null>> {
  const out: Partial<Record<LineName, Layer | null>> = {};
  for (const name of LINES) {
    const p = play[name]; const was = base[name];
    if (!p) { out[name] = null; continue; }
    const fit = (x: string) => parsePattern(x, steps);
    const layer: Layer = { ...(was ?? {}), p: Array.isArray(p) ? p.map(fit) : fit(p) };
    const kit = s.kit[name];
    if (kit) { layer.voice = kit.voice; layer.v = kit.v; layer.oct = kit.oct; layer.len = kit.len ?? (PITCHED.has(name) ? was?.len : undefined); }
    for (const k of ['v', 'oct', 'len'] as const) if (layer[k] === undefined) delete layer[k];
    out[name] = layer;
  }
  return out;
}

function put(cue: Cue, set: Partial<Record<LineName, Layer | null>>): void {
  for (const [k, v] of Object.entries(set)) { if (v) (cue as unknown as Record<string, unknown>)[k] = v; else delete (cue as unknown as Record<string, unknown>)[k]; }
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
  if (s.swing) c.swing = s.swing; else delete c.swing;

  const play: Lines = own ?? s.other[c.meter] ?? s.other['4/4'] ?? {};
  put(c, lines(c, s, play, steps));

  if (c.lead) c.lead = { ...c.lead, voice: s.lead, motif: own?.motif ?? c.lead.motif };
  if (c.pad) { if (s.pad) c.pad = { ...c.pad, voice: s.pad.voice, v: s.pad.v }; else delete c.pad; }
  if (s.tex) c.tex = { ...s.tex } as Cue['tex']; else delete c.tex;

  c.space = { ...s.space };
  c.tone = Math.round(c.tone * s.tone);
  if (s.drive) c.drive = s.drive; else delete c.drive;
  if (s.entry && c.entry === 'riser') c.entry = s.entry;
  c.sub = { ...s.sub, impact: s.impact, tick: s.tick };
  c.trim = s.trim[slide] ?? c.trim;

  c.sections = c.sections?.map((sec, i): Section => {
    const set: Record<string, unknown> = { ...sec.set };
    if (set.tex !== undefined) set.tex = null;
    const after = i === 0 ? own?.after : undefined;
    if (after) Object.assign(set, lines(sec.set as Partial<Record<LineName, Layer | null>>, s, after, steps));
    else for (const name of LINES) if (set[name]) set[name] = { ...(set[name] as Layer), voice: s.kit[name]?.voice ?? (set[name] as Layer).voice };
    if (sec.set.pad) set.pad = { ...sec.set.pad, voice: s.pad?.voice ?? sec.set.pad.voice };
    if (sec.set.lead) set.lead = { ...sec.set.lead, voice: s.lead };
    if (sec.set.tone !== undefined && sec.set.tone !== null) set.tone = Math.round(sec.set.tone * s.tone);
    if (sec.set.drive !== undefined) set.drive = s.drive ?? 0;
    if (slide === 'pipes') { delete set.tone; set.drive = s.drive ?? 0; }
    return { ...sec, set: set as Section['set'] };
  });
  if (!c.sections) delete c.sections;
  return c;
}
