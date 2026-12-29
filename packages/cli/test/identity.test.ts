import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { parseConfig, type Account } from '@git-wrapped/core';
import { identifiable, publicAuth, publicIdentity, workerAccounts } from '../src/auth';
import { identify } from '../src/identity';
import { buildFromConfig } from '../src/pipeline';

const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
const spy = (fn: (url: string) => Response) => vi.fn(async (url: string, _init?: RequestInit) => fn(url));
const run = async (accounts: Account[], f: ReturnType<typeof spy>, yaml = 'title: X\n', env: Record<string, string> = {}) => {
  const logs: string[] = [];
  const who = await identify(accounts, parseConfig(yaml), { env, log: (m) => logs.push(m), fetch: f as unknown as typeof fetch });
  return { who, logs: logs.join('\n') };
};
const ana: Account = { platform: 'github', login: 'Ana' };
const person = (account: Account) => [{ file: 'f', key: 'k', accounts: [account] }];

describe('identificador numérico de las cuentas', () => {
  it('lo pide una vez por cuenta a la API de usuarios de cada plataforma', async () => {
    const f = spy((url) => reply(url.includes('/api/v4/') ? [{ username: 'Ana', id: 2 }] : { id: url.includes('/api/v1/') ? 3 : 1 }));
    const gitlab: Account = { platform: 'gitlab', host: 'gitlab.example.com', login: 'ana' };
    const gitea: Account = { platform: 'codeberg', login: 'ana' };
    const ghe: Account = { platform: 'github', host: 'ghe.example.com', login: 'ana' };
    const { who } = await run([ana, ana, gitlab, gitea, ghe, { platform: 'bitbucket', login: 'x' }], f);
    expect([who(ana).id, who(gitlab).id, who(gitea).id, who(ghe).id]).toEqual(['1', '2', '3', '1']);
    expect(f.mock.calls.map(([u]) => u)).toEqual([
      'https://api.github.com/users/Ana', 'https://gitlab.example.com/api/v4/users?username=ana',
      'https://codeberg.org/api/v1/users/ana', 'https://ghe.example.com/api/v3/users/ana',
    ]);
    for (const [, init] of f.mock.calls) expect(init?.redirect).toBe('error');
  });
  it('el token de una fuente solo se envía a su propio servidor', async () => {
    const f = spy((url) => reply(url.includes('/api/v4/') ? [{ username: 'ana', id: 2 }] : { id: 1 }));
    await run([ana, { platform: 'gitlab', host: 'gitlab.example.com', login: 'ana' }, { platform: 'gitlab', host: 'otro.example.org', login: 'ana' }], f,
      'sources:\n  - { type: gitlab, host: gitlab.example.com, groups: [g], token_env: GL }\n', { GL: 'glpat-secreto' });
    const sent = f.mock.calls.filter(([, init]) => JSON.stringify(init?.headers).includes('glpat-secreto')).map(([u]) => u);
    expect(sent).toEqual(['https://gitlab.example.com/api/v4/users?username=ana']);
  });
  it('un nombre reutilizado: con «id» fijado no se adopta el nuevo ni se entrega la clave', async () => {
    const pinned: Account = { ...ana, id: '1' };
    const { who, logs } = await run([pinned], spy(() => reply({ id: 999 })));
    expect(who(pinned)).toEqual({ id: '1', problem: 'changed' });
    expect(logs).toMatch(/«Ana».*otro identificador/);
    expect(logs).not.toContain('999');
    expect(workerAccounts(person(pinned), [], { identify: who }).accounts).toEqual({});
    expect(workerAccounts([], ['ana'], { identify: who, known: [pinned] })).toEqual({ accounts: {}, unresolved: ['ana'] });
    // La web publica el fijado: quien tiene ahora el nombre (999) no se reconoce.
    expect(await publicIdentity(pinned, who)).toBe('1');
  });
  it('con «id» fijado, un proveedor que no responde no cambia nada', async () => {
    const pinned: Account = { ...ana, id: '1' };
    const { who, logs } = await run([pinned], spy(() => reply({}, 500)));
    expect(workerAccounts(person(pinned), [], { identify: who }).accounts['github:ana']).toEqual({ file: 'f', key: 'k', admin: false, id: '1' });
    expect(logs).toBe('');
  });
  it('sin identificador no hay clave, y se avisa', async () => {
    for (const answer of [() => reply({}, 404), () => reply({ login: 'Ana' }), () => reply({ id: '1' }), () => { throw new Error('red'); }]) {
      const { who, logs } = await run([ana], spy(answer));
      expect(who(ana)).toEqual({ problem: 'unresolved' });
      expect(workerAccounts(person(ana), [], { identify: who }).accounts).toEqual({});
      expect(logs).toMatch(/no se ha podido saber el identificador/);
    }
    expect(workerAccounts(person(ana), []).accounts).toEqual({});
  });
  it('GitLab: un resultado de otro usuario no vale', async () => {
    const a: Account = { platform: 'gitlab', login: 'ana' };
    const { who } = await run([a], spy(() => reply([{ username: 'ana2', id: 5 }])));
    expect(who(a).problem).toBe('unresolved');
  });
  it('avisa de cuántas cuentas no tienen «id» fijado', async () => {
    const { logs } = await run([ana], spy(() => reply({ id: 1 })));
    expect(logs).toMatch(/1 cuentas sin «id» fijado/);
  });
  it('incluye las cuentas de quienes administran sin Wrapped', () => {
    const providers = publicAuth(parseConfig('auth:\n  gitlab: [{ host: gitlab.example.com, client_id: x }]\n')).providers;
    expect(identifiable([], ['boss', 'gitlab.example.com/lead'], { providers })).toMatchObject([{ platform: 'github', login: 'boss' }, { platform: 'gitlab', host: 'gitlab.example.com', login: 'lead' }]);
  });
});

