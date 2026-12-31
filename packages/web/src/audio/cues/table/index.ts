import type { Cue } from '@git-wrapped/module-api/audio';
import { OPENING } from './opening';
import { RHYTHM } from './rhythm';
import { CODE } from './code';
import { PEOPLE } from './people';
import { FINALE } from './finale';

/** The 23 screens of the story, each with its own piece. */
export const CUES: Record<string, Cue> = { ...OPENING, ...RHYTHM, ...CODE, ...PEOPLE, ...FINALE };

/** Level trim of each piece in dB, measured so that all of them sound equally loud (scripts/audio/audio-report.ts prints the table to use). */
export const TRIM_DB: Record<string, number> = {
  open: 4.5,
  commits: 5,
  lines: -1,
  calendar: -10.5,
  streak: -4.5,
  biggest: -15,
  clock: -12,
  chrono: -8.5,
  words: -7.5,
  languages: 6,
  repos: 8,
  pipes: -6,
  net: -9.5,
  reviews: 9.5,
  growth: 2.5,
  archetype: -4,
  badges: -9.5,
  print: -2,
  share: -9,
};
for (const [id, c] of Object.entries(CUES)) c.trim = TRIM_DB[id] ?? 0;

/** The order of the screens in the story. */
export const SLIDE_ORDER = [
  'open',
  'commits',
  'lines',
  'calendar',
  'streak',
  'biggest',
  'clock',
  'chrono',
  'words',
  'languages',
  'repos',
  'pipes',
  'net',
  'reviews',
  'growth',
  'archetype',
  'badges',
  'print',
  'share',
] as const;
