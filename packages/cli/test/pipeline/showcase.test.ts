import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SHOWCASE_HOST, type WrappedBundle } from '@git-wrapped/core';
import { readPerson } from '../site-fixture';
import { buildFromConfig } from '../../src/pipeline';
import { injectSocial } from '../../src/site/social';

const now = new Date('2026-12-28T10:00:00Z');
const tmp = () => mkdtempSync(join(tmpdir(), 'gw-showcase-'));

/** A web folder with only the page and, when asked, the preview image. */
function web(image: boolean): string {
  const dir = tmp();
  writeFileSync(
    join(dir, 'index.html'),
    '<!doctype html><html><head><meta charset="utf-8" /><title>git-wrapped</title></head><body></body></html>',
  );
  if (image) writeFileSync(join(dir, 'og-image.png'), 'png');
  return dir;
}

async function build(yaml: string): Promise<string> {
  const dir = tmp();
  const out = join(dir, 'site');
  mkdirSync(out);
  writeFileSync(join(dir, 'wrapped.yml'), yaml);
  await buildFromConfig(join(dir, 'wrapped.yml'), {
    out,
    cache: join(dir, 'cache.json'),
    webDir: web(true),
    now,
    env: {},
    log: () => {},
  });
  return out;
}

describe('a demonstration with no sources', () => {
  it('is built with an invented team and an example person whose years differ', async () => {
    const out = await build(
      'title: Demo\ndemo: true\nperiod: { mode: calendar-year }\nyears:\n  open: { from: 2022 }\n  automatic_from: 2027\n',
    );
    const cfg = JSON.parse(readFileSync(join(out, 'data/config.json'), 'utf8'));
    expect(cfg.demo).toBe(true);
    expect(cfg.demoId).toBe('demo');
    expect(cfg.years.open).toEqual({ from: 2022 });
    const index = JSON.parse(readFileSync(join(out, 'data/index.json'), 'utf8')) as {
      id: string;
      accounts: { platform: string; host?: string }[];
    }[];
    expect(index.map((p) => p.id)).toHaveLength(6);
    // No account can lead to a real profile.
    expect(index.flatMap((p) => p.accounts).every((a) => a.host === SHOWCASE_HOST)).toBe(true);
    const bundles = readPerson(out, 'demo').bundles;
    expect(Object.keys(bundles).sort()).toEqual(['2022', '2023', '2024', '2025', '2026']);
    const years = Object.values(bundles) as WrappedBundle[];
    expect(new Set(years.map((b) => b.profile.archetype?.id)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(years.map((b) => b.profile.badges.map((x) => x.id).join())).size).toBe(5);
  });
});

describe('the preview of a shared link', () => {
  const html = '<!doctype html><html><head><title>git-wrapped</title></head><body></body></html>';

  it('uses absolute addresses built from the public address', () => {
    const page = injectSocial(
      html,
      { title: 'A “$&” <team>', languages: ['en'], url: 'https://example.org/wrapped?x=1' },
      true,
    );
    expect(page).toContain('<title>A “$&amp;” &lt;team&gt;</title>');
    expect(page).toContain('<meta property="og:url" content="https://example.org/wrapped/" />');
    expect(page).toContain('<meta property="og:image" content="https://example.org/wrapped/og-image.png" />');
    expect(page).toContain('<meta name="twitter:card" content="summary_large_image" />');
  });

  it('has no image without a public address, and speaks the first language of the site', () => {
    const page = injectSocial(html, { title: 'Team', languages: ['es'] }, true);
    expect(page).not.toContain('og:image');
    expect(page).not.toContain('og:url');
    expect(page).toContain('<meta property="og:locale" content="es_ES" />');
    expect(page).toContain('<meta name="twitter:card" content="summary" />');
  });

  it('is written into the built page, from “url” or else from “domain”', async () => {
    const out = await build('title: Demo\ndemo: true\ndomain: wrapped.example.org\n');
    expect(readFileSync(join(out, 'index.html'), 'utf8')).toContain(
      'content="https://wrapped.example.org/og-image.png"',
    );
  });
});
