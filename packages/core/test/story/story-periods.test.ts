import { describe, expect, it } from 'vitest';
import { DEMO_PERSONA, buildBundle, resolvePeriod, syntheticEvents, type PersonEvents } from '../../src';

const person = { id: 'demo', name: 'Demo', login: 'demo-user' };
const period = (year: number, now: Date) => resolvePeriod({ mode: 'calendar-year', year }, now);
const events = syntheticEvents(7, DEMO_PERSONA, '2025-01-01', '2026-12-31');
/** Only what is dated in 2026. */
const only2026 = (e: PersonEvents): PersonEvents => ({
  ...e,
  commits: e.commits.filter((x) => x.date >= '2026'),
  pulls: e.pulls.filter((x) => x.createdAt >= '2026'),
  reviews: e.reviews.filter((x) => x.date >= '2026'),
  issues: e.issues.filter((x) => x.createdAt >= '2026'),
  pipelines: e.pipelines.filter((x) => x.date >= '2026'),
});

describe('the story and other periods', () => {
  it('uses nothing from before its period: no figure, badge or archetype can compare with the previous one', () => {
    const now = new Date('2027-03-01T00:00:00Z');
    const build = (e: PersonEvents) => buildBundle({ person, events: e, period: period(2026, now), now });
    const all = build(events);
    const alone = build(only2026(events));
    expect(events.commits.length).toBeGreaterThan(alone.stats['volume.commits']);
    expect(all.stats).toEqual(alone.stats);
    expect(all.profile).toEqual(alone.profile);
    expect(all.slides).toEqual(alone.slides);
  });

  it('splits the days elapsed, not the whole year, while the period is running', () => {
    const now = new Date('2026-04-30T12:00:00Z');
    const upTo = { ...events, commits: events.commits.filter((c) => Date.parse(c.date) <= now.getTime()) };
    const growth = buildBundle({ person, events: upTo, period: period(2026, now), now }).stats.growth!;
    expect(growth.until).toBe('2026-04-30');
    const days = (from: string, to: string) =>
      upTo.commits.filter((c) => !c.merge && c.date.slice(0, 10) >= from && c.date.slice(0, 10) <= to).length;
    // 1 January to 30 April: the middle is 1 March.
    expect([growth.first.commits, growth.second.commits]).toEqual([
      days('2026-01-01', '2026-03-01'),
      days('2026-03-02', '2026-04-30'),
    ]);
    expect(growth.second.commits).toBeGreaterThan(0);
  });

  it('keeps the halves of a period that has ended', () => {
    const now = new Date('2027-03-01T00:00:00Z');
    const growth = buildBundle({ person, events, period: period(2026, now), now }).stats.growth!;
    expect(growth.until).toBeUndefined();
  });
});
