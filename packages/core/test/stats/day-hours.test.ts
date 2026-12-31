import { describe, expect, it } from 'vitest';
import { computeStats, parseConfig, resolvePeriod, type CommitEvent, type PersonEvents } from '../../src';

const period = resolvePeriod(
  { mode: 'calendar-year', year: 2026, compare_previous: true, rollover: '02-01' },
  new Date('2026-12-31T23:00:00Z'),
  'UTC',
);
const at = (...dates: string[]): PersonEvents => ({
  commits: dates.map((date, i): CommitEvent => ({
    sha: `a${i}`,
    repo: 'r',
    date,
    message: 'feat: x',
    additions: 1,
    deletions: 0,
    files: 1,
    merge: false,
  })),
  pulls: [],
  reviews: [],
  issues: [],
  pipelines: [],
});

describe('the earliest and the latest commit of the calendar day', () => {
  it('counts from 00:00 to 23:59, small hours included', () => {
    const s = computeStats(
      at('2026-03-01T00:00:00Z', '2026-03-02T03:59:00Z', '2026-03-03T04:05:00Z', '2026-03-04T23:59:00Z'),
      period,
    );
    expect([s['rhythm.earliest'], s['rhythm.latest']]).toEqual(['00:00', '23:59']);
  });
  it('reads the clock of the time zone of the instance', () => {
    const s = computeStats(at('2026-07-01T22:30:00Z', '2026-07-02T10:00:00Z'), period, { tz: 'Europe/Madrid' });
    expect([s['rhythm.earliest'], s['rhythm.latest']]).toEqual(['00:30', '12:00']);
  });
});

describe('story.slide_seconds', () => {
  const read = (extra: string) => parseConfig(`sources:\n  - type: github\n    org: acme\n${extra}`);
  it('is 10 seconds unless the configuration says otherwise', () => {
    expect(read('').story.slide_seconds).toBe(10);
    expect(read('story: { slide_seconds: 4 }\n').story.slide_seconds).toBe(4);
  });
  it('takes whole seconds from 4 to 30 only', () => {
    for (const bad of [3, 31, 7.5]) expect(() => read(`story: { slide_seconds: ${bad} }\n`)).toThrow();
  });
});
