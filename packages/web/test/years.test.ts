import { afterEach, describe, expect, it, vi } from 'vitest';
import { encryptJSON, randomKey, type StoredPerson } from '@git-wrapped/core';
import { loadYear, openPerson } from '../src/data';

const bundle = (year: number) => ({ period: { label: String(year) } });
function serve(files: Record<string, string>) {
  const asked: string[] = [];
  vi.stubGlobal('fetch', async (u: string) => { asked.push(u); const body = files[u.slice(2)]; return body === undefined ? new Response('', { status: 404 }) : new Response(body); });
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
    for (const file of ['../config.json', 'ana.json', 'https://x.test/a.enc', 'ana/../../x/2025.json']) await expect(loadYear({ file })).rejects.toThrow();
    expect(asked).toEqual([]);
  });

  it('puts the whole file together for the screens that still read it', async () => {
    serve({ 'data/people/ana/2025.json': JSON.stringify(bundle(2025)), 'data/people/ana/2026.json': JSON.stringify(bundle(2026)) });
    const year = (y: number) => ({ key: String(y), file: `ana/${y}.json`, summary: { start: `${y}-01-01`, days: [0, 3] } });
    const light = { v: 2, id: 'ana', name: 'Ana', current: '2026', years: [year(2025), year(2026)] } as unknown as StoredPerson;
    const file = await openPerson(light);
    expect(file.current).toBe('2026');
    expect(Object.keys(file.bundles)).toEqual(['2025', '2026']);
    // The days of the calendar come with their dates again.
    expect(file.light?.years.map((y) => y.summary.days)).toEqual([{ '2025-01-02': 3 }, { '2026-01-02': 3 }]);
    expect((await openPerson({ ...light, current: null, years: [] })).bundles).toEqual({});
  });
});
