import { describe, expect, it } from 'vitest';
import {
  checkConfig,
  emptyEvents,
  eventsOfYears,
  nextYear,
  opensOn,
  packSummary,
  unpackSummary,
  yearAvailable,
  type YearSummary,
  type YearsRule,
} from '../../src/index';

const at = (iso: string, o: { publishOn?: string; timezone?: string } = {}) => ({
  now: new Date(iso),
  timezone: o.timezone ?? 'UTC',
  publishOn: o.publishOn,
});
const rule = (open: YearsRule['open'], o: Partial<YearsRule> = {}): YearsRule => ({ open, closed: [], ...o });
const years = [2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027];
const shown = (r: YearsRule, c: ReturnType<typeof at>) => years.filter((y) => yearAvailable(r, y, c));

describe('which years are published', () => {
  const now = at('2026-12-29T12:00:00Z', { publishOn: '12-01' });

  it('a new instance that only opens the following ones shows none', () => {
    expect(shown(rule([], { automaticFrom: 2027 }), now)).toEqual([]);
    expect(nextYear(rule([], { automaticFrom: 2027 }), now)).toEqual({ year: 2027, date: '2027-12-01' });
  });

  it('enables the listed ones, all, the last ones or those from a year on, except the closed', () => {
    expect(shown(rule([2022, 2024]), now)).toEqual([2022, 2024]);
    expect(shown(rule('all'), now)).toEqual(years);
    expect(shown(rule({ last: 3 }), now)).toEqual([2024, 2025, 2026]);
    expect(shown(rule({ from: 2025 }, { closed: [2026] }), now)).toEqual([2025, 2027]);
    // In January the year that has just ended is still the current one.
    expect(shown(rule({ last: 1 }), at('2027-01-15T00:00:00Z'))).toEqual([2026]);
  });

  it('a following year opens by itself on its generation day, counted in the time zone', () => {
    const r = rule([], { automaticFrom: 2027 });
    expect(shown(r, at('2027-11-30T23:30:00Z', { publishOn: '12-01' }))).toEqual([]);
    expect(shown(r, at('2027-11-30T23:30:00Z', { publishOn: '12-01', timezone: 'Europe/Madrid' }))).toEqual([2027]);
    expect(shown({ ...r, closed: [2027] }, at('2027-12-02T00:00:00Z', { publishOn: '12-01' }))).toEqual([]);
  });

  it('without a generation day a year opens on the first of January that follows; an early day is one of the following year', () => {
    expect(opensOn(2027, {})).toBe('2028-01-01');
    expect(opensOn(2027, { publishOn: '12-01' })).toBe('2027-12-01');
    expect(opensOn(2027, { publishOn: '01-15' })).toBe('2028-01-15');
  });

  it('says no next year when nothing opens by itself', () => {
    expect(nextYear(rule([]), now)).toBeNull();
    expect(nextYear(rule('all', { automaticFrom: 2027 }), now)).toBeNull();
    expect(nextYear(rule([], { automaticFrom: 2027, closed: [2027] }), now)).toEqual({
      year: 2028,
      date: '2028-12-01',
    });
  });

  it('leaves out what is dated in hidden years and keeps the merge of a published one', () => {
    const e = emptyEvents();
    e.commits = ['2024-05-01', '2025-05-01'].map((date, i) => ({
      repo: 'r',
      sha: String(i),
      date,
      additions: 1,
      deletions: 0,
      files: 1,
      message: 'x',
    }));
    e.pulls = [
      ['2024-12-30', '2025-01-02'],
      ['2024-03-01', '2024-03-02'],
    ].map(([createdAt, mergedAt], i) => ({
      repo: 'r',
      number: i,
      createdAt: createdAt!,
      mergedAt,
      state: 'merged' as const,
      additions: 0,
      deletions: 0,
      reviewers: [],
    }));
    const out = eventsOfYears(e, (d) => d.startsWith('2025'));
    expect(out.commits.map((c) => c.date)).toEqual(['2025-05-01']);
    expect(out.pulls.map((p) => p.number)).toEqual([0]);
  });

  it('refuses contradictory values', () => {
    const issues = (raw: unknown) => {
      const r = checkConfig(raw);
      return r.ok ? [] : r.issues.map((i) => i.code);
    };
    expect(issues({ years: {} })).toEqual([]);
    expect(issues({ years: { open: [2024], closed: [2024] } })).toContain('years.both');
    expect(issues({ period: { mode: 'quarter' }, years: {} })).toContain('years.mode');
    expect(issues({ years: { open: { last: 2, from: 2020 } } })).not.toEqual([]);
    expect(issues({ years: { open: { last: 0 } } })).not.toEqual([]);
    expect(issues({ years: { only: [2024] } })).not.toEqual([]);
  });
});

describe('the days of the calendar in the light file', () => {
  const summary = (start: string, days: Record<string, number>) => {
    const months = new Map<string, number>();
    for (const [date, n] of Object.entries(days)) months.set(date.slice(0, 7), (months.get(date.slice(0, 7)) ?? 0) + n);
    return { start, days, monthly: [...months].map(([month, commits]) => ({ month, commits })) } as YearSummary;
  };
  const round = (s: YearSummary) => unpackSummary(packSummary(s));

  it('are counts from the start, and come back with their dates', () => {
    const s = summary('2026-01-01', { '2026-01-01': 2, '2026-01-04': 7 });
    expect(packSummary(s).days).toEqual([2, 0, 0, 7]);
    expect(round(s)).toEqual(s);
  });

  it('keep the 29th of February of a leap year and the last day of it', () => {
    const s = summary('2028-01-01', { '2028-02-28': 1, '2028-02-29': 4, '2028-03-01': 2, '2028-12-31': 1 });
    expect(packSummary(s).days).toHaveLength(366);
    expect(round(s)).toEqual(s);
  });

  it('stop at the last day with activity when the period has not ended, also from a day in the middle of a year', () => {
    const s = summary('2026-09-01', { '2026-09-01': 1, '2027-02-28': 3 });
    expect(packSummary(s).days.at(-1)).toBe(3);
    expect(packSummary(s).days).toHaveLength(181);
    expect(round(s)).toEqual(s);
    expect(packSummary(summary('2026-01-01', {})).days).toEqual([]);
  });
});
