import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DEMO_PERSONA, buildBundle, createT, resolvePeriod, syntheticEvents, type Dict } from '@git-wrapped/core';
import { changeText } from '../../../src/features/journey/components/parts';
import type { Ctx } from '../../../src/story/shared/ctx';
import { slideDef as screenDef } from '../../../src/story/screens';
import classic from '../../../src/story/designs/classic/screens';
import { viewFor } from '../../../src/story/detail/views';

const slideDef = (id: string) => screenDef(id, classic);

const dir = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..', 'src', 'locales');
const dicts = {
  es: JSON.parse(readFileSync(join(dir, 'es.json'), 'utf8')) as Dict,
  en: JSON.parse(readFileSync(join(dir, 'en.json'), 'utf8')) as Dict,
};

function ctx(now: Date, locale: 'es' | 'en' = 'en'): Ctx {
  const events = syntheticEvents(3, DEMO_PERSONA, '2026-01-01', '2026-12-31');
  events.commits = events.commits.filter((c) => Date.parse(c.date) <= now.getTime());
  const b = buildBundle({
    person: { id: 'demo', name: 'Demo', login: 'demo-user' },
    events,
    period: resolvePeriod({ mode: 'calendar-year', year: 2026 }, now),
    now,
  });
  const nf = new Intl.NumberFormat(locale);
  return {
    b,
    s: b.stats,
    t: createT(dicts, locale, 'en'),
    n: (v) => nf.format(v),
    d: (v) => nf.format(v),
    locale,
    name: 'Demo',
  };
}
const running = new Date('2026-05-10T12:00:00Z');
const ended = new Date('2027-03-01T00:00:00Z');
const growth = (x: Ctx) => slideDef('growth')!.html(x);
const metrics = (x: Ctx, key: string) => JSON.stringify(viewFor(x, key)?.blocks ?? null);

describe('the story while its year is running', () => {
  it('says that the halves are of the days so far', () => {
    expect(growth(ctx(running))).toContain('the two halves of the days so far, up to May 10, are compared');
    expect(growth(ctx(running, 'es'))).toContain('las dos mitades de los días transcurridos');
    expect(metrics(ctx(running), 'growth:commits')).toContain('up to May 10');
    expect(growth(ctx(ended))).not.toContain('still running');
  });

  it('does not set an unfinished month against a whole one', () => {
    expect(metrics(ctx(running), 'month:2026-05')).not.toContain(dicts.en['d.month.vsPrev'] as string);
    expect(metrics(ctx(running), 'month:2026-04')).toContain(dicts.en['d.month.vsPrev'] as string);
  });
});

describe('a change as text', () => {
  const nf = new Intl.NumberFormat('en');
  it('has one sign, and a word when there is no change', () => {
    expect(changeText(100, 131, nf, 'no change')).toEqual({ text: '+31 %', dir: 'up' });
    expect(changeText(100, 89, nf, 'no change')).toEqual({ text: '−11 %', dir: 'down' });
    expect(changeText(297, 296, nf, 'no change')).toEqual({ text: 'no change', dir: 'flat' });
    expect(changeText(0, 0, nf, 'no change')).toEqual({ text: 'no change', dir: 'flat' });
    expect(changeText(0, 4, nf, 'no change')).toEqual({ text: '+4', dir: 'up' });
  });
});
