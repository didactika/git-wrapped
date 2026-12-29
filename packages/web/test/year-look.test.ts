import { describe, expect, it } from 'vitest';
import { slideGround, slideLayout, yearLook, yearOrder, type Palette, type YearLook } from '../src/look/year';

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const YEARS = range(2015, 2050);
const lum = (hex: string): number => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i]!, 0);
const contrast = (a: string, b: string): number => { const [hi, lo] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number]; return (hi + 0.05) / (lo + 0.05); };
const TRAITS = ['palette', 'lettering', 'background', 'transition', 'motion'] as const;

describe('the look of a year', () => {
  it('two years in a row differ in every trait, from 2015 to 2050', () => {
    for (const y of range(2015, 2049)) for (const t of TRAITS) expect(yearLook(y + 1)[t], `${t} of ${y} and ${y + 1}`).not.toEqual(yearLook(y)[t]);
  });
  it('no whole look comes back in that time, and any ten years in a row have ten palettes', () => {
    expect(new Set(YEARS.map((y) => JSON.stringify({ ...yearLook(y), year: 0 }))).size).toBe(YEARS.length);
    for (const y of range(2015, 2040)) expect(new Set(range(y, y + 9).map((n) => yearLook(n).palette.blue)).size).toBe(10);
  });
  it('every text has AA contrast on its ground in every year', () => {
    // The pairs the screens use: white and the light colours on the grounds for white text, ink and the deep colour on the light ones.
    const pairs: [keyof Palette, keyof Palette][] = [
      ['white', 'blue'], ['white', 'violet'], ['white', 'ink'], ['lemon', 'blue'], ['lemon', 'violet'], ['lemon', 'ink'], ['mint', 'ink'], ['pink', 'ink'], ['orange', 'ink'],
      ['ink', 'white'], ['ink', 'orange'], ['ink', 'lemon'], ['ink', 'pink'], ['ink', 'mint'], ['blue', 'white'], ['blue', 'lemon'],
    ];
    for (const y of YEARS) {
      const c = yearLook(y).palette;
      for (const [fg, bg] of pairs) expect(contrast(c[fg], c[bg]), `${y}: ${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      // The deep colour on pink and mint only draws large text and shapes (AA asks 3:1 for them).
      for (const bg of ['pink', 'mint'] as const) expect(contrast(c.blue, c[bg]), `${y}: blue on ${bg}`).toBeGreaterThanOrEqual(3);
      // The number of the year on the banner.
      for (const fg of ['lemon', 'pink', 'mint'] as const) for (const bg of ['ink', 'blue', 'violet'] as const) expect(contrast(c[fg], c[bg]), `${y}: ${fg} on ${bg}`).toBeGreaterThanOrEqual(3);
    }
  });
  it('is fixed for ever: the looks of the years do not change', () => {
    const short = (l: YearLook) => `${l.year} ${l.palette.blue} ${l.lettering} ${l.background} ${l.transition} ${l.motion}`;
    expect(range(2005, 2045).map((y) => short(yearLook(y)))).toMatchSnapshot();
  });
});

describe('the order of the screens of a year', () => {
  const screens = [
    ['open', 0], ['commits', 0], ['lines', 0], ['calendar', 0], ['team-map', 0], ['clock', 1], ['words', 1], ['languages', 2], ['repos', 2],
    ['net', 4], ['reviews', 4], ['growth', 5], ['archetype', 5], ['badges', 5], ['share', 5],
  ].map(([id, act]) => ({ id: id as string, act: act as number }));
  const order = (y: number) => yearOrder(screens, y, (id) => id !== 'team-map').map((s) => s.id);

  it('keeps every screen, opens first, closes in the same order and leaves those of modules in their place', () => {
    for (const y of YEARS) {
      const got = order(y);
      expect([...got].sort()).toEqual(screens.map((s) => s.id).sort());
      expect(got[0]).toBe('open');
      expect(got.slice(-4)).toEqual(['growth', 'archetype', 'badges', 'share']);
      expect(got.indexOf('team-map')).toBe(4);
    }
  });
  it('changes from one year to the next', () => {
    for (const y of range(2015, 2049)) expect(order(y + 1)).not.toEqual(order(y));
  });
});

describe('the compositions and grounds of a year', () => {
  const ids = ['open', 'commits', 'calendar', 'archetype', 'languages', 'repos', 'share'];
  const relit = ['calendar', 'growth', 'archetype', 'pipes', 'biggest', 'chrono', 'print'];
  it('every screen with compositions takes all three and never that of the year before', () => {
    for (const id of ids) {
      expect(slideLayout(id, 2026)).toBe(0);
      expect(new Set(YEARS.map((y) => slideLayout(id, y))).size).toBe(3);
      for (const y of range(2015, 2049)) expect(slideLayout(id, y + 1), `${id} ${y}`).not.toBe(slideLayout(id, y));
    }
  });
  it('two years in a row share no dark screen, and each year has a few', () => {
    for (const y of YEARS) {
      const dark = relit.filter((id) => !slideGround(id, y));
      expect(dark.length).toBeGreaterThanOrEqual(2);
      expect(dark.length).toBeLessThanOrEqual(3);
      expect(dark.filter((id) => !slideGround(id, y + 1))).toEqual([]);
    }
  });
  it('the grounds keep their contrast in every year', () => {
    for (const y of YEARS) for (const id of relit) {
      const g = slideGround(id, y);
      if (!g) continue;
      const c = yearLook(y).palette; const at = (i: number) => c[g[i] as keyof Palette];
      expect(contrast(at(1), at(0)), `${y} ${id} text`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(at(2), at(0)), `${y} ${id} accent`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
