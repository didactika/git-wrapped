import { describe, expect, it } from 'vitest';
import { comparison } from '../../../src/features/admin/shared/stats';
import { choose } from '../../../src/features/journey/components/Compare';
import { compare, sameSpan, summarize, type YearSummary } from '../../../src/data/aggregate';

const days = (year: number, entries: [string, number][]) =>
  Object.fromEntries(entries.map(([d, n]) => [`${year}-${d}`, n]));
const y = (year: number, o: Partial<YearSummary>): YearSummary => ({
  key: String(year),
  year: String(year),
  start: `${year}-01-01`,
  end: `${year}-12-31`,
  commits: 0,
  additions: 0,
  deletions: 0,
  activeDays: 0,
  streak: 0,
  repos: 0,
  langCount: 0,
  langs: [],
  archetype: null,
  modifier: null,
  badges: 0,
  slides: 0,
  reviewsGiven: null,
  reviewsReceived: null,
  prsMerged: null,
  nightPct: 0,
  weekendPct: 0,
  peakHour: 0,
  hours: Array(24).fill(0),
  weekdays: Array(7).fill(0),
  monthly: [],
  repoList: [],
  network: null,
  days: {},
  busiest: null,
  ...o,
});

describe('a year under way is compared with the same days of another', () => {
  const past = y(2025, {
    commits: 30,
    days: days(2025, [
      ['01-02', 2],
      ['01-03', 3],
      ['03-10', 5],
      ['11-30', 20],
    ]),
  });
  const running = y(2026, {
    commits: 8,
    until: '2026-03-10',
    days: days(2026, [
      ['01-02', 4],
      ['03-10', 4],
    ]),
  });

  it('cuts the other year to the days gone by', () => {
    expect(sameSpan(past, running)).toMatchObject({
      end: '2025-03-10',
      commits: 10,
      activeDays: 3,
      streak: 2,
      busiest: { date: '2025-03-10', commits: 5 },
    });
  });
  it('compares only what can be cut', () => {
    expect(compare(past, running).map((r) => [r.id, r.a, r.b])).toEqual([
      ['commits', 10, 8],
      ['activeDays', 3, 2],
      ['streak', 2, 1],
    ]);
    expect(compare(running, past)[0]).toMatchObject({ a: 8, b: 10 });
  });
  it('compares two ended years whole', () => {
    expect(compare(past, y(2024, {})).length).toBeGreaterThan(3);
  });
  it('marks the period that has not ended', () => {
    const b = (n: number) => ({
      period: { start: `${n}-01-01`, end: `${n}-12-31`, label: String(n) },
      slides: [],
      profile: { badges: [], archetype: null, modifier: null },
      stats: {},
    });
    const file = {
      v: 1,
      id: 'a',
      name: 'A',
      current: '2026',
      bundles: { '2025': b(2025), '2026': b(2026) },
    } as unknown as Parameters<typeof summarize>[0];
    expect(summarize(file, '2026-12-29').map((x) => x.until)).toEqual([undefined, '2026-12-29']);
    expect(summarize(file, '2027-01-05').map((x) => x.until)).toEqual([undefined, undefined]);
  });
});

describe('the change of the administration', () => {
  const months = ['2025-01', '2025-06', '2025-12', '2026-01', '2026-12'];
  const range = (from: string, to: string) => ({ id: 'r', from, to });

  it('measures a stretch that is still running over its whole months and the same ones a year before', () => {
    expect(comparison(range('2026-01', '2026-12'), months, '2026-12')).toMatchObject({
      current: { from: '2026-01', to: '2026-11' },
      previous: { from: '2025-01', to: '2025-11' },
      partial: true,
    });
    expect(comparison(range('2026-01', '2026-12'), months, '2026-01')).toBeNull();
  });
  it('measures an ended stretch whole', () => {
    expect(comparison(range('2026-01', '2026-12'), months, '2027-02')).toMatchObject({
      previous: { from: '2025-01', to: '2025-12' },
      partial: false,
    });
    expect(comparison({ id: 'all', from: null, to: null }, months, '2027-02')).toBeNull();
  });
});

describe('the two sides of a comparison never show the same year', () => {
  it('takes a year that the other side does not show', () => {
    expect(choose(['2025', '2026'], 0, '2023')).toEqual(['2023', '2026']);
    expect(choose(['2025', '2026'], 1, '2023')).toEqual(['2025', '2023']);
    expect(choose(['2025', '2026'], 1, '2026')).toEqual(['2025', '2026']);
  });
  it('swaps the two when the year of the other side is chosen', () => {
    expect(choose(['2025', '2026'], 0, '2026')).toEqual(['2026', '2025']);
    expect(choose(['2025', '2026'], 1, '2025')).toEqual(['2026', '2025']);
  });
});
