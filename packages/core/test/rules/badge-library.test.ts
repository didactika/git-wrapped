import { describe, expect, it } from 'vitest';
import {
  BADGE_SHAPES,
  DEFAULT_PACK,
  MAX_IMAGES,
  MAX_IMAGE_BYTES,
  applyOps,
  applySettingsOps,
  checkImage,
  checkRules,
  computeStats,
  condProgress,
  describeCond,
  evalCond,
  evaluateProfile,
  imagesIssues,
  mergeRulePack,
  resolvePeriod,
  type Cond,
  type RulePack,
  type Stats,
} from '../../src';

const period = resolvePeriod({ mode: 'calendar-year', year: 2025 }, new Date('2026-01-10T00:00:00Z'), 'UTC');
const empty = computeStats({ commits: [], pulls: [], reviews: [], issues: [], pipelines: [] }, period, { tz: 'UTC' });
const stats = (over: Record<string, unknown> = {}): Stats => ({ ...empty, ...over }) as Stats;
const badge = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  icon: 'star',
  rarity: 1 as const,
  name: id,
  when: { metric: 'commits', gte: 10 } as Cond,
  ...over,
});
const pack = (over: Partial<RulePack> = {}): RulePack =>
  mergeRulePack(DEFAULT_PACK, { replace_defaults: true, ...over });

/** A header is all that is read of an image: its first bytes and its size. */
const uri = (type: string, bytes: number[], extra = 0) =>
  `data:image/${type};base64,${Buffer.from([...bytes, ...new Array<number>(extra).fill(0)]).toString('base64')}`;
const text = (s: string) => [...Buffer.from(s, 'latin1')];
const be32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const png = (w = 64, h = 64) => [
  0x89,
  0x50,
  0x4e,
  0x47,
  0x0d,
  0x0a,
  0x1a,
  0x0a,
  ...be32(13),
  ...text('IHDR'),
  ...be32(w),
  ...be32(h),
  8,
  6,
  0,
  0,
  0,
];
const jpeg = (w = 64, h = 48) => [
  0xff,
  0xd8,
  0xff,
  0xe0,
  0,
  4,
  0,
  0,
  0xff,
  0xc0,
  0,
  11,
  8,
  h >> 8,
  h & 255,
  w >> 8,
  w & 255,
  1,
  1,
  0x11,
  0,
];
const webpLossy = (w = 30, h = 20) => [
  ...text('RIFF'),
  0,
  0,
  0,
  0,
  ...text('WEBPVP8 '),
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0x9d,
  0x01,
  0x2a,
  w & 255,
  w >> 8,
  h & 255,
  h >> 8,
];
const webpExtended = (w = 256, h = 200) => [
  ...text('RIFF'),
  0,
  0,
  0,
  0,
  ...text('WEBPVP8X'),
  10,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  (w - 1) & 255,
  (w - 1) >> 8,
  0,
  (h - 1) & 255,
  (h - 1) >> 8,
  0,
];
const webpLossless = (w = 100, h = 90) => {
  const v = (w - 1) | ((h - 1) << 14);
  return [
    ...text('RIFF'),
    0,
    0,
    0,
    0,
    ...text('WEBPVP8L'),
    0,
    0,
    0,
    0,
    0x2f,
    v & 255,
    (v >> 8) & 255,
    (v >> 16) & 255,
    (v >>> 24) & 255,
  ];
};
const PNG = uri('png', png());