describe('«id» en la configuración', () => {
  const yaml = (account: string) => `people:\n  - id: ana\n    name: Ana\n    accounts: [${account}]\n`;
  it('se admite como número o cadena de cifras en GitHub, GitLab y Gitea', () => {
    for (const account of ['{ platform: github, login: ana, id: 12 }', '{ platform: gitlab, login: ana, id: "12" }', '{ platform: codeberg, login: ana, id: 12 }']) {
      expect(parseConfig(yaml(account)).people[0]?.accounts[0]?.id).toBe('12');
    }
  });
  it('se rechaza si no es un entero positivo o la plataforma no lo usa', () => {
    for (const account of ['{ platform: github, login: ana, id: 0 }', '{ platform: github, login: ana, id: -1 }', '{ platform: github, login: ana, id: 1.5 }', '{ platform: github, login: ana, id: abc }', '{ platform: bitbucket, login: ana, id: 12 }', '{ platform: git, login: a@x.io, id: 12 }']) {
      expect(() => parseConfig(yaml(account)), account).toThrow(/id/);
    }
  });
});

describe('compilación con un nombre reutilizado', () => {
  it('una instancia cifrada deja fuera la cuenta cuyo identificador ha cambiado', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'gw-id-')); const out = mkdtempSync(join(tmpdir(), 'gw-id-out-'));
    const env = { ...process.env, GIT_AUTHOR_NAME: 'Ana', GIT_AUTHOR_EMAIL: 'ana@x.io', GIT_COMMITTER_NAME: 'Ana', GIT_COMMITTER_EMAIL: 'ana@x.io', GIT_AUTHOR_DATE: '2026-03-01T10:00:00+00:00', GIT_COMMITTER_DATE: '2026-03-01T10:00:00+00:00' };
    execFileSync('git', ['init', '-q', '-b', 'main', dir]);
    writeFileSync(join(dir, 'a.ts'), 'export const a = 1;\n');
    execFileSync('git', ['-C', dir, 'add', '-A']); execFileSync('git', ['-C', dir, 'commit', '-q', '-m', 'feat: a'], { env });
    const keysDir = mkdtempSync(join(tmpdir(), 'gw-id-keys-')); const cfg = join(keysDir, 'wrapped.yml');
    writeFileSync(cfg, `encrypt: true\nperiod: { mode: calendar-year, year: 2026 }\npeople_mode: list\npeople:\n  - id: ana\n    name: Ana\n    accounts: [{ platform: github, login: ana, id: 1 }, { platform: gitlab, login: ana, id: 2 }]\n    aliases: ["email:ana@x.io"]\nsources:\n  - type: git\n    path: ${JSON.stringify(dir)}\n`);
    const users = (async (url: string) => reply(url.includes('/api/v4/') ? [{ username: 'ana', id: 2 }] : { id: 999 })) as unknown as typeof fetch;
    const logs: string[] = [];
    await buildFromConfig(cfg, { out, keysOut: join(keysDir, 'keys.json'), now: new Date('2026-12-28T10:00:00Z'), env: {}, fetch: users, log: (m) => logs.push(m) });
    const accounts = JSON.parse(readFileSync(join(keysDir, 'worker-accounts.json'), 'utf8')) as Record<string, { id?: string }>;
    expect(Object.keys(accounts)).toEqual(['gitlab:gitlab.com:ana']);
    expect(accounts['gitlab:gitlab.com:ana']?.id).toBe('2');
    expect(logs.join('\n')).toMatch(/otro identificador/);
  });
});
