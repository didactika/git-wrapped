import { afterEach, describe, expect, it, vi } from 'vitest';
import { encryptJSON, randomKey, type StoredPerson } from '@git-wrapped/core';
import { loadYear, openPerson } from '../../src/data/data';
import { startYears, yearsText } from '../../src/features/journey/model/years';
import { summarize, type YearSummary } from '../../src/data/aggregate';
import type { PersonFile } from '../../src/data/site.types';
import { yearArchetype } from '../../src/ui/labels';
import { anyYearPublished, publishedYears } from '../../src/data/years';

const bundle = (year: number) => ({ period: { label: String(year) } });
function serve(files: Record<string, string>) {
  const asked: string[] = [];
  vi.stubGlobal('fetch', async (u: string) => {
    asked.push(u);
    const body = files[u.slice(2)];
    return body === undefined ? new Response('', { status: 404 }) : new Response(body);
  });
  return asked;
}
afterEach(() => vi.unstubAllGlobals());

describe('a year is a file of its own', () => {
  it('loads the one asked for, and no other', async () => {
    const asked = serve({ 'data/people/ana/2025.json': JSON.stringify(bundle(2025)) });
    await expect(loadYear({ file: 'ana/2025.json' })).resolves.toEqual(bundle(2025));
    expect(asked).toEqual(['./data/people/ana/2025.json']);
  });

  it('opens an encrypted one with the key of the person, bound to its own name', async () => {
    const key = randomKey();
    const name = '0123456789abcdef';
    const blob = await encryptJSON(bundle(2025), key, name);
    serve({ [`data/people/${name}.enc`]: blob, 'data/people/fedcba9876543210.enc': blob });
    await expect(loadYear({ file: `${name}.enc` }, key)).resolves.toEqual(bundle(2025));
    await expect(loadYear({ file: `${name}.enc` })).rejects.toThrow();
    await expect(loadYear({ file: `${name}.enc` }, randomKey())).rejects.toThrow();
    // A file put under the name of another does not open.
    await expect(loadYear({ file: 'fedcba9876543210.enc' }, key)).rejects.toThrow();
  });

  it('refuses a name that is not one of a year', async () => {
    const asked = serve({});
    for (const file of ['../config.json', 'ana.json', 'https://x.test/a.enc', 'ana/../../x/2025.json'])
      await expect(loadYear({ file })).rejects.toThrow();
    expect(asked).toEqual([]);
  });

  it('opens a person with the current year only, and brings any other one when it is asked for', async () => {
    const asked = serve({
      'data/people/ana/2025.json': JSON.stringify(bundle(2025)),
      'data/people/ana/2026.json': JSON.stringify(bundle(2026)),
    });
    const year = (y: number) => ({
      key: String(y),
      file: `ana/${y}.json`,
      summary: { start: `${y}-01-01`, days: [0, 3] },
    });
    const light = {
      v: 2,
      id: 'ana',
      name: 'Ana',
      current: '2026',
      years: [year(2025), year(2026)],
    } as unknown as StoredPerson;
    const file = await openPerson(light);
    expect(file.current).toBe('2026');
    expect(Object.keys(file.bundles)).toEqual(['2026']);
    expect(asked).toEqual(['./data/people/ana/2026.json']);
    await Promise.all([file.load!('2025'), file.load!('2025')]);
    expect(Object.keys(file.bundles).sort()).toEqual(['2025', '2026']);
    expect(asked).toHaveLength(2);
    await expect(file.load!('2001')).rejects.toThrow();
    // The days of the calendar come with their dates again.
    expect(file.light?.years.map((y) => y.summary.days)).toEqual([{ '2025-01-02': 3 }, { '2026-01-02': 3 }]);
    expect((await openPerson({ ...light, current: null, years: [] })).bundles).toEqual({});
  });
});

describe('the years a screen offers', () => {
  const cfg = (years: object | undefined, generatedAt = '2026-12-29T10:00:00Z') =>
    ({ years, generatedAt, timezone: 'UTC', publishOn: null }) as Parameters<typeof anyYearPublished>[0];

  it('tells a site that has not opened its first year from one that has', () => {
    expect(anyYearPublished(cfg({ open: [], automaticFrom: 2027, closed: [] }))).toBe(false);
    expect(anyYearPublished(cfg({ open: [], automaticFrom: 2026, closed: [] }, '2027-01-02T10:00:00Z'))).toBe(true);
    expect(anyYearPublished(cfg({ open: [2024], closed: [] }))).toBe(true);
    expect(anyYearPublished(cfg({ open: { last: 3 }, closed: [] }))).toBe(true);
    expect(anyYearPublished(cfg(undefined))).toBe(true);
  });

  it('starts the explorer with the latest ones and says which are chosen', () => {
    const list = Array.from({ length: 12 }, (_, i) => ({
      key: String(2015 + i),
      year: String(2015 + i),
    })) as YearSummary[];
    expect([...startYears(list)]).toEqual(['2022', '2023', '2024', '2025', '2026']);
    expect([...startYears(list.slice(0, 1))]).toEqual(['2015']);
    expect(yearsText(list, startYears(list))).toBe('2022–2026');
    expect(yearsText(list, new Set(['2016', '2020']))).toBe('2016, 2020');
    expect(yearsText(list, new Set(['2015', '2017', '2019', '2021']))).toBeNull();
  });

  it('takes the summaries from the light file, without any year loaded', () => {
    const summary = (year: number) => ({
      key: String(year),
      year: String(year),
      start: `${year}-01-01`,
      end: `${year}-12-31`,
      archetype: 'house-rule',
    });
    const file = {
      v: 1,
      id: 'a',
      name: 'A',
      current: '2026',
      bundles: {},
      light: { years: [2025, 2026, 2027].map((y) => ({ key: String(y), end: `${y}-12-31`, summary: summary(y) })) },
    } as unknown as PersonFile;
    expect(summarize(file, '2026-12-29').map((y) => [y.key, y.until, y.running])).toEqual([
      ['2025', undefined, undefined],
      ['2026', '2026-12-29', undefined],
      ['2027', undefined, true],
    ]);
    expect(publishedYears(file).map((y) => y.year)).toEqual(['2025', '2026', '2027']);
    // A custom archetype with no loaded Wrapped to name it is left out, never shown as an identifier.
    expect(yearArchetype((k) => k, 'en', {}, summary(2025))).toBeNull();
  });
});
