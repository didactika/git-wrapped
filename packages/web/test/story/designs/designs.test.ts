/** The designs: each one draws every screen, and which one a year wears never changes once dealt. */
import { BUILT_IN_DESIGNS, createT, dealDesign, designsFor, FIRST_DESIGN, type DesignRef } from '@git-wrapped/core';
import { describe, expect, it } from 'vitest';
import { DESIGNS, loadDesign, lookOf, type Palette } from '../../../src/story/designs';
import { SCREENS } from '../../../src/story/screens';
import { figures } from '../../../src/story/shared/ctx';
import { badgeCells, collaborators } from '../../../src/story/screens/parts';

const ids = (c: DesignRef[], seed: string, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => dealDesign(from + i, c, seed).id);
const many: DesignRef[] = ['classic', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, since: 0, palettes: 2 }));

describe('the folders of the designs', () => {
  it('each one has its name, its palettes and a drawing of every screen', async () => {
    for (const d of DESIGNS) {
      const m = await loadDesign(d.id);
      expect(Object.keys(m.screens).sort(), d.id).toEqual(SCREENS.map((s) => s.id).sort());
      expect(d.name.es && d.name.en && d.palettes.length >= 2 && d.palettes.length <= 3, d.id).toBeTruthy();
      expect(Object.keys(m.texts.es).sort(), d.id).toEqual(Object.keys(m.texts.en).sort());
    }
    expect(DESIGNS.map((d) => d.id)).toContain(FIRST_DESIGN);
  });
  it('an order of its own names every screen once, opens with the opening, closes with sharing and names its acts', async () => {
    for (const d of DESIGNS) {
      const m = await loadDesign(d.id);
      if (!m.acts) continue;
      const order = m.acts.flatMap((a) => a.screens);
      expect([...order].sort(), d.id).toEqual(SCREENS.map((s) => s.id).sort());
      expect([order[0], order.at(-1)], d.id).toEqual(['open', 'share']);
      for (const a of m.acts)
        if (typeof a.act === 'string')
          for (const l of ['es', 'en'] as const)
            expect(m.texts[l][`act.${a.act}`], `${d.id} ${l} ${a.act}`).toBeTruthy();
    }
  });
  it('a year the site says nothing of wears the first one', () => {
    expect(lookOf(2026, undefined).meta.id).toBe(FIRST_DESIGN);
    expect(lookOf(2026, { 2026: { id: 'gone', palette: 1 } }).meta.id).toBe(FIRST_DESIGN);
  });
});

describe('the deal', () => {
  it('hands out ten different designs in any ten years in a row that hold 2026, on both sides of it', () => {
    const ten: DesignRef[] = ['classic', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].map((id) => ({
      id,
      since: 0,
      palettes: 2,
    }));
    for (const seed of ['a', 'b', 'c', 'org/site', 'group/sub/site']) {
      for (let from = 2017; from <= 2026; from++)
        expect(new Set(ids(ten, seed, from, from + 9)).size, `${seed} ${from}`).toBe(10);
      // Recording what was dealt changes nothing, however the years are built.
      const all = designsFor([2022, 2023, 2024, 2025, 2026, 2027], { catalogue: ten, seed });
      for (const y of Object.keys(all))
        expect(designsFor([Number(y)], { catalogue: ten, seed, recorded: all })[y]).toEqual(all[y]);
      expect(designsFor([2025], { catalogue: ten, seed })['2025']).toEqual(all['2025']);
    }
  });
  it('saving what each year wears changes no year, the earlier ones and their palettes included', () => {
    for (const seed of ['a', 'org/site']) {
      const years = [2019, 2021, 2024, 2025, 2026, 2027, 2040];
      const before = designsFor(years, { catalogue: many, seed });
      expect(designsFor(years, { catalogue: many, seed, configured: before })).toEqual(before);
      // And with only some of them saved.
      expect(
        designsFor(years, { catalogue: many, seed, configured: { 2021: before['2021']!, 2040: before['2040']! } }),
      ).toEqual(before);
    }
  });
  it('gives 2026 the first design and its first palette, whatever the seed', () => {
    for (const seed of ['a', 'org/site'])
      expect(dealDesign(2026, many, seed)).toEqual({ id: FIRST_DESIGN, palette: 0 });
  });
  it('hands out every design before repeating and never one of the last three', () => {
    for (const seed of ['a', 'b', 'org/site']) {
      const run = ids(many, seed, 2026, 2045);
      expect(new Set(run.slice(0, 6)).size).toBe(6);
      for (let i = 3; i < run.length; i++) expect(run.slice(i - 3, i), `${seed} ${i}`).not.toContain(run[i]);
    }
  });
  it('a design added later moves no year before its first one', () => {
    const later = [...many, { id: 'z', since: 2031, palettes: 1 }];
    for (const seed of ['a', 'org/site']) expect(ids(later, seed, 2015, 2030)).toEqual(ids(many, seed, 2015, 2030));
  });
  it('is frozen: the years already dealt stay as they are', () => {
    expect(ids(many, 'org/site', 2020, 2033)).toMatchSnapshot();
    expect(ids(BUILT_IN_DESIGNS, 'org/site', 2020, 2030).every((id) => id === FIRST_DESIGN)).toBe(true);
  });
  it('what is configured wins over what is recorded, and that over the deal', () => {
    const o = {
      catalogue: many,
      seed: 'a',
      recorded: { 2027: { id: 'c', palette: 1 }, 2028: { id: 'd', palette: 1 } },
      configured: { 2028: 'e' },
    };
    const got = designsFor([2027, 2028], o);
    expect(got['2027']).toEqual({ id: 'c', palette: 1 });
    expect(got['2028']).toEqual({ id: 'e', palette: 0 });
    expect(designsFor([2028], { ...o, configured: { 2028: { id: 'e', palette: 1 } } })['2028']).toEqual({
      id: 'e',
      palette: 1,
    });
    // Naming the design a year would be dealt anyway keeps its palette.
    const dealt = dealDesign(2030, many, 'a');
    expect(designsFor([2030], { catalogue: many, seed: 'a', configured: { 2030: dealt.id } })['2030']).toEqual(dealt);
  });
});

