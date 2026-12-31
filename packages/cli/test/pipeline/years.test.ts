/** Which years reach the site: nothing of a hidden one in any published file, except the preview of an administrator's own. */
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decryptJSON, emptyEvents, parseConfig, type StoredPerson, type WrappedBundle } from '@git-wrapped/core';
import type { Assembled } from '@git-wrapped/collect/node';
import { writeSite } from '../../src/pipeline';
import { fakeWeb } from '../site-fixture';

const now = new Date('2026-12-29T12:00:00Z');
const MASTER = 'm'.repeat(43);
const tmp = () => mkdtempSync(join(tmpdir(), 'gw-years-'));
const everyFile = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? everyFile(p) : [p];
  });

/** Ten commits in each year, in a repository named after it. */
function person(id: string, years: number[]): Assembled {
  const events = emptyEvents();
  for (const y of years) {
    for (let i = 0; i < 10; i++)
      events.commits.push({
        repo: `acme/repo-of-${y}`,
        sha: `${id}-${y}-${i}`,
        date: `${y}-03-${String(i + 10)}T10:00:00Z`,
        additions: 5,
        deletions: 1,
        files: 1,
        message: 'feat: x',
      });
  }
  return {
    person: { id, name: id.toUpperCase(), accounts: [{ platform: 'github', login: id }] },
    events,
    sources: ['github'],
  };
}
const people = () => [person('ana', [2024, 2025, 2026]), person('bea', [2025]), person('cai', [2024])];

async function build(yaml: string, out = tmp()) {
  const logs: string[] = [];
  const keysOut = join(tmp(), 'keys.json');
  await writeSite({
    cfg: parseConfig(`publish_on: "12-01"\n${yaml}`),
    assembled: people(),
    out,
    now,
    env: { WRAPPED_MASTER_KEY: MASTER },
    keysOut,
    log: (m) => logs.push(m),
    webDir: fakeWeb(),
    fetch: (async () => new Response('{"id":1}')) as typeof fetch,
  });
  const read = <T>(f: string) => JSON.parse(readFileSync(join(out, 'data', f), 'utf8')) as T;
  return { out, logs: logs.join('\n'), read, keysOut };
}

describe('years of an open site', () => {
  it('without “years” publishes every year and says so', async () => {
    const { read, logs } = await build('');
    expect(read<StoredPerson>('people/ana.json').years.map((y) => y.year)).toEqual([2024, 2025, 2026]);
    expect(logs).toContain('no “years” key');
  });

  it('one file per year, a light one with their summaries, and totals that name the years they cover', async () => {
    const { read, out } = await build('years: { open: [2024, 2026] }');
    const ana = read<StoredPerson>('people/ana.json');
    expect(ana).toMatchObject({ v: 2, current: '2026', next: null });
    expect(ana.years.map((y) => [y.key, y.file, y.summary.commits])).toEqual([
      ['2024', 'ana/2024.json', 10],
      ['2026', 'ana/2026.json', 10],
    ]);
    expect(ana.totals).toMatchObject({ over: [2024, 2026], commits: 20, repos: 2 });
    expect(read<WrappedBundle>('people/ana/2026.json').stats['volume.commits']).toBe(10);
    // Nothing of 2025 anywhere: files, index, summary.
    expect(existsSync(join(out, 'data/people/ana/2025.json'))).toBe(false);
    for (const f of everyFile(join(out, 'data')))
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/repo-of-2025|2025-03/);
    // Bea only has activity in the hidden year: she is there, with nothing.
    expect(read<StoredPerson>('people/bea.json')).toMatchObject({
      current: null,
      years: [],
      totals: { over: [], commits: 0 },
    });
    expect(read<{ id: string; years: number[] }[]>('index.json').map((r) => [r.id, r.years])).toEqual([
      ['ana', [2024, 2026]],
      ['bea', []],
      ['cai', [2024]],
    ]);
  });

  it('a new instance that only opens the following years publishes none and says when the next one comes', async () => {
    const { read } = await build('years: { open: [], automatic_from: 2027 }');
    expect(read<StoredPerson>('people/ana.json')).toMatchObject({
      current: null,
      years: [],
      next: { year: 2027, date: '2027-12-01' },
    });
    expect(read<{ years?: unknown }>('config.json').years).toEqual({ open: [], automaticFrom: 2027, closed: [] });
  });

  it('a year hidden after a build does not stay behind in the same folder', async () => {
    const out = tmp();
    await build('years: { open: all }', out);
    expect(existsSync(join(out, 'data/people/ana/2025.json'))).toBe(true);
    await build('years: { open: [2026] }', out);
    expect(existsSync(join(out, 'data/people/ana/2025.json'))).toBe(false);
  });
});

