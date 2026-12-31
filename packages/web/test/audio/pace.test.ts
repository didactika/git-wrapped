import { describe, expect, it } from 'vitest';
import { SLIDE_ORDER, cueFor } from '../../src/audio/cues';
import { Conductor, LOOKAHEAD } from '../../src/audio/engine/conductor';
import { METERS } from '../../src/audio/theory';
import { entryMs, slideMs } from '../../src/story/engine/timing';

describe('the time of each screen', () => {
  it('is the configured one for a normal screen, and proportional for a longer one', () => {
    expect(slideMs(undefined)).toBe(10000);
    expect(slideMs(6500, 4)).toBe(4000);
    expect(slideMs(9100, 10)).toBe(14000);
    expect(slideMs(undefined, 30)).toBe(30000);
  });
  it('starts when the last animation that ends has ended', () => {
    const anim = (endTime: number) => ({ effect: { getComputedTiming: () => ({ endTime }) } });
    const slide = (...ends: number[]) => ({ getAnimations: () => ends.map(anim) }) as unknown as Element;
    expect(entryMs(slide(850, Infinity, 1900))).toBe(1900);
    expect(entryMs(slide(60000))).toBe(4000);
    expect(entryMs(slide())).toBe(0);
  });
});

describe('the soundtrack under the longest screen', () => {
  it('keeps playing for as long as a screen can stay, without a gap', () => {
    // 30 s of a normal screen, in proportion for the longest ones, and its entrance.
    const seconds = slideMs(9000, 30) / 1000 + 4;
    for (const id of SLIDE_ORDER) {
      const cue = cueFor(id);
      const c = new Conductor();
      c.setCue(cue, 0);
      const times: number[] = [];
      for (let t = 0; t < seconds; t += 0.05)
        for (const e of c.plan(t + LOOKAHEAD)) if (e.k === 'note' || e.k === 'drum' || e.k === 'pad') times.push(e.t);
      const bar = (60 / cue.bpm) * (METERS[cue.meter].steps / 4);
      times.sort((a, b) => a - b);
      times.push(seconds);
      const gap = Math.max(...times.map((t, i) => t - (times[i - 1] ?? 0)));
      expect(gap, id).toBeLessThan(bar * 2);
    }
  });
});
