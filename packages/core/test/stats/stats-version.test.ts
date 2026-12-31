/**
 * Archived years keep the figures they were computed with. A change that makes the same activity give other figures must raise
 * STATS_VERSION, so those years are reported and can be rebuilt: this test is the reminder.
 */
import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { STATS_VERSION, computeStats, resolvePeriod, syntheticEvents, DEMO_PERSONA } from '../../src';

it('the statistics of the same activity have not changed without a new STATS_VERSION', () => {
  const period = resolvePeriod({ mode: 'calendar-year', year: 2025 }, new Date('2026-12-29T12:00:00Z'));
  const stats = computeStats(syntheticEvents(7, DEMO_PERSONA, '2024-01-01', '2025-12-31'), period, {
    tz: 'Europe/Madrid',
    me: ['demo-user'],
    asOf: '2026-12-29',
  });
  // If the figures change: raise STATS_VERSION in stats.ts, then update both values here. A new statistic only updates the digest.
  expect({
    version: STATS_VERSION,
    digest: createHash('sha256').update(JSON.stringify(stats)).digest('hex').slice(0, 16),
  }).toEqual({ version: 2, digest: 'c6845f70d3ca2c54' });
});
