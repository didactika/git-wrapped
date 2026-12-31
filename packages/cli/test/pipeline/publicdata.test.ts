import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { parseConfig } from '@git-wrapped/core';
import { demoAssembled, writeSite } from '../../src/pipeline';

const dirs: string[] = [];
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), 'wrapped-'));
  dirs.push(d);
  return d;
};
afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});
const now = new Date('2026-12-29T10:00:00Z');

/** What the site is told about the data beside the example person. */
async function published(yaml: string): Promise<boolean | undefined> {
  const web = tmp();
  const out = tmp();
  writeFileSync(join(web, 'index.html'), '<!doctype html><html><head></head><body></body></html>');
  await writeSite({
    cfg: parseConfig(yaml),
    assembled: [demoAssembled(now)],
    out,
    now,
    env: {},
    demoId: 'demo',
    log: () => {},
    webDir: web,
  });
  return JSON.parse(readFileSync(join(out, 'data/config.json'), 'utf8')).publicData;
}

const github = 'sources:\n  - { type: github, org: acme }\n';

describe('publicData: whether the real activity beside the example person may be called public', () => {
  it('is true only when everything read is public', async () => {
    expect(await published(`demo_user: true\n${github}`)).toBe(true);
  });
  it('is not said when private repositories may be read', async () => {
    expect(
      await published(`demo_user: true\nvisibility: all\npublish_private_data_unencrypted: true\n${github}`),
    ).toBeUndefined();
    expect(await published('demo_user: true\nsources:\n  - { type: git, path: /repos }\n')).toBeUndefined();
    expect(
      await published('demo_user: true\nsources:\n  - { type: git-remote, url: "https://git.example.com/a.git" }\n'),
    ).toBeUndefined();
  });
  it('is not written when nothing is mixed', async () => {
    expect(await published(github)).toBeUndefined();
    expect(await published('demo: true')).toBeUndefined();
  });
});