describe('own images', () => {
  it('accepts PNG, JPEG and the three kinds of WebP', () => {
    for (const u of [
      PNG,
      uri('jpeg', jpeg()),
      uri('webp', webpLossy()),
      uri('webp', webpExtended()),
      uri('webp', webpLossless()),
    ])
      expect(checkImage(u)).toMatchObject({ ok: true });
  });
  it('reads the kind from the bytes, not from what is declared', () => {
    expect(checkImage(uri('jpeg', png()))).toEqual({ ok: false, problem: 'type' });
    expect(checkImage(uri('png', text('<svg xmlns="http://www.w3.org/2000/svg"></svg>')))).toEqual({
      ok: false,
      problem: 'type',
    });
    expect(checkImage(uri('png', text('GIF89a')))).toEqual({ ok: false, problem: 'type' });
  });
  it('refuses SVG, addresses and anything that is not a base64 data URI', () => {
    for (const u of [
      'data:image/svg+xml;base64,PHN2Zz4=',
      'https://example.org/a.png',
      'data:image/png,abc',
      `${PNG}" onerror="x`,
      'javascript:alert(1)',
      5,
    ])
      expect(checkImage(u)).toEqual({ ok: false, problem: 'format' });
  });
  it('refuses one too heavy or too large', () => {
    expect(checkImage(uri('png', png(), MAX_IMAGE_BYTES))).toEqual({ ok: false, problem: 'size' });
    expect(checkImage(uri('png', png(257, 10)))).toEqual({ ok: false, problem: 'dimensions' });
    expect(checkImage(uri('jpeg', jpeg(10, 400)))).toEqual({ ok: false, problem: 'dimensions' });
    expect(checkImage(uri('webp', webpExtended(2000, 10)))).toEqual({ ok: false, problem: 'dimensions' });
    expect(checkImage(uri('jpeg', [0xff, 0xd8, 0xff, 0xd9]))).toEqual({ ok: false, problem: 'dimensions' });
  });
  it('limits their number, their ids and what they weigh together', () => {
    const many = Object.fromEntries(Array.from({ length: MAX_IMAGES + 1 }, (_, i) => [`i${i}`, PNG]));
    expect(imagesIssues(many)).toEqual([{ id: '', problem: 'count' }]);
    expect(imagesIssues({ 'Bad Id': PNG })).toEqual([{ id: 'Bad Id', problem: 'id' }]);
    const heavy = uri('png', png(), 39 * 1024);
    expect(imagesIssues(Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`i${i}`, heavy])))).toEqual([
      { id: '', problem: 'total' },
    ]);
    expect(imagesIssues(undefined)).toEqual([]);
    expect(imagesIssues([PNG])).toEqual([{ id: '', problem: 'format' }]);
  });
  it('is checked when the rules are saved', () => {
    expect(checkRules(`images: { ok: "${PNG}" }\nbadges: [{ id: a, image: ok }]`)).toEqual([]);
    expect(checkRules(`images: { bad: "data:image/svg+xml;base64,PHN2Zz4=" }`)).toEqual([
      { path: 'images.bad', code: 'rules.image.format', params: { id: 'bad' } },
    ]);
    // Only the images may take the file beyond the size of the settings.
    expect(checkRules(`badges: [{ id: a, name: "${'x'.repeat(300 * 1024)}" }]`)).toHaveLength(1);
  });
  it('is added one at a time by operations, and what no rule names is not kept', () => {
    const saved = { settings: 'title: T\n', rules: null };
    const add = applySettingsOps(saved, [
      { k: 'upsert', file: 'rules', key: 'images', id: 'logo', value: { data: PNG } },
      { k: 'upsert', file: 'rules', key: 'images', id: 'orphan', value: { data: PNG } },
      { k: 'upsert', file: 'rules', key: 'badges', id: 'a', value: { id: 'a', image: 'logo' }, replace: true },
    ]);
    expect(add.ok).toBe(true);
    const rules = add.ok ? add.files.rules! : '';
    expect(rules).toContain('logo: data:image/png;base64,');
    expect(rules).not.toContain('orphan');
    const gone = applyOps(rules, [{ k: 'drop', file: 'rules', key: 'badges', id: 'a' }], 'rules');
    expect(gone).not.toContain('images');
    const bad = applySettingsOps(saved, [
      { k: 'upsert', file: 'rules', key: 'images', id: 'x', value: { data: uri('png', text('<svg>')) } },
      { k: 'upsert', file: 'rules', key: 'badges', id: 'a', value: { id: 'a', image: 'x' } },
    ]);
    expect(bad).toMatchObject({ ok: false, error: 'invalid_settings' });
  });
  it('travel in the bundle only for the screens of that person, and an unknown id is left out', () => {
    const p = pack({
      images: { mine: PNG, hidden: PNG, never: PNG, face: PNG },
      badges: [
        badge('won', { image: 'mine' }),
        badge('secret', { image: 'hidden', secret: true, when: { metric: 'commits', gte: 99 } }),
        badge('gone', { image: 'nowhere' }),
      ],
      archetypes: [
        {
          id: 'a',
          emblem: 'compass',
          color: 'blue',
          rarity: 0,
          score: [{ metric: 'commits', weight: 1 }],
          image: 'face',
        },
      ],
    });
    const r = evaluateProfile(stats({ 'volume.commits': 50 }), p);
    expect(Object.keys(r.images ?? {}).sort()).toEqual(['face', 'mine']);
    expect(r.badges.find((b) => b.id === 'gone')).toEqual({ id: 'gone', icon: 'star', rarity: 1 });
    expect(r.archetype?.image).toBe('face');
    expect(evaluateProfile(stats({ 'volume.commits': 50 }), pack({ badges: [badge('plain')] })).images).toBeUndefined();
  });
});

