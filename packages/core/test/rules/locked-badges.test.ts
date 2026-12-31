import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CONDITION_LANGS,
  CONDITION_TEXTS,
  DEFAULT_PACK,
  DEMO_PERSONA,
  buildBundle,
  clearExtMetrics,
  computeStats,
  describeCond,
  evaluateProfile,
  mergeRulePack,
  registerExtMetric,
  resolvePeriod,
  syntheticEvents,
  type RulePack,
  type Stats,
} from '../../src';

const period = resolvePeriod({ mode: 'calendar-year', year: 2025 }, new Date('2026-01-10T00:00:00Z'), 'UTC');
const empty = computeStats({ commits: [], pulls: [], reviews: [], issues: [], pipelines: [] }, period, { tz: 'UTC' });
const stats = (over: Record<string, unknown> = {}, trivia: Partial<Stats['trivia']> = {}): Stats =>
  ({ ...empty, ...over, trivia: { ...empty.trivia, ...trivia } }) as Stats;
const lockedIn = (s: Stats, pack: RulePack = DEFAULT_PACK) =>
  Object.fromEntries((evaluateProfile(s, pack).locked ?? []).map((b) => [b.id, b]));

afterEach(() => clearExtMetrics());

describe('the badges not earned', () => {
  it('are every badge of the pack that was not earned, in its order', () => {
    const p = evaluateProfile(stats({ 'volume.commits': 1200, 'streak.longest': 10 }, { sunday: true }), DEFAULT_PACK);
    const earned = new Set(p.badges.map((b) => b.id));
    expect(earned.has('sunday')).toBe(true);
    const ids = (p.locked ?? []).map((b) => b.id);
    expect(ids.some((id) => earned.has(id))).toBe(false);
    expect(ids).toEqual(DEFAULT_PACK.badges.map((b) => b.id).filter((id) => ids.includes(id)));
  });

  it('say the condition in words and the value reached of each number', () => {
    const all = lockedIn(
      stats({ 'volume.commits': 40, 'streak.longest': 10, 'delivery.successPct': 94.996, 'delivery.pipelines': 60 }),
    );
    expect(all['fire-streak']).toEqual({
      id: 'fire-streak',
      icon: 'flame',
      rarity: 2,
      condition: { es: 'Racha más larga: al menos 30 días', en: 'Longest streak: at least 30 days' },
      progress: [{ id: 'streak', value: 10, target: 30, op: 'gte', met: false }],
    });
    // Nearly 95 is not 95.
    expect(all['green-guardian']?.progress?.map((x) => [x.value, x.target, x.met])).toEqual([
      [94.99, 95, false],
      [60, 50, true],
    ]);
    expect(all['green-guardian']?.condition?.en).toBe('Green pipelines: at least 95 % and pipelines run: at least 50');
    expect(all.palindrome?.condition?.en).toBe('A commit at a palindrome time');
    expect(all.palindrome?.progress).toBeUndefined();
  });

  it('say of a secret one only that it is secret', () => {
    const p = evaluateProfile(
      stats({ 'volume.commits': 40 }),
      mergeRulePack(DEFAULT_PACK, {
        badges: [
          {
            id: 'hidden',
            icon: 'key',
            rarity: 'auto',
            secret: true,
            name: 'Hidden',
            description: 'What it takes',
            when: { metric: 'commits', gte: 90 },
          },
        ],
      }),
    );
    const by = Object.fromEntries((p.locked ?? []).map((b) => [b.id, b]));
    expect(by.hidden).toEqual({ id: 'hidden', icon: 'key', rarity: 1, secret: true });
    expect(by.santa).toEqual({ id: 'santa', icon: 'gift', rarity: 1, secret: true });
    expect(p.custom.hidden).toBeUndefined();
  });

  it('leave out what cannot be evaluated for lack of data', () => {
    registerExtMetric({ id: 'coffees', module: 'coffee', path: 'cups', label: 'Coffees', min: 0, max: 10 });
    const pack = mergeRulePack(DEFAULT_PACK, {
      badges: [
        { id: 'barista', icon: 'drops', rarity: 1, name: { en: 'Barista' }, when: { metric: 'coffees', gte: 5 } },
      ],
    });
    // Without the file of the module there is nothing to say; without pipelines, neither of the pipeline badge.
    expect(lockedIn(stats(), pack).barista).toBeUndefined();
    expect(
      lockedIn(stats({ 'delivery.successPct': null, 'delivery.pipelines': null }))['green-guardian'],
    ).toBeUndefined();
    const s = stats({ ext: { coffee: { cups: 2 } } });
    expect(lockedIn(s, pack).barista).toMatchObject({
      condition: { es: 'Coffees: al menos 5', en: 'Coffees: at least 5' },
      progress: [{ value: 2, target: 5 }],
    });
    // Its name travels with it, as that of an earned one does.
    expect(evaluateProfile(s, pack).custom.barista?.name).toEqual({ en: 'Barista' });
  });

  it('travel in the Wrapped of every year and keep it small', () => {
    const b = buildBundle({
      person: { id: 'x', name: 'X', login: 'demo-user' },
      events: syntheticEvents(1, DEMO_PERSONA, '2025-01-01', '2025-12-31'),
      period,
      now: new Date('2026-01-10T00:00:00Z'),
    });
    expect(b.profile.badges.length + (b.profile.locked?.length ?? 0)).toBeGreaterThan(10);
    expect(JSON.stringify(b.profile.locked).length).toBeLessThan(6000);
  });
});

describe('a condition in words', () => {
  it('groups what mixes all and any', () => {
    expect(
      describeCond(
        { all: [{ any: [{ metric: 'prs', gte: 5 }, { trivia: 'sunday' }] }, { metric: 'firstReviewHours', lt: 4 }] },
        'en',
      ),
    ).toBe('(Merged PRs and MRs: at least 5 or a commit on a Sunday) and hours to the first review: less than 4');
  });

  it('uses the texts of the badge editor of the administration', () => {
    for (const lang of CONDITION_LANGS) {
      const editor = JSON.parse(
        readFileSync(new URL(`../../../web/src/locales/admin/${lang}.json`, import.meta.url), 'utf8'),
      ) as Record<string, string>;
      const shared = Object.fromEntries(
        Object.entries(editor).filter(([k]) =>
          /^adm\.(metric|trivia|weekday|op)\.|^adm\.ed\.andJoin$|^adm\.cond\.(or|notMet|date|weekday|hours|byHand|orByHand)$/.test(
            k,
          ),
        ),
      );
      expect(CONDITION_TEXTS[lang]).toEqual(shared);
    }
  });
});
