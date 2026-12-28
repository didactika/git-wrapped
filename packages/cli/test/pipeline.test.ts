import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decryptJSON, type WrappedBundle } from '@git-wrapped/core';
import { buildDemo, buildFromConfig, type PersonFile } from '../src/pipeline';

const now = new Date('2026-12-28T10:00:00Z');
const tmp = () => mkdtempSync(join(tmpdir(), 'gw-cli-'));

describe('demo', () => {
  it('genera datos sintéticos de la persona demo y de la organización', async () => {
    const out = tmp();
    await buildDemo({ out, now, log: () => {} });
    const cfg = JSON.parse(readFileSync(join(out, 'data/config.json'), 'utf8'));
    expect(cfg.demo).toBe(true); expect(cfg.demoId).toBe('demo'); expect(cfg.encrypted).toBe(false);
    const demo = JSON.parse(readFileSync(join(out, 'data/people/demo.json'), 'utf8')) as PersonFile;
    expect(Object.keys(demo.bundles)).toEqual(expect.arrayContaining(['2026', '2025']));
    const b = demo.bundles['2026'] as WrappedBundle;
    expect(b.slides).toContain('commits'); expect(b.slides).not.toContain('people');
    const index = JSON.parse(readFileSync(join(out, 'data/index.json'), 'utf8')) as { id: string }[];
    expect(index.length).toBe(12);
    expect(existsSync(join(out, 'data/summary.json'))).toBe(true);
  });
  it('la edición del equipo añade las pantallas de impacto', async () => {
    const out = tmp();
    await buildDemo({ out, now, team: true, log: () => {} });
    const demo = JSON.parse(readFileSync(join(out, 'data/people/demo.json'), 'utf8')) as PersonFile;
    expect((demo.bundles['2026'] as WrappedBundle).slides).toEqual(expect.arrayContaining(['people', 'globe']));
  });
});

describe('build desde git local', () => {
  function repo(): string {
    const dir = tmp();
    const env = { ...process.env, GIT_AUTHOR_NAME: 'Ana Dev', GIT_AUTHOR_EMAIL: 'ana@x.io', GIT_COMMITTER_NAME: 'Ana Dev', GIT_COMMITTER_EMAIL: 'ana@x.io' };
    execFileSync('git', ['init', '-q', '-b', 'main', dir]);
    for (let i = 0; i < 6; i++) {
      writeFileSync(join(dir, `f${i}.ts`), `export const a${i} = ${i};\n`.repeat(i + 1));
      execFileSync('git', ['-C', dir, 'add', '-A']);
      execFileSync('git', ['-C', dir, 'commit', '-q', '-m', i % 2 ? `fix: thing ${i}` : `feat: thing ${i}`], { env: { ...env, GIT_AUTHOR_DATE: `2026-0${i + 1}-1${i}T22:30:00+00:00`, GIT_COMMITTER_DATE: `2026-0${i + 1}-1${i}T22:30:00+00:00` } });
    }
    return dir;
  }
  it('lee el repositorio, une alias y escribe el sitio', async () => {
    const dir = repo(); const out = tmp(); const cfgDir = tmp();
    const cfg = join(cfgDir, 'wrapped.yml');
    writeFileSync(cfg, `title: Prueba\ntimezone: UTC\nperiod:\n  mode: calendar-year\n  year: 2026\npeople_mode: list\nsources:\n  - type: git\n    path: ${JSON.stringify(dir)}\n    name: demo\npeople:\n  - id: ana\n    name: Ana Dev\n    accounts: [{ platform: github, login: ana-dev }]\n    aliases: ["email:ana@x.io"]\n`);
    await buildFromConfig(cfg, { out, cache: join(cfgDir, 'cache.json'), now, log: () => {}, env: {} });
    const pf = JSON.parse(readFileSync(join(out, 'data/people/ana.json'), 'utf8')) as PersonFile;
    const b = pf.bundles['2026'] as WrappedBundle;
    expect(b.stats['volume.commits']).toBe(6);
    expect(b.stats['rhythm.hours'][22]).toBe(6);
    expect(b.stats['code.languages'][0]?.name).toBe('TypeScript');
    // segunda ejecución desde la caché
    const out2 = tmp();
    await buildFromConfig(cfg, { out: out2, cache: join(cfgDir, 'cache.json'), fromCache: true, now, log: () => {}, env: {} });
    expect(existsSync(join(out2, 'data/people/ana.json'))).toBe(true);
  });
  it('cifra los datos por persona y no publica nombres', async () => {
    const dir = repo(); const out = tmp(); const cfgDir = tmp();
    const cfg = join(cfgDir, 'wrapped.yml'); const keys = join(cfgDir, 'keys.json');
    writeFileSync(cfg, `title: Interno\nencrypt: true\nperiod: { mode: calendar-year, year: 2026 }\npeople_mode: list\nsources:\n  - type: git\n    path: ${JSON.stringify(dir)}\npeople:\n  - id: ana\n    name: Ana Dev\n    accounts: [{ platform: github, login: ana-dev }]\n    aliases: ["email:ana@x.io"]\n`);
    await buildFromConfig(cfg, { out, keysOut: keys, now, log: () => {}, env: { WRAPPED_MASTER_KEY: 'A'.repeat(43) } });
    const files = readdirSync(join(out, 'data/people'));
    expect(files).toHaveLength(1); expect(files[0]).toMatch(/\.enc$/);
    expect(existsSync(join(out, 'data/index.json'))).toBe(false);
    const k = JSON.parse(readFileSync(keys, 'utf8')) as { people: Record<string, { key: string; file: string }> };
    const pf = await decryptJSON<PersonFile>(readFileSync(join(out, 'data/people', files[0] as string), 'utf8'), (k.people.ana as { key: string }).key);
    expect(pf.name).toBe('Ana Dev');
    expect(JSON.stringify(readFileSync(join(out, 'data/config.json'), 'utf8'))).not.toContain('Ana');
    void mkdirSync;
  });
});
