import { describe, expect, it } from 'vitest';
import {
  allRepos,
  change,
  compare,
  languageSeries,
  monthSeries,
  repoByYear,
  sumSeries,
  summarize,
  type YearSummary,
} from '../../src/data/aggregate';

const y = (key: string, o: Partial<YearSummary>): YearSummary => ({
  key,
  year: key,
  start: `${key}-01-01`,
  end: `${key}-12-31`,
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
const list = [
  y('2024', {
    commits: 100,
    langs: [
      { name: 'PHP', pct: 80, lines: 0 },
      { name: 'JS', pct: 20, lines: 0 },
    ],
    monthly: [
      { month: '2024-01', commits: 5 },
      { month: '2024-02', commits: 7 },
    ],
    hours: Array(24).fill(1),
    repoList: [
      { name: 'a', commits: 60, additions: 1 },
      { name: 'b', commits: 40, additions: 1 },
    ],
  }),
  y('2025', {
    commits: 150,
    langs: [
      { name: 'PHP', pct: 50, lines: 0 },
      { name: 'Go', pct: 30, lines: 0 },
      { name: 'JS', pct: 20, lines: 0 },
    ],
    monthly: [{ month: '2025-01', commits: 9 }],
    hours: Array(24).fill(2),
    repoList: [{ name: 'a', commits: 150, additions: 1 }],
  }),
];

describe('statistics across years', () => {
  it('measures change, with no percentage from zero', () => {
    expect(change(100, 150)).toEqual({ abs: 50, pct: 50 });
    expect(change(0, 3)).toEqual({ abs: 3, pct: null });
    expect(change(10, 5)).toEqual({ abs: -5, pct: -50 });
  });
  it('joins the months of the chosen years in time order', () => {
    expect(monthSeries(list, new Set(['2025', '2024'])).map((m) => m.month)).toEqual(['2024-01', '2024-02', '2025-01']);
    expect(monthSeries(list, new Set(['2025']))).toHaveLength(1);
  });
  it('sums hours of the chosen years only', () => {
    expect(sumSeries(list, new Set(['2024', '2025']), 'hours')[3]).toBe(3);
    expect(sumSeries(list, new Set(['2025']), 'hours')[3]).toBe(2);
  });
  it('groups the less used languages and keeps every row at 100', () => {
    const s = languageSeries(list, 2);
    expect(s.names).toEqual(['PHP', 'JS', 'Other']);
    for (const r of s.rows) expect(Object.values(r.shares).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 5);
  });
  it('filters by repository', () => {
    expect(allRepos(list)[0]).toEqual({ name: 'a', commits: 210 });
    expect(repoByYear(list, new Set(['b']))).toEqual({ '2024': 40, '2025': 0 });
  });
  it('compares two years side by side', () => {
    const c = compare(list[0] as YearSummary, list[1] as YearSummary);
    expect(c[0]).toEqual({ id: 'commits', a: 100, b: 150, ch: { abs: 50, pct: 50 } });
  });
});

describe('the year under way', () => {
  const b = (year: number) => ({
    period: { start: `${year}-01-01`, end: `${year}-12-31`, label: String(year) },
    stats: {
      'volume.commits': 1,
      'rhythm.hourHistogram': [],
      'rhythm.weekdayHistogram': [],
      ext: {},
      repoList: [],
      langList: [],
    },
    profile: { badges: [] },
    slides: [],
  });
  const file = (current: string) =>
    ({
      v: 1,
      id: 'a',
      name: 'A',
      current,
      bundles: { '2027': b(2027), '2025': b(2025), '2026': b(2026) },
    }) as unknown as Parameters<typeof summarize>[0];
  it('is marked, so that it is not compared on its own with a whole year', () => {
    expect(summarize(file('2026')).map((x) => [x.year, !!x.running])).toEqual([
      ['2025', false],
      ['2026', false],
      ['2027', true],
    ]);
    expect(summarize(file('2027')).some((x) => x.running)).toBe(false);
  });
});