describe('the look of a badge', () => {
  it('carries the shape and the colour that are known, and nothing else', () => {
    const r = evaluateProfile(
      stats({ 'volume.commits': 50 }),
      pack({ badges: [badge('a', { shape: 'shield', color: 'mint' }), badge('b', { shape: 'blob', color: 'auto' })] }),
    );
    expect(r.badges).toEqual([
      { id: 'a', icon: 'star', rarity: 1, shape: 'shield', color: 'mint' },
      { id: 'b', icon: 'star', rarity: 1 },
    ]);
    expect(BADGE_SHAPES).toHaveLength(8);
  });
});

describe('the new conditions', () => {
  const s = stats({
    'volume.commits': 40,
    'calendar.days': { '2025-03-14': 3 },
    'rhythm.weekdays': [0, 0, 0, 0, 3, 0, 0],
    'rhythm.hours': Object.assign(new Array(24).fill(0), { 23: 2, 1: 1 }),
  });
  const commits = (c: object) => ({ metric: 'commits', ...c }) as Cond;
  it('between, both ends included, with its progress', () => {
    expect(
      [
        [40, 50],
        [30, 40],
        [41, 50],
        [1, 39],
      ].map((b) => evalCond(commits({ between: b }), s)),
    ).toEqual([true, true, false, false]);
    expect(condProgress(commits({ between: [80, 90] }), s)).toMatchObject({
      ratio: 0.5,
      parts: [{ target: 80, targetMax: 90, op: 'between' }],
    });
    expect(condProgress(commits({ between: [1, 20] }), s).ratio).toBe(0.5);
    expect(describeCond(commits({ between: [1, 20] }), 'es')).toBe('Commits: entre 1 y 20');
  });
  it('not, and groups inside groups', () => {
    const c: Cond = { all: [{ any: [commits({ gte: 100 }), { weekday: 'fri' }] }, { not: commits({ gt: 100 }) }] };
    expect(evalCond(c, s)).toBe(true);
    expect(evalCond({ not: { metric: 'greenPct', gte: 1 } }, s)).toBeNull();
    expect(describeCond(c, 'en')).toBe(
      '(Commits: at least 100 or a commit on a Friday) and not met: “Commits: more than 100”',
    );
    expect(condProgress({ not: commits({ gt: 1 }) }, s)).toEqual({ ratio: 0, parts: [], known: false });
  });
  it('a date, a day of the week and a range of hours, from what the figures already keep', () => {
    expect(
      [
        { date: '03-14' },
        { date: '03-15' },
        { weekday: 'fri' },
        { weekday: 'sun' },
        { hours: [22, 2] },
        { hours: [2, 22] },
        { hours: [23, 24] },
      ].map((c) => evalCond(c as Cond, s)),
    ).toEqual([true, false, true, false, true, false, true]);
    expect(describeCond({ date: '03-14' }, 'es')).toBe('Un commit el 14 de marzo');
    expect(describeCond({ date: '02-29' }, 'en')).toBe('A commit on 29 February');
    expect(describeCond({ weekday: 'mon' }, 'es')).toBe('Un commit en lunes');
    expect(describeCond({ hours: [22, 2] }, 'en')).toBe('A commit between 22:00 and 02:00');
  });
  it('joined in one sentence, only the first piece keeps its capital, inside groups too', () => {
    const c: Cond = { all: [{ date: '02-29' }, { any: [{ hours: [3, 4] }, commits({ gte: 5 })] }] };
    expect(describeCond(c, 'es')).toBe(
      'Un commit el 29 de febrero y (un commit entre las 03:00 y las 04:00 o commits: al menos 5)',
    );
    expect(describeCond(c, 'en')).toBe(
      'A commit on 29 February and (a commit between 03:00 and 04:00 or commits: at least 5)',
    );
    expect(describeCond({ any: [{ trivia: 'sameSecond' }, { weekday: 'sun' }] }, 'es')).toBe(
      'Dos commits en el mismo segundo o un commit en domingo',
    );
  });
  it('a name that has a capital of its own keeps it wherever it is', () => {
    const c: Cond = { all: [commits({ gte: 1 }), { metric: 'prs', gte: 2 }, { metric: 'prsOpened', gte: 3 }] };
    expect(describeCond(c, 'es')).toBe(
      'Commits: al menos 1 y PR y MR fusionados: al menos 2 y PR y MR abiertos: al menos 3',
    );
    expect(describeCond(c, 'en')).toBe(
      'Commits: at least 1 and merged PRs and MRs: at least 2 and PRs and MRs opened: at least 3',
    );
  });
  it('the new metrics come from what the statistics hold', () => {
    const m = stats({
      'volume.commits': 20,
      'text.types': { fix: 0, feat: 5, docs: 1, refactor: 2, other: 12 },
      'collab.prsOpened': 4,
      'collab.prsOpenedMerged': 3,
      'delivery.avgDurationSec': 90,
      'volume.files': 70,
    });
    for (const [metric, value] of [
      ['featPct', 25],
      ['docsPct', 5],
      ['refactorPct', 10],
      ['mergedPct', 75],
      ['pipelineMinutes', 1.5],
      ['files', 70],
      ['prsOpened', 4],
    ] as const)
      expect(evalCond({ metric, eq: value }, m), metric).toBe(true);
    expect(evalCond({ metric: 'mergedPct', gte: 0 }, stats({ 'collab.prsOpened': null }))).toBeNull();
  });
  it('a condition this version does not know is left out', () => {
    expect(evalCond({ moon: 'full' } as never, s)).toBeNull();
    expect(evaluateProfile(s, pack({ badges: [badge('future', { when: { moon: 'full' } })] })).locked).toEqual([]);
  });
});