describe('years of an encrypted site', () => {
  const open = async <T>(out: string, f: string, key: string) =>
    decryptJSON<T>(readFileSync(join(out, 'data/people', f), 'utf8'), key, f.slice(0, -4));
  const YAML = 'encrypt: true\nyears: { open: [2026], automatic_from: 2027 }\nadmins: [ana]\nadmin_by_link: true\n';

  it('opaque files per person and year, and a preview of the hidden years only for an administrator', async () => {
    const { out, keysOut } = await build(YAML);
    const { people: keys } = JSON.parse(readFileSync(keysOut, 'utf8')) as {
      people: Record<string, { file: string; key: string }>;
    };
    const ana = await open<StoredPerson>(out, `${keys.ana!.file}.enc`, keys.ana!.key);
    expect(ana.years.map((y) => y.year)).toEqual([2026]);
    expect(ana.preview?.map((y) => y.year)).toEqual([2024, 2025]);
    const files = readdirSync(join(out, 'data/people'));
    // Three light files, one published year (only Ana has 2026) and the two previews.
    expect(files).toHaveLength(6);
    for (const f of files) expect(f).toMatch(/^[0-9a-f]{16}\.enc$/);
    const preview = await open<WrappedBundle>(out, ana.preview![0]!.file, keys.ana!.key);
    expect(preview.stats['volume.commits']).toBe(10);
    // Nobody else's key opens it, and others have no preview.
    await expect(open(out, ana.preview![0]!.file, keys.bea!.key)).rejects.toThrow();
    expect(await open<StoredPerson>(out, `${keys.bea!.file}.enc`, keys.bea!.key)).not.toHaveProperty('preview');
    // What the administration reads holds nothing of the hidden years either.
    const entry = await decryptJSON<{ dataKey: string }>(
      readFileSync(join(out, 'data/admin', `${keys.ana!.file}.enc`), 'utf8'),
      keys.ana!.key,
      `admin/${keys.ana!.file}`,
    );
    for (const name of ['site', 'stats']) {
      const text = JSON.stringify(
        await decryptJSON(readFileSync(join(out, 'data/admin', `${name}.enc`), 'utf8'), entry.dataKey, `admin/${name}`),
      );
      expect(text).not.toMatch(/repo-of-202[45]|202[45]-03/);
    }
    // It does say for how many people each year has something, so that one can be enabled knowingly.
    const site = await decryptJSON<{ years: unknown; designs: unknown }>(
      readFileSync(join(out, 'data/admin/site.enc'), 'utf8'),
      entry.dataKey,
      'admin/site',
    );
    expect(site.years).toEqual([
      { year: 2026, people: 1 },
      { year: 2025, people: 2 },
      { year: 2024, people: 2 },
    ]);
    // The design of a hidden year is told to the administration and to the preview, never to the published file.
    const { designs } = site as unknown as { designs: Record<string, unknown> };
    expect(Object.keys(designs)).toEqual(['2024', '2025', '2026']);
    expect(ana.preview?.map((y) => y.design)).toEqual([designs['2024'], designs['2025']]);
    expect(
      Object.keys((JSON.parse(readFileSync(join(out, 'data/config.json'), 'utf8')) as { designs: object }).designs),
    ).toEqual(['2026']);
  });
});