describe('how near each collaborator is', () => {
  const net = (...counts: number[]) =>
    collaborators({ s: { 'collab.network': counts.map((count, i) => ({ login: `p${i}`, count })) } } as never).map(
      (n) => n.closeness,
    );
  const falls = (c: number[]) => c.every((v, i) => !i || v < c[i - 1]!);
  it('runs from 1, the first, to about 0.12, the last, by share and rank', () => {
    const c = net(80, 53, 40, 22, 9, 4);
    expect(c[0]).toBe(1);
    expect(c.at(-1)).toBeCloseTo(0.12);
    expect(falls(c)).toBe(true);
    expect(c[0]! - c[1]!).toBeGreaterThan(0.2);
  });
  it('is never the same for two people, with equal counts too', () => {
    for (const c of [net(4, 4, 4), net(9, 9, 1, 1), net(9, 1, 1)]) {
      expect(c[0]).toBe(1);
      expect(c.at(-1)).toBeCloseTo(0.12);
      expect(falls(c)).toBe(true);
    }
  });
  it('holds with one or two people', () => {
    expect(net()).toEqual([]);
    expect(net(3)).toEqual([1]);
    for (const c of [net(5, 5), net(80, 53)]) expect(c.map((v) => v.toFixed(2))).toEqual(['1.00', '0.12']);
  });
});

it('the story groups every number as the rest of the site, in texts too, and still picks the plural', () => {
  const t = createT({ es: { u_one: '{n} commit', u_other: '{n} commits, {v} %' } }, 'es', 'es');
  const f = figures('es', t);
  expect(f.n(1542)).toBe('1.542');
  expect(f.d(1542.25)).toBe('1.542,3');
  expect(f.t('u', { n: 1542, v: '12' })).toBe('1.542 commits, 12 %');
  expect(f.t('u', { n: 1 })).toBe('1 commit');
});

const lum = (hex: string): number =>
  [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i]!, 0);
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

it('every text has AA contrast on its ground in every palette of every design', () => {
  // The pairs the screens use: white and the light colours on the grounds for white text, ink and the deep colour on the light ones.
  const pairs: [keyof Palette, keyof Palette][] = [
    ['white', 'blue'],
    ['white', 'violet'],
    ['white', 'ink'],
    ['lemon', 'blue'],
    ['lemon', 'violet'],
    ['lemon', 'ink'],
    ['mint', 'ink'],
    ['pink', 'ink'],
    ['orange', 'ink'],
    ['ink', 'white'],
    ['ink', 'orange'],
    ['ink', 'lemon'],
    ['ink', 'pink'],
    ['ink', 'mint'],
    ['blue', 'white'],
    ['blue', 'lemon'],
  ];
  for (const d of DESIGNS)
    for (const [n, c] of d.palettes.entries()) {
      const of = `${d.id} ${n}`;
      for (const [fg, bg] of pairs) expect(contrast(c[fg], c[bg]), `${of}: ${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      // The deep colour on pink and mint only draws large text and shapes (AA asks 3:1 for them).
      for (const bg of ['pink', 'mint'] as const)
        expect(contrast(c.blue, c[bg]), `${of}: blue on ${bg}`).toBeGreaterThanOrEqual(3);
      // The number of the year on the banner.
      for (const fg of ['lemon', 'pink', 'mint'] as const)
        for (const bg of ['ink', 'blue', 'violet'] as const)
          expect(contrast(c[fg], c[bg]), `${of}: ${fg} on ${bg}`).toBeGreaterThanOrEqual(3);
    }
});

it('a secret badge not earned is never named', () => {
  const x = {
    t: (k: string) => k,
    locale: 'en',
    b: { profile: { badges: [], locked: [{ id: 'hidden-one', icon: 'star', rarity: 3, secret: true }] } },
  } as never;
  const cell = badgeCells(x).cells.join('');
  expect(cell).toContain('d.badge.secret');
  expect(cell).toContain('title="d.badge.secret"');
  expect(cell).not.toContain('badge.hidden-one</span>');
  expect(cell).not.toContain('title="hidden-one');
});
