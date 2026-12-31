import type { PlayCue } from '../design';
import { hashStr } from '../theory';
import type { MusicProfile } from './cues.types';
import { bump, clamp } from './energy';
import { LANG_VOICES, pickVoice } from './voices';

/** What the numbers of the year do to the piece of one screen. */
export function shapeByData(c: PlayCue, slide: string, p: MusicProfile): void {
  const score = p.score;
  const commits = clamp(Math.log10(Math.max(1, p.commits ?? 300)) / 4, 0, 1); // 10 commits = 0.25, 1000 = 0.75
  const streak = clamp((p.streak ?? 7) / 30, 0, 1);
  if (slide === 'commits') {
    c.bpm = Math.round(c.bpm * (0.9 + 0.3 * commits));
    if (c.from) c.from = Math.round(c.from * (0.9 + 0.3 * commits));
    bump(c, (commits - 0.6) * 0.5);
  }
  if (slide === 'streak') {
    c.bpm = Math.round(c.bpm * (0.94 + 0.14 * streak));
    bump(c, (streak - 0.25) * 0.4);
    const k = 1 - 0.5 * streak;
    for (const l of [c.hat, c.bass, c.snare, c.arp, c.clap]) if (l?.from) l.from = Math.max(1, Math.round(l.from * k));
    if (c.lead?.from) c.lead.from = Math.max(2, Math.round(c.lead.from * k));
  }
  if (slide === 'chrono' || slide === 'clock') {
    const night = clamp((p.nightPct ?? 15) / 40, 0, 1);
    c.bpm = Math.round(c.bpm * (1.05 - 0.18 * night));
    if (slide === 'chrono' && night > 0.7) c.root -= 2;
  }
  if (slide === 'languages' && p.languages?.length) {
    const list = p.languages.slice(0, 5);
    const voices = list.map((l) => pickVoice(l, score?.languages ?? LANG_VOICES));
    if (c.arp) c.arp.voice = voices.length > 1 ? voices : voices[0];
    if (c.arp && list.length) c.root += (hashStr(list[0] as string) % 5) - 2;
  }
  if (slide === 'pipes') {
    const pct = p.pipelinePct ?? 90;
    c.bpm = Math.round(c.bpm * (0.96 + 0.08 * clamp((pct - 60) / 40, 0, 1)));
    const sec = c.sections?.[0];
    if (sec && pct < 85) {
      sec.set.mode = 'mixolydian';
      sec.set.chord = 'seventh';
    }
    if (sec && pct < 70) {
      sec.set.mode = 'dorian';
      sec.hit = 'tick';
    }
  }
  if (slide === 'reviews' && (p.reviews ?? 0) > 0)
    c.bpm = Math.round(c.bpm * (0.96 + 0.1 * clamp(Math.log10(1 + (p.reviews ?? 0)) / 3, 0, 1)));
}
