import { describe, expect, it } from 'vitest';
import { BADGE_SHAPES, RULE_COLORS } from '@git-wrapped/core';
import { ICON_CATALOG, ICON_CATEGORIES } from '../../../src/features/badges/catalog';
import { MORE_ICONS } from '../../../src/features/badges/icons';
import { medal } from '../../../src/features/badges/medal';
import { SHAPE_POINTS, TINTS, clipOf } from '../../../src/features/badges/shapes';
import { FIGURE_NAMES, figureName, figureSvg } from '../../../src/story/shared/figures';
import { CONSTELLATIONS } from '../../../src/story/designs/cosmos/art/constellations';
import { ITEMS } from '../../../src/story/designs/arcade/art';
import { IC, icon } from '../../../src/story/shared/util';
import {
  badgeFromRule,
  archetypeFromRule,
  importRules,
  toRule,
  validateRule,
} from '../../../src/features/admin/studio/rules';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const luminance = (hex: string) =>
  [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i]!, 0);
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
};

describe('the library of icons', () => {
  it('has about a hundred, each with its category and search words', () => {
    expect(Object.keys(IC).length).toBeGreaterThanOrEqual(100);
    expect(ICON_CATALOG.map((e) => e.id).sort()).toEqual(Object.keys(IC).sort());
    for (const e of ICON_CATALOG) {
      expect(ICON_CATEGORIES).toContain(e.category);
      expect(e.en && e.es && e.name[0] && e.name[1], e.id).toBeTruthy();
    }
  });
  it('holds only drawings', () => {
    for (const [id, svg] of Object.entries(MORE_ICONS))
      expect(svg, id).toMatch(/^(<(path|circle|rect|line|polyline|polygon|ellipse) [^<>]*\/>)+$/);
    for (const svg of Object.values(MORE_ICONS)) expect(svg).not.toMatch(/href|url\(|\son\w+=/i);
  });
  it('draws a neutral one for an id it does not know', () => {
    expect(icon('not-an-icon')).toBe(icon('star'));
    expect(icon('constructor')).toBe(icon('star'));
  });
});

describe('the figures', () => {
  it('are about thirty, each with its constellation and its pixel item', () => {
    expect(FIGURE_NAMES).toHaveLength(30);
    expect(Object.keys(CONSTELLATIONS).sort()).toEqual([...FIGURE_NAMES].sort());
    expect(Object.keys(ITEMS).sort()).toEqual([...FIGURE_NAMES].sort());
    for (const [name, { stars, lines }] of Object.entries(CONSTELLATIONS))
      for (const [a, b] of lines) expect(stars[a] && stars[b], name).toBeTruthy();
    for (const rows of Object.values(ITEMS))
      expect(rows.every((r) => r.length === rows[0]!.length && /^[.kwympobvgdute]+$/.test(r))).toBe(true);
    expect(figureSvg('x', 'owl')).toContain('em-owl');
    expect(FIGURE_NAMES).toContain(figureName('x', 'unknown'));
  });
});

describe('the medal', () => {
  it('leaves a badge that chose nothing as the design draws it', () => {
    expect(medal(undefined, { icon: 'bolt' })).toEqual({ cls: '', attr: '', inner: icon('bolt') });
  });
  it('draws each shape, and cuts an own image to it', () => {
    for (const shape of BADGE_SHAPES) {
      expect(SHAPE_POINTS[shape].length).toBeGreaterThan(3);
      expect(medal(undefined, { icon: 'star', shape }).cls).toBe(` mdl mdl-${shape}`);
      expect(medal({ i: PNG }, { icon: 'star', shape, image: 'i' }, { alt: 'A "name"' }).inner).toContain(
        `<img class="mdl-img" src="${PNG}" alt="A &quot;name&quot;" style="clip-path:${clipOf(shape)}">`,
      );
    }
  });
  it('writes only a raster data URI', () => {
    for (const bad of ['https://example.org/a.png', 'data:image/svg+xml;base64,PHN2Zz4=', `${PNG}" onerror="alert(1)`])
      expect(medal({ i: bad }, { icon: 'star', image: 'i' }).inner).not.toContain('<img');
    expect(medal({}, { icon: 'star', image: '__proto__' }).inner).toBe(icon('star'));
  });
  it('keeps every colour legible and leaves a badge not earned grey', () => {
    for (const c of RULE_COLORS) expect(contrast(TINTS[c].fill, TINTS[c].ink), c).toBeGreaterThanOrEqual(4.5);
    expect(medal(undefined, { icon: 'star', color: 'blue' }).cls).toBe(' tint');
    expect(medal(undefined, { icon: 'star', color: 'blue' }, { locked: true })).toEqual({
      cls: '',
      attr: '',
      inner: icon('star'),
    });
  });
});

describe('the editor keeps what it does not edit', () => {
  it('a rule saved again has every new field', () => {
    const b = {
      id: 'a',
      icon: 'rocket',
      rarity: 1,
      name: { en: 'A' },
      shape: 'star',
      color: 'pink',
      image: 'logo',
      years: [2025],
      people: ['ana'],
      later: true,
    };
    expect(toRule(badgeFromRule(b))).toEqual(b);
    expect(validateRule(badgeFromRule(b))).toEqual({});
    const a = {
      id: 'b',
      emblem: 'owl',
      color: 'blue',
      rarity: 0,
      name: { en: 'B' },
      image: 'logo',
      when: { metric: 'commits', gte: 5 },
      years: { from: 2026 },
      score: [{ metric: 'repos', weight: 1 }],
    };
    expect(toRule(archetypeFromRule(a))).toEqual(a);
  });
  it('keeps the new conditions as they are', () => {
    for (const when of [
      { date: '03-14' },
      { not: { metric: 'commits', gte: 1 } },
      { metric: 'commits', between: [1, 5] },
      { all: [{ any: [{ weekday: 'mon' }] }, { hours: [1, 2] }] },
    ]) {
      expect(toRule(badgeFromRule({ id: 'a', icon: 'star', rarity: 1, name: 'A', when })).when).toEqual(when);
    }
  });
  it('imports the image a rule names', () => {
    const r = importRules(
      `images: { logo: "${PNG}" }\nbadges: [{ id: a, icon: star, rarity: 1, name: A, image: logo, when: { metric: commits, gte: 1 } }]`,
      new Set(),
    );
    expect(r.ok && r.items[0]?.image).toEqual({ id: 'logo', data: PNG });
  });
});
