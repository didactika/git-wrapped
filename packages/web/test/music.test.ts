import { describe, expect, it } from 'vitest';
import { PATTERNS, arpKeep, chordNotes, midiHz, moodFor, scaleNote } from '../src/audio/theory';
import { SLIDES } from '@git-wrapped/core';

describe('soundtrack theory', () => {
  it('every screen has a character, and the archetype changes key, tempo and timbre', () => {
    for (const s of SLIDES) expect(moodFor(s.id).bpm, s.id).toBeGreaterThan(50);
    const a = moodFor('commits', { archetype: 'cathedral' }); const b = moodFor('commits', { archetype: 'storm' });
    expect(a.root).not.toBe(b.root); expect(a.bpm).toBeLessThan(b.bpm); expect(a.timbre).not.toBe(b.timbre);
  });
  it('night is lower and slower', () => {
    const day = moodFor('clock'); const night = moodFor('chrono'); expect(night.root).toBeLessThan(day.root); expect(night.bpm).toBeLessThan(day.bpm); expect(night.timbre).toBe('deep');
    expect(moodFor('clock', { modifier: 'night' }).bpm).toBeLessThan(day.bpm);
  });
  it('streaks build up and the close is festive', () => { expect(moodFor('streak').pulse).toBe('build'); expect(moodFor('share').energy).toBeGreaterThan(0.85); });
  it('plays consonant seventh chords inside the scale', () => {
    expect(scaleNote('major', 0, 48)).toBe(48); expect(scaleNote('major', 7, 48)).toBe(60); expect(scaleNote('major', -1, 48)).toBe(47);
    expect(chordNotes({ ...moodFor('commits'), mode: 'major', root: 48, prog: [0, 5, 3, 4] }, 0)).toEqual([48, 52, 55, 59]);
    expect(chordNotes({ ...moodFor('commits'), mode: 'major', root: 48, prog: [0, 5, 3, 4] }, 1)).toEqual([57, 60, 64, 67]);
  });
  it('arpeggios stay in range and thin out when calm', () => {
    for (const p of Object.values(PATTERNS)) { expect(p).toHaveLength(16); for (const i of p) if (i !== null) expect(i).toBeGreaterThanOrEqual(0); }
    expect(arpKeep(0.2)).toBeLessThan(arpKeep(0.9)); expect(midiHz(69)).toBe(440);
  });
});
