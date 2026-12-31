import type { PlayCue } from '../design';
import { METERS, chordTones, scaleNote } from '../theory';
import type { Ev, HitOptions, Playing } from './conductor.types';
import { effective, subOf } from './effective';

/** Small hits that are played as notes; the others are drums. */
const NOTE_TICKS = new Set(['marimba', 'blip', 'bell', 'beep', 'pulse', 'kalimba', 'vibes', 'pizz', 'glass']);

/** What a named hit needs to write its notes. */
interface HitContext {
  cue: ReturnType<typeof effective>;
  id: number;
  t: number;
  o: HitOptions;
  vel: number;
  i: number;
  out: Ev[];
  degree: (d: number) => number;
  vo: (v: string) => string;
  tickVoice: string;
  noteTick: boolean;
}

function tick({ id, out, degree, tickVoice, noteTick }: HitContext, at: number, v: number, k: number): void {
  if (noteTick)
    out.push({
      t: at,
      k: 'note',
      id,
      v: tickVoice,
      midi: degree([0, 2, 4, 7, 9, 11, 14][k % 7] as number),
      dur: 0.08,
      vel: v * 0.9,
    });
  else out.push({ t: at, k: 'drum', id, v: tickVoice, vel: v, alt: k % 4 === 0 });
}

const HITS: Record<string, (h: HitContext) => void> = {
  impact: (h) => {
    const { cue, t, vel, out } = h;
    out.push({ t, k: 'fx', name: 'impact', dur: 1.4, vel, kind: (cue as PlayCue).sub?.impact ?? cue.kit.impact });
  },
  tick: (h) => {
    const { t, vel, i } = h;
    tick(h, t, vel * 0.6, i);
  },
  ratchet: (h) => {
    const { t, o, vel } = h;
    const n = o.n ?? 12;
    const dur = o.dur ?? 1.2;
    for (let j = 0; j < n; j++)
      tick(h, t + dur * (o.even ? j / n : Math.pow(j / n, 1.9)), (0.28 + 0.32 * (j / n)) * vel, j);
  },
  reveal: (h) => {
    const { id, t, vel, i, out, degree, vo } = h;
    [0, 2, 4].forEach((d, j) =>
      out.push({
        t: t + j * 0.075,
        k: 'note',
        id,
        v: vo('bell'),
        midi: degree(d + 7 * Math.floor(i / 3)),
        dur: 0.4,
        vel: vel * 0.6,
      }),
    );
  },
  chime: (h) => {
    const { id, t, vel, i, out, degree, vo } = h;
    out.push({
      t,
      k: 'note',
      id,
      v: vo('glass'),
      midi: degree(([0, 2, 4, 5, 7, 9][i % 6] as number) + 7 * Math.floor(i / 6)),
      dur: 0.5,
      vel: vel * 0.6,
    });
  },
  confetti: (h) => {
    const { cue, id, t, vel, out, degree, vo } = h;
    out.push({ t, k: 'drum', id, v: vo('clap'), vel: 0.9 * vel });
    out.push({ t, k: 'drum', id, v: vo('deep'), vel: 0.8 * vel });
    out.push({
      t,
      k: 'fx',
      name: 'sparkle',
      voice: (cue as PlayCue).sub?.glass,
      dur: 1.6,
      vel: 0.7 * vel,
      midi: degree(0),
    });
    for (let j = 0; j < 9; j++)
      out.push({
        t: t + 0.05 + j * 0.045,
        k: 'note',
        id,
        v: vo(j % 2 ? 'glass' : 'bell'),
        midi: degree([0, 2, 4, 7, 9, 11, 14, 16, 18][j] as number),
        dur: 0.3,
        vel: (0.35 + 0.03 * j) * vel,
      });
  },
  resolve: (h) => {
    const { cue, id, t, out, vo } = h;
    const ton = chordTones('major', 0, cue.root, 'triad');
    out.push({ t, k: 'pad', id, v: vo('strings'), midis: ton.slice(0, 4), dur: 3, vel: 0.9 });
    out.push({ t, k: 'note', id, v: vo('bell'), midi: (ton[4] as number) + 12, dur: 1.5, vel: 0.8 });
    out.push({ t, k: 'note', id, v: vo('bell'), midi: (ton[2] as number) + 12, dur: 1.5, vel: 0.6 });
    out.push({ t, k: 'fx', name: 'impact', dur: 1.2, vel: 0.5, kind: (cue as PlayCue).sub?.impact ?? 'bell' });
    out.push({
      t,
      k: 'fx',
      name: 'sparkle',
      voice: (cue as PlayCue).sub?.glass,
      dur: 1.4,
      vel: 0.6,
      midi: (ton[0] as number) + 24,
    });
  },
  finale: (h) => {
    const { cue, id, t, out, vo } = h;
    const ton = chordTones('major', 0, cue.root, 'triad');
    out.push({ t, k: 'pad', id, v: vo('strings'), midis: ton.slice(0, 4), dur: 5, vel: 1 });
    for (const [j, m] of [ton[0], ton[1], ton[2], ton[4]].entries())
      out.push({ t: t + j * 0.06, k: 'note', id, v: vo('bell'), midi: (m as number) + 12, dur: 2.5, vel: 0.65 });
    out.push({ t, k: 'fx', name: 'impact', dur: 2, vel: 0.9, kind: (cue as PlayCue).sub?.impact ?? 'boom' });
    out.push({
      t,
      k: 'fx',
      name: 'sparkle',
      voice: (cue as PlayCue).sub?.glass,
      dur: 2,
      vel: 0.7,
      midi: (ton[0] as number) + 24,
    });
  },
  tap: (h) => {
    const { id, t, out, degree, vo } = h;
    out.push({ t, k: 'note', id, v: vo('glass'), midi: degree(7), dur: 0.2, vel: 0.35 });
  },
  open: (h) => {
    const { id, t, out, degree, vo } = h;
    [0, 2, 4].forEach((d, j) =>
      out.push({ t: t + j * 0.055, k: 'note', id, v: vo('glass'), midi: degree(d), dur: 0.3, vel: 0.4 }),
    );
  },
  select: (h) => {
    const { id, t, out, degree, vo } = h;
    out.push({ t, k: 'note', id, v: vo('glass'), midi: degree(4), dur: 0.35, vel: 0.5 });
    out.push({ t: t + 0.07, k: 'note', id, v: vo('glass'), midi: degree(7), dur: 0.35, vel: 0.45 });
  },
  next: (h) => {
    const { id, t, out, degree, vo } = h;
    out.push({ t, k: 'note', id, v: vo('marimba'), midi: degree(4), dur: 0.2, vel: 0.5 });
    out.push({ t: t + 0.06, k: 'note', id, v: vo('marimba'), midi: degree(7), dur: 0.2, vel: 0.5 });
  },
  prev: (h) => {
    const { id, t, out, degree, vo } = h;
    out.push({ t, k: 'note', id, v: vo('marimba'), midi: degree(7), dur: 0.2, vel: 0.5 });
    out.push({ t: t + 0.06, k: 'note', id, v: vo('marimba'), midi: degree(4), dur: 0.2, vel: 0.5 });
  },
  close: (h) => {
    const { id, t, out, degree, vo } = h;
    [7, 4, 0].forEach((d, j) =>
      out.push({ t: t + j * 0.055, k: 'note', id, v: vo('glass'), midi: degree(d), dur: 0.3, vel: 0.4 }),
    );
  },
};

/** The events of the named hit at a time, in the key of the cue that is playing. */
export function hitEvents(c: Playing, name: string, t: number, o: HitOptions): Ev[] {
  const cue = effective(c.cue, Math.max(0, Math.floor(c.step / METERS[c.cue.meter].steps)));
  const id = c.id;
  const vel = o.vel ?? 0.8;
  const i = o.i ?? 0;
  const degree = (d: number) => {
    let n = scaleNote(cue.mode, d, cue.root + 12);
    while (n > 88) n -= 12;
    return n;
  };
  const vo = (v: string) => subOf(cue, v);
  const tickVoice = (cue as PlayCue).sub?.tick ?? cue.kit.tick;
  const noteTick = NOTE_TICKS.has(tickVoice);
  const out: Ev[] = [];
  if (Object.hasOwn(HITS, name)) HITS[name]!({ cue, id, t, o, vel, i, out, degree, vo, tickVoice, noteTick });
  return out;
}
