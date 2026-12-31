import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DEMO_PERSONA, buildBundle, createT, resolvePeriod, syntheticEvents, type Dict } from '@git-wrapped/core';
import type { Ctx } from '../../../src/story/shared/ctx';
import { targets } from '../../../src/story/detail/model';
import { SUMMARY_TONE, resolveSummary, summaryView } from '../../../src/features/home/summaryViews';
import type { SummaryKind } from '../../../src/features/home/summaryViews.types';

const locales = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..', 'src', 'locales');
const dicts: Record<string, Dict> = {};
for (const l of ['en', 'es']) dicts[l] = JSON.parse(readFileSync(join(locales, `${l}.json`), 'utf8')) as Dict;

const period = resolvePeriod({ mode: 'calendar-year', year: 2026 }, new Date('2026-12-20T12:00:00Z'));
const b = buildBundle({
  person: { id: 'demo', name: 'Demo Person' },
  events: syntheticEvents(7, DEMO_PERSONA, '2026-01-01', '2026-12-31'),
  period,
});
const x: Ctx = {
  b,
  s: b.stats,
  t: createT(dicts, 'en', 'en'),
  n: String,
  d: (v) => String(Math.round(v * 10) / 10),
  locale: 'en',
  name: b.person.name,
};
const kinds = Object.keys(SUMMARY_TONE) as SummaryKind[];

describe('the sheet behind each card of the year', () => {
  it('has a view for every card, and no row of it leads nowhere', () => {
    for (const kind of kinds) {
      const view = summaryView(x, kind);
      expect(view, kind).not.toBeNull();
      for (const key of targets(view!)) expect(resolveSummary(x, key), `${kind} to ${key}`).not.toBeNull();
    }
  });

  it('lists every badge of the year', () => {
    const rows = summaryView(x, 'badges')!.blocks.flatMap((block) => (block.kind === 'list' ? block.rows : []));
    expect(rows).toHaveLength(b.profile.badges.length);
  });

  it('offers no view for what has nothing to tell', () => {
    const empty: Ctx = {
      ...x,
      s: {
        ...x.s,
        'volume.commits': 0,
        'calendar.days': {},
        'code.repos': [],
        'code.languages': [],
        'streak.longest': 0,
      },
      b: { ...b, profile: { ...b.profile, badges: [] } },
    };
    for (const kind of kinds) expect(summaryView(empty, kind), kind).toBeNull();
  });
});