describe('years, people and the minimum of an archetype', () => {
  const s = stats({ 'volume.commits': 50, 'volume.repos': 10 });
  it('a rule counts only in its years', () => {
    const p = pack({
      badges: [
        badge('list', { years: [2025] }),
        badge('range', { years: { from: 2026 } }),
        badge('closed', { years: { from: 2024, to: 2025 } }),
      ],
    });
    const ids = (year?: number) => evaluateProfile(s, p, { year }).badges.map((b) => b.id);
    expect(ids(2025)).toEqual(['list', 'closed']);
    expect(ids(2026)).toEqual(['range']);
    expect(ids()).toEqual(['list', 'range', 'closed']);
    expect(evaluateProfile(s, p, { year: 2025 }).locked).toEqual([]);
  });
  it('a badge granted by hand goes to those listed, and nobody is told who else has it', () => {
    const p = pack({
      badges: [
        badge('mvp', { when: undefined, people: ['ana', 'bo'] }),
        badge('both', { when: { metric: 'commits', gte: 900 }, people: ['ana'] }),
      ],
    });
    expect(evaluateProfile(s, p, { personId: 'ana' }).badges.map((b) => b.id)).toEqual(['mvp', 'both']);
    const other = evaluateProfile(s, p, { personId: 'eve' });
    expect(other.badges).toEqual([]);
    expect(other.locked?.[0]).toEqual({
      id: 'mvp',
      icon: 'star',
      rarity: 1,
      condition: { es: 'La concede el equipo', en: 'The team grants it' },
    });
    expect(other.locked?.[1]?.condition?.en).toBe('Commits: at least 900 or the team grants it');
    expect(JSON.stringify(other)).not.toMatch(/ana|"bo"/);
  });
  it('an archetype is eligible from its minimum; if nobody is, the rest stands', () => {
    const arch = (id: string, over: object = {}) => ({
      id,
      emblem: 'compass',
      color: 'blue',
      rarity: 0 as const,
      score: [{ metric: 'repos', weight: 1 }],
      ...over,
    });
    const best = (list: ReturnType<typeof arch>[]) =>
      evaluateProfile(s, pack({ archetypes: list }), { year: 2025 }).archetype?.id;
    expect(
      best([
        arch('gated', { when: { metric: 'commits', gte: 100 } }),
        arch('open', { score: [{ metric: 'streak', weight: 1 }] }),
      ]),
    ).toBe('open');
    expect(
      best([
        arch('gated', { when: { metric: 'commits', gte: 10 } }),
        arch('open', { score: [{ metric: 'streak', weight: 1 }] }),
      ]),
    ).toBe('gated');
    expect(best([arch('gated', { when: { metric: 'commits', gte: 100 } })])).toBe('gated');
    expect(best([arch('old', { years: [2024] }), arch('open', { score: [{ metric: 'streak', weight: 1 }] })])).toBe(
      'open',
    );
  });
});

describe('an earlier rules file', () => {
  it('gives the same profile as before', () => {
    const old = {
      badges: [{ id: 'night-shift', icon: 'moon', rarity: 1 as const, when: { metric: 'nightPct', gte: 40 } as Cond }],
    };
    const r = evaluateProfile(
      stats({ 'volume.commits': 50, 'rhythm.nightPct': 60 }),
      mergeRulePack(DEFAULT_PACK, old),
      { year: 2025, personId: 'x' },
    );
    expect(r.badges).toContainEqual({ id: 'night-shift', icon: 'moon', rarity: 1 });
    expect(r.images).toBeUndefined();
  });
});
