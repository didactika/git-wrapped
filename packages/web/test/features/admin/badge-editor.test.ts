import { describe, expect, it } from 'vitest';
import { MAX_IMAGE_BYTES, MAX_IMAGE_SIDE, byHandText, describeCond } from '@git-wrapped/core';
import { applyOps } from '../../../src/features/admin/shared/ops';
import { MAX_SOURCE_BYTES, cropSquare, encodeImage, sourceProblem } from '../../../src/features/admin/studio/picture';
import {
  badgeFromRule,
  parseRulesFile,
  saveOps,
  setExtra,
  toRule,
  validateRule,
} from '../../../src/features/admin/studio/rules';
import { ARCHETYPE_TEMPLATES, BADGE_TEMPLATES, templateDraft } from '../../../src/features/admin/studio/templates';
import { dicts } from '../../../src/app/i18n';
import { FIGURE_NAMES, figureSvg } from '../../../src/story/shared/figures';
import { medal } from '../../../src/features/badges/medal';
import { IC } from '../../../src/story/shared/util';
import { BadgeIcon } from '../../../src/ui/icons';
import { markup } from '../../../src/ui/markup';

const LANGS = ['es', 'en'];
const PNG = 'data:image/png;base64,iVBORw0KGgo=';

describe('the templates of the editor', () => {
  it('are a dozen of each kind, valid and with their texts in every language', () => {
    expect(BADGE_TEMPLATES).toHaveLength(12);
    expect(ARCHETYPE_TEMPLATES).toHaveLength(12);
    for (const [kind, list] of [
      ['badge', BADGE_TEMPLATES],
      ['archetype', ARCHETYPE_TEMPLATES],
    ] as const) {
      for (const { id } of list) {
        const d = templateDraft(kind, id, LANGS, dicts)!;
        for (const l of LANGS) {
          expect(d.name[l], id).toBeTruthy();
          expect(d.description[l], id).toBeTruthy();
        }
        // The one granted by hand asks for its people before it can be saved, and for nothing else.
        expect(Object.keys(validateRule({ ...d, id })), id).toEqual(id === 'team-choice' ? ['people'] : []);
      }
    }
  });
});

describe('saving', () => {
  it('writes a new picture and the rule that names it in one batch', () => {
    const d = setExtra({ ...templateDraft('badge', 'marathon', LANGS, dicts)!, id: 'mine' }, 'image', 'img-new');
    const text = applyOps(null, saveOps(d, { 'img-new': PNG, 'img-dropped': PNG }), 'rules');
    const read = parseRulesFile(text);
    expect(read.ok && read.file.images).toEqual({ 'img-new': PNG });
    expect(read.ok && read.file.badges[0]!.image).toBe('img-new');
  });
  it('loses nothing of a rule with groups, negation and fields the form does not have', () => {
    const rule = {
      id: 'a',
      icon: 'star',
      rarity: 2,
      name: { en: 'A' },
      later: { kept: true },
      when: {
        any: [
          { not: { metric: 'commits', between: [1, 5] } },
          { not: { all: [{ date: '02-29' }, { hours: [22, 24] }, { weekday: 'fri' }] } },
        ],
      },
    };
    expect(toRule(badgeFromRule(rule))).toEqual(rule);
    expect(toRule(setExtra(setExtra(badgeFromRule(rule), 'color', 'pink'), 'color', undefined))).toEqual(rule);
  });
});

describe('conditions as the administrator reads them', () => {
  const when = {
    all: [
      { metric: 'streak', gte: 14 },
      { any: [{ metric: 'nightPct', between: [10, 20] as [number, number] }, { not: { metric: 'commits', lt: 1 } }] },
    ],
  };
  it('are words, with no signs', () => {
    expect(describeCond(when, 'es')).toBe(
      'Racha más larga: al menos 14 días y (commits entre 21:00 y 05:00: entre 10 y 20 % o no se cumple: «Commits: menos de 1»)',
    );
    expect(describeCond({ metric: 'streak', eq: 1 }, 'en')).toBe('Longest streak: exactly 1 day');
    expect(byHandText(undefined, true).en).toBe('The team grants it');
    for (const lang of ['es', 'en'] as const) expect(describeCond(when, lang)).not.toMatch(/[≥≤+<>=]/);
  });
});

