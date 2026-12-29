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
    // Sin red: el identificador de la cuenta lo da un proveedor simulado.
    const users = (async () => new Response('{"id":1}')) as typeof fetch;
    await buildFromConfig(cfg, { out, keysOut: keys, now, log: () => {}, env: { WRAPPED_MASTER_KEY: 'A'.repeat(43) }, fetch: users });
    const files = readdirSync(join(out, 'data/people'));
    expect(files).toHaveLength(1); expect(files[0]).toMatch(/\.enc$/);
    expect(existsSync(join(out, 'data/index.json'))).toBe(false);
    const k = JSON.parse(readFileSync(keys, 'utf8')) as { people: Record<string, { key: string; file: string }> };
    const pf = await decryptJSON<PersonFile>(readFileSync(join(out, 'data/people', files[0] as string), 'utf8'), (k.people.ana as { key: string }).key, (k.people.ana as { file: string }).file);
    expect(pf.name).toBe('Ana Dev');
    expect(JSON.stringify(readFileSync(join(out, 'data/config.json'), 'utf8'))).not.toContain('Ana');
    void mkdirSync;
  });
  it('escribe el repositorio y el flujo en config.json para el botón «Sincronizar ahora»', async () => {
    const dir = repo(); const out = tmp(); const cfgDir = tmp();
    const cfg = join(cfgDir, 'wrapped.yml');
    writeFileSync(cfg, `title: Real\nperiod: { mode: calendar-year, year: 2026 }\npeople_mode: all-contributors\nsources:\n  - type: git\n    path: ${JSON.stringify(dir)}\n`);
    await buildFromConfig(cfg, { out, now, log: () => {}, env: { GITHUB_REPOSITORY: 'didactika/wrapped', GW_WORKFLOW: 'site.yml' } });
    const conf = JSON.parse(readFileSync(join(out, 'data/config.json'), 'utf8'));
    expect(conf.repository).toBe('didactika/wrapped'); expect(conf.workflow).toBe('site.yml');
  });
  it('añade el usuario demo a una instancia con datos reales', async () => {
    const dir = repo(); const out = tmp(); const cfgDir = tmp();
    const cfg = join(cfgDir, 'wrapped.yml');
    writeFileSync(cfg, `title: Real\ndemo_user: true\nperiod: { mode: calendar-year, year: 2026 }\npeople_mode: all-contributors\nsources:\n  - type: git\n    path: ${JSON.stringify(dir)}\n`);
    await buildFromConfig(cfg, { out, now, log: () => {}, env: {} });
    const conf = JSON.parse(readFileSync(join(out, 'data/config.json'), 'utf8'));
    expect(conf.demoId).toBe('demo'); expect(conf.demo).toBe(false);
    expect(conf.repository).toBeNull(); expect(conf.workflow).toBe('wrapped.yml');
    const demo = JSON.parse(readFileSync(join(out, 'data/people/demo.json'), 'utf8')) as PersonFile;
    expect((demo.bundles['2026'] as WrappedBundle).demo).toBe(true);
    const index = JSON.parse(readFileSync(join(out, 'data/index.json'), 'utf8')) as { id: string; demo?: boolean }[];
    expect(index[0]).toMatchObject({ id: 'demo', demo: true });
    expect(index.length).toBe(2);
  });


  it('aplica las insignias y arquetipos propios del archivo de reglas', async () => {
    const dir = repo(); const out = tmp(); const cfgDir = tmp();
    writeFileSync(join(cfgDir, 'rules.yml'), `badges:\n  - id: mine\n    icon: flame\n    rarity: 1\n    name: { es: Mía, en: Mine }\n    description: { en: Any commit }\n    when: { metric: commits, gte: 1 }\narchetypes:\n  - id: only\n    emblem: storm\n    color: blue\n    rarity: 0\n    name: { en: Only one }\n    score: [{ metric: commits, weight: 1 }]\n`);
    const cfg = join(cfgDir, 'wrapped.yml');
    writeFileSync(cfg, `title: R\nrules: rules.yml\nperiod: { mode: calendar-year, year: 2026 }\nsources:\n  - type: git\n    path: ${JSON.stringify(dir)}\n`);
    await buildFromConfig(cfg, { out, now, log: () => {}, env: {} });
    const id = readdirSync(join(out, 'data/people'))[0] as string;
    const pf = JSON.parse(readFileSync(join(out, 'data/people', id), 'utf8')) as PersonFile;
    const p = (pf.bundles['2026'] as WrappedBundle).profile;
    expect(p.badges.map((b) => b.id)).toContain('mine');
    expect(p.custom.mine?.name).toEqual({ es: 'Mía', en: 'Mine' });
    expect(p.archetype).not.toBeNull();
    expect(p.custom[p.archetype?.id ?? '']?.name ?? 'serie').toBeDefined();
  });
});
