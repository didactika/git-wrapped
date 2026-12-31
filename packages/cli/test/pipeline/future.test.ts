import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { emptyEvents, localTime, parseConfig } from '@git-wrapped/core';
import { buildDemo, demoAssembled, writeSite } from '../../src/pipeline';
import { readPerson } from '../site-fixture';

const dirs: string[] = [];
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), 'wrapped-'));
  dirs.push(d);
  return d;
};
const web = () => {
  const w = tmp();
  writeFileSync(join(w, 'index.html'), '<!doctype html><html><head></head><body></body></html>');
  return w;
};
afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

const now = new Date('2026-12-29T10:00:00Z');
const read = (out: string, f: string) => JSON.parse(readFileSync(join(out, 'data', f), 'utf8'));

describe('nothing after the moment of the build', () => {
  it('a demonstration person of a site east of Greenwich has no next year and no activity still to come', async () => {
    const demo = demoAssembled(now);
    // Invented up to 31 December and cut at the build: an evening of that day would already be January in Madrid.
    expect(demo.events.commits.filter((c) => Date.parse(c.date) > now.getTime())).toEqual([]);
    expect(demo.events.commits.every((c) => localTime(c.date, 'Europe/Madrid').date <= '2026-12-29')).toBe(true);
    const out = tmp();
    await writeSite({
      cfg: parseConfig('timezone: Europe/Madrid\ndemo_user: true'),
      assembled: [demo],
      out,
      now,
      env: {},
      demoId: 'demo',
      log: () => {},
      webDir: web(),
    });
    const pf = readPerson(out, 'demo') as any;
    expect(Object.keys(pf.bundles).sort().at(-1)).toBe('2026');
    expect(Object.keys(pf.bundles['2026'].stats['calendar.days']).sort().at(-1)! <= '2026-12-29').toBe(true);
    expect(read(out, 'summary.json')[0].last <= '2026-12-29').toBe(true);
  });

  it('real data dated in the future offers no future year, and the build says so', async () => {
    const ev = emptyEvents();
    const commit = (sha: string, date: string) => ({
      repo: 'r',
      sha,
      date,
      additions: 1,
      deletions: 0,
      files: 1,
      message: 'm',
      langs: {},
      merge: false,
    });
    ev.commits.push(
      commit('a', '2026-03-01T10:00:00Z'),
      commit('b', '2030-01-05T10:00:00Z'),
      commit('c', '2026-12-30T10:00:00Z'),
    );
    const out = tmp();
    const log: string[] = [];
    await writeSite({
      cfg: parseConfig('{}'),
      assembled: [{ person: { id: 'ana', name: 'Ana', accounts: [] }, events: ev, sources: [] }],
      out,
      now,
      env: {},
      log: (m) => log.push(m),
      webDir: web(),
    });
    const pf = readPerson(out, 'ana') as any;
    expect(Object.keys(pf.bundles)).toEqual(['2026']);
    expect(pf.bundles['2026'].stats['volume.commits']).toBe(1);
    expect(log.join('\n')).toMatch(/2 records dated after this build/);
  });

  it('the demonstration site of early January shows the year that has just ended', async () => {
    const out = tmp();
    const log: string[] = [];
    await buildDemo({ out, webDir: web(), now: new Date('2027-01-10T10:00:00Z'), log: (m) => log.push(m) });
    // Nothing invented is left to be discarded: the generator already stops at the build.
    expect(log.join('\n')).not.toMatch(/dated after this build/);
    const pf = readPerson(out, 'demo') as any;
    expect(pf.current).toBe('2026');
    expect(pf.bundles['2026'].stats['volume.commits']).toBeGreaterThan(500);
  });

  it('publishes the comparison switch only when it is off', async () => {
    for (const [yaml, value] of [
      ['{}', undefined],
      ['period: { compare_previous: false }', false],
    ] as const) {
      const out = tmp();
      await writeSite({ cfg: parseConfig(yaml), assembled: [], out, now, env: {}, log: () => {}, webDir: web() });
      expect(existsSync(join(out, 'data', 'config.json'))).toBe(true);
      expect(read(out, 'config.json').comparePrevious).toBe(value);
    }
  });
});