describe('the own image', () => {
  it('refuses what is not a raster of a sensible size', () => {
    expect(sourceProblem({ name: 'a.svg', type: 'image/svg+xml', size: 10 })).toBe('svg');
    expect(sourceProblem({ name: 'a.SVG', type: '', size: 10 })).toBe('svg');
    expect(sourceProblem({ name: 'a.pdf', type: 'application/pdf', size: 10 })).toBe('type');
    expect(sourceProblem({ name: 'a.jpg', type: 'image/jpeg', size: MAX_SOURCE_BYTES + 1 })).toBe('big');
    expect(sourceProblem({ name: 'a.jpg', type: 'image/jpeg', size: 10 })).toBeNull();
  });
  it('takes a square inside the picture', () => {
    expect(cropSquare(400, 200, { zoom: 1, x: 0.5, y: 0.5 })).toEqual({ sx: 100, sy: 0, side: 200 });
    expect(cropSquare(400, 200, { zoom: 2, x: 1, y: 2 })).toEqual({ sx: 300, sy: 100, side: 100 });
  });
  /** The header a picture of 64 × 64 pixels starts with, and as much after it as asked. */
  const uri = (type: string, bytes: number) => {
    const head =
      type === 'image/webp'
        ? [...Buffer.from('RIFF0000WEBPVP8 '), 0, 0, 0, 0, 0, 0, 0, 0x9d, 0x01, 0x2a, 64, 0, 64, 0]
        : [
            0x89,
            0x50,
            0x4e,
            0x47,
            0x0d,
            0x0a,
            0x1a,
            0x0a,
            0,
            0,
            0,
            13,
            ...Buffer.from('IHDR'),
            0,
            0,
            0,
            64,
            0,
            0,
            0,
            64,
          ];
    return `data:${type};base64,${Buffer.concat([Buffer.from(head), Buffer.alloc(bytes)]).toString('base64')}`;
  };
  it('lowers the quality, then the size, until it is under the limit', () => {
    const asked: number[] = [];
    const out = encodeImage((size, type) => {
      asked.push(size);
      return uri(type, size > 144 ? MAX_IMAGE_BYTES + 1 : 100);
    }, 4000);
    expect(out).toContain('data:image/webp');
    expect(Math.max(...asked)).toBe(MAX_IMAGE_SIDE);
    expect(asked.at(-1)).toBe(144);
    // A browser with no WebP writes PNG.
    expect(encodeImage(() => uri('image/png', 100), 50)).toContain('data:image/png');
    expect(encodeImage((_, type) => uri(type, MAX_IMAGE_BYTES + 1))).toBeNull();
  });
});

describe('the icons of the editor', () => {
  it('draw every element of each of the icons of the library', () => {
    for (const [id, svg] of Object.entries(IC)) {
      const drawn = (BadgeIcon({ shapes: svg }).props.children as unknown[]).length;
      expect(drawn, id).toBe(svg.match(/<[a-z]/g)!.length);
    }
  });
});

describe('the drawings made as elements', () => {
  type V = { type: string; props: { children?: V[] } & Record<string, unknown> };
  const count = (list: V[]): number => list.reduce((n, v) => n + 1 + count(v.props.children ?? []), 0);
  const tags = (svg: string) => svg.match(/<[a-z]/gi)!.length;
  it('hold every element of each figure and of each shape', () => {
    for (const name of FIGURE_NAMES)
      expect(count(markup(figureSvg(name, name)) as unknown as V[]), name).toBe(tags(figureSvg(name, name)));
    for (const shape of ['hexagon', 'medal', 'patch'] as const) {
      const { inner } = medal({ i: PNG }, { icon: 'star', shape, image: 'i' }, { alt: 'A "name"' });
      const drawn = markup(inner) as unknown as V[];
      expect(count(drawn)).toBe(tags(inner));
      expect(drawn.at(-1)!.props.alt).toBe('A "name"');
    }
  });
  it('make no handler, no address and no other tag', () => {
    const drawn = markup(
      '<svg onload="x()"><a href="https://example.org"></a><script></script><img src="https://example.org/a.png" onerror="x()"></svg>',
    ) as unknown as V[];
    expect(count(drawn)).toBe(2);
    expect(JSON.stringify(drawn)).not.toMatch(/onload|onerror|href|example|script/);
  });
});
