import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseConfig } from '@git-wrapped/core';
import { accountsWithoutRole, adminIdentities, publicAuth, workerAccounts, workerKey } from '../../src/access/auth';
import type { Identify } from '../../src/access/identity.types';
import { buildFromConfig } from '../../src/pipeline';

const now = new Date('2026-12-28T10:00:00Z');
/** All accounts have identifier “1”. */
const identify: Identify = () => ({ id: '1' });
/** The GitHub and GitLab users API: Ana-Dev is 11 and Ana-GL is 12. */
const users = (async (url: string) =>
  new Response(
    JSON.stringify(url.includes('/api/v4/users') ? [{ username: 'ana-gl', id: 12 }] : { id: 11 }),
  )) as unknown as typeof fetch;
const tmp = () => mkdtempSync(join(tmpdir(), 'gw-auth-'));

function repo(): string {
  const dir = tmp();
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: 'Ana Dev',
    GIT_AUTHOR_EMAIL: 'ana@x.io',
    GIT_COMMITTER_NAME: 'Ana Dev',
    GIT_COMMITTER_EMAIL: 'ana@x.io',
  };
  execFileSync('git', ['init', '-q', '-b', 'main', dir]);
  for (let i = 0; i < 3; i++) {
    writeFileSync(join(dir, `f${i}.ts`), `export const a${i} = ${i};\n`);
    execFileSync('git', ['-C', dir, 'add', '-A']);
    execFileSync('git', ['-C', dir, 'commit', '-q', '-m', `feat: ${i}`], {
      env: {
        ...env,
        GIT_AUTHOR_DATE: `2026-0${i + 1}-10T10:00:00+00:00`,
        GIT_COMMITTER_DATE: `2026-0${i + 1}-10T10:00:00+00:00`,
      },
    });
  }
  return dir;
}

const AUTH = `auth:
  github: { client_id: Iv1.abc, proxy: "https://wrapped-auth.example.workers.dev/" }
  gitlab: [{ host: GitLab.Example.com, client_id: xyz }]
  key_proxy: https://wrapped-auth.example.workers.dev
admins: [gitlab.example.com/Ana-GL]
`;
const PEOPLE = `people_mode: list
people:
  - id: ana
    name: Ana Dev
    accounts: [{ platform: github, login: Ana-Dev }, { platform: gitlab, host: gitlab.example.com, login: Ana-GL }]
    aliases: ["email:ana@x.io"]
`;

describe('auth: public data and Worker accounts', () => {
  it('publicAuth holds only public data, normalises and respects visible', () => {
    const cfg = parseConfig(AUTH);
    expect(publicAuth(cfg)).toEqual({
      providers: [
        {
          type: 'github',
          label: 'GitHub',
          clientId: 'Iv1.abc',
          proxy: 'https://wrapped-auth.example.workers.dev',
          order: 0,
        },
        { type: 'gitlab', label: 'gitlab.example.com', host: 'gitlab.example.com', clientId: 'xyz', order: 1 },
      ],
      github: { clientId: 'Iv1.abc', proxy: 'https://wrapped-auth.example.workers.dev' },
      gitlab: [{ host: 'gitlab.example.com', clientId: 'xyz' }],
      keyProxy: 'https://wrapped-auth.example.workers.dev',
    });
    expect(publicAuth(parseConfig('title: X\n'))).toEqual({});
    const hidden = parseConfig('auth:\n  providers: [{ type: gitlab, client_id: a, visible: false }]\n');
    expect(publicAuth(hidden)).toEqual({});
  });
  it('workerKey uses lower case and gitlab.com by default', () => {
    expect(workerKey({ platform: 'github', login: 'Ana-Dev' })).toBe('github:ana-dev');
    expect(workerKey({ platform: 'gitlab', login: 'Ana' })).toBe('gitlab:gitlab.com:ana');
    expect(workerKey({ platform: 'gitlab', host: 'GitLab.X.org', login: 'Ana' })).toBe('gitlab:gitlab.x.org:ana');
  });
  it('workerAccounts ignores git accounts and marks the administrators', () => {
    const { accounts: m } = workerAccounts(
      [
        {
          accounts: [
            { platform: 'git', login: 'x' },
            { platform: 'github', login: 'Bo' },
          ],
          file: 'f1',
          key: 'k1',
        },
        { accounts: [{ platform: 'gitlab', host: 'g.org', login: 'cy' }], file: 'f2', key: 'k2' },
      ],
      ['bo'],
      { identify },
    );
    expect(m).toEqual({
      'github:bo': { file: 'f1', key: 'k1', admin: true, id: '1' },
      'gitlab:g.org:cy': { file: 'f2', key: 'k2', admin: false, id: '1' },
    });
  });
});

describe('auth: generated site', () => {
  it('writes auth, admins and the accounts of each person in the index', async () => {
    const dir = repo();
    const out = tmp();
    const cfgDir = tmp();
    const cfg = join(cfgDir, 'wrapped.yml');
    writeFileSync(
      cfg,
      `period: { mode: calendar-year, year: 2026 }\n${AUTH}${PEOPLE}sources:\n  - type: git\n    path: ${JSON.stringify(dir)}\n`,
    );
    await buildFromConfig(cfg, { fetch: users, out, now, log: () => {}, env: {} });
    const conf = JSON.parse(readFileSync(join(out, 'data/config.json'), 'utf8'));
    expect(conf.auth.providers.map((p: { type: string }) => p.type)).toEqual(['github', 'gitlab']);
    expect(conf.auth.github).toEqual({ clientId: 'Iv1.abc', proxy: 'https://wrapped-auth.example.workers.dev' });
    expect(conf.auth.keyProxy).toBe('https://wrapped-auth.example.workers.dev');
    expect(conf.admins).toEqual(['gitlab.example.com/Ana-GL']);
    expect(JSON.stringify(conf)).not.toMatch(/secret/i);
    const index = JSON.parse(readFileSync(join(out, 'data/index.json'), 'utf8')) as {
      id: string;
      accounts: unknown[];
    }[];
    expect(index[0]?.accounts).toEqual([
      { platform: 'github', login: 'Ana-Dev', uid: '11' },
      { platform: 'gitlab', host: 'gitlab.example.com', login: 'Ana-GL', uid: '12' },
    ]);
    expect(conf.adminIds).toEqual({ 'gitlab.example.com/Ana-GL': ['12'] });
    expect(existsSync(join(out, 'worker-accounts.json'))).toBe(false);
  });
  it('without configuration, auth stays empty', async () => {
    const dir = repo();
    const out = tmp();
    const cfgDir = tmp();
    const cfg = join(cfgDir, 'wrapped.yml');
    writeFileSync(
      cfg,
      `period: { mode: calendar-year, year: 2026 }\nsources:\n  - type: git\n    path: ${JSON.stringify(dir)}\n`,
    );
    await buildFromConfig(cfg, { fetch: users, out, now, log: () => {}, env: {} });
    const conf = JSON.parse(readFileSync(join(out, 'data/config.json'), 'utf8'));
    expect(conf.auth).toEqual({});
    expect(conf.admins).toEqual([]);
  });
  it('an encrypted instance writes worker-accounts.json next to the keys and does not publish it', async () => {
    const dir = repo();
    const out = tmp();
    const cfgDir = tmp();
    const cfg = join(cfgDir, 'wrapped.yml');
    const keysDir = join(tmp(), 'secretos');
    const keysOut = join(keysDir, 'keys.json');
    writeFileSync(
      cfg,
      `encrypt: true\nperiod: { mode: calendar-year, year: 2026 }\n${AUTH}${PEOPLE}sources:\n  - type: git\n    path: ${JSON.stringify(dir)}\n`,
    );
    const logs: string[] = [];
    await buildFromConfig(cfg, {
      fetch: users,
      out,
      keysOut,
      now,
      log: (m) => logs.push(m),
      env: { WRAPPED_MASTER_KEY: 'A'.repeat(43) },
    });
    expect(logs.filter((m) => m.includes('the administrator role belongs to each account'))).toEqual([
      expect.stringContaining('“ana-dev”'),
    ]);
    const keys = JSON.parse(readFileSync(keysOut, 'utf8')) as { people: Record<string, { file: string; key: string }> };
    const acc = JSON.parse(readFileSync(join(keysDir, 'worker-accounts.json'), 'utf8')) as Record<
      string,
      { file: string; key: string; admin: boolean }
    >;
    const ana = keys.people.ana as { file: string; key: string };
    expect(acc).toEqual({
      'github:ana-dev': { file: ana.file, key: ana.key, admin: false, id: '11' },
      'gitlab:gitlab.example.com:ana-gl': { file: ana.file, key: ana.key, admin: true, id: '12' },
    });
    const secrets = JSON.parse(readFileSync(join(keysDir, 'worker-secrets.json'), 'utf8')) as Record<string, string>;
    expect(secrets.ACCOUNTS_PARTS).toBe('1');
    expect(JSON.parse(secrets.ACCOUNTS_1 as string)).toEqual(acc);
    expect(existsSync(join(out, 'worker-accounts.json'))).toBe(false);
    expect(existsSync(join(out, 'worker-secrets.json'))).toBe(false);
    expect(existsSync(join(out, 'data/index.json'))).toBe(false);
    const conf = JSON.stringify(JSON.parse(readFileSync(join(out, 'data/config.json'), 'utf8')));
    expect(conf).not.toContain(ana.key);
  });
  it('without --keys-out no accounts file is written', async () => {
    const dir = repo();
    const out = tmp();
    const cfgDir = tmp();
    const cfg = join(cfgDir, 'wrapped.yml');
    writeFileSync(
      cfg,
      `encrypt: true\nperiod: { mode: calendar-year, year: 2026 }\n${PEOPLE}sources:\n  - type: git\n    path: ${JSON.stringify(dir)}\n`,
    );
    await buildFromConfig(cfg, { fetch: users, out, now, log: () => {}, env: {} });
    expect(existsSync(join(cfgDir, 'worker-accounts.json'))).toBe(false);
  });
});

describe('auth: providers and accounts of the new platforms', () => {
  const cfg = parseConfig(`auth:
  key_proxy: https://auth.example.org
  providers:
    - { type: gitea, host: Git.Example.com, client_id: g }
    - { type: codeberg, client_id: c }
    - { type: bitbucket, client_id: b, proxy: "https://auth.example.org/" }
    - { type: azure-devops, client_id: a, tenant: contoso.onmicrosoft.com }
admins: []
`);
  it('publishes the providers with server, tenant and service, never secrets', () => {
    const pub = publicAuth(cfg);
    expect(pub.providers).toEqual([
      { type: 'gitea', label: 'git.example.com', host: 'git.example.com', clientId: 'g', order: 0 },
      { type: 'codeberg', label: 'Codeberg', host: 'codeberg.org', clientId: 'c', order: 1 },
      { type: 'bitbucket', label: 'Bitbucket Cloud', clientId: 'b', proxy: 'https://auth.example.org', order: 2 },
      { type: 'azure-devops', label: 'Azure DevOps', tenant: 'contoso.onmicrosoft.com', clientId: 'a', order: 3 },
    ]);
    expect(pub.github).toBeUndefined();
  });
  it('the accounts of each platform have their lookup key and are shared among Gitea, Forgejo and Codeberg', () => {
    expect(workerKey({ platform: 'codeberg', login: 'Ana' })).toBe('gitea:codeberg.org:ana');
    expect(workerKey({ platform: 'forgejo', host: 'git.example.com', login: 'Ana' })).toBe('gitea:git.example.com:ana');
    expect(workerKey({ platform: 'bitbucket', login: 'AnaP' })).toBe('bitbucket:bitbucket.org:anap');
    expect(workerKey({ platform: 'azure-devops', login: 'Ana@Contoso.com' })).toBeUndefined();
    expect(
      workerKey({
        platform: 'azure-devops',
        login: 'ana@contoso.com',
        tenant: 'AAAAAAAA-0000-0000-0000-000000000001',
        subject: 'BBBBBBBB-0000-0000-0000-000000000002',
      }),
    ).toBe('azure-devops:aaaaaaaa-0000-0000-0000-000000000001:bbbbbbbb-0000-0000-0000-000000000002');
    expect(
      workerAccounts([{ file: 'f', key: 'k', accounts: [{ platform: 'azure-devops', login: 'ana@contoso.com' }] }], [])
        .accounts,
    ).toEqual({});
    expect(
      workerAccounts(
        [{ file: 'f', key: 'k', accounts: [{ platform: 'bitbucket', login: '557058:Ana-ID' }] }],
        ['bitbucket.org/557058:ana-id'],
      ).accounts,
    ).toEqual({ 'bitbucket:bitbucket.org:557058:ana-id': { file: 'f', key: 'k', admin: true } });
    const map = workerAccounts(
      [
        {
          file: 'f',
          key: 'k',
          accounts: [
            { platform: 'gitea', host: 'git.example.com', login: 'ana' },
            { platform: 'gerrit', host: 'g.example.com', login: 'ana' },
            { platform: 'git', login: 'ana@x.io' },
            { platform: 'bitbucket', login: 'anap' },
          ],
        },
      ],
      ['git.example.com/ana'],
      { identify },
    ).accounts;
    expect(map).toEqual({
      'gitea:git.example.com:ana': { file: 'f', key: 'k', admin: true, id: '1' },
      'bitbucket:bitbucket.org:anap': { file: 'f', key: 'k', admin: false },
    });
  });
});

describe('administration on platforms with a server', () => {
  it('“server/user” marks the account as administrator in the key service', () => {
    const m = workerAccounts(
      [{ accounts: [{ platform: 'codeberg', login: 'Ana' }], file: 'f', key: 'k' }],
      ['codeberg.org/ana'],
      { identify },
    ).accounts;
    expect(m['gitea:codeberg.org:ana']?.admin).toBe(true);
  });
});

describe('admins: the role belongs to the account, not the person', () => {
  const identify = () => ({ id: '7' });
  const ana = {
    file: 'f',
    key: 'k',
    accounts: [
      { platform: 'github' as const, login: 'Ana' },
      { platform: 'gitlab' as const, login: 'ana-old' },
      { platform: 'git' as const, login: 'ana@x.io' },
    ],
  };
  const roles = (list: string[]) =>
    Object.fromEntries(
      Object.entries(workerAccounts([ana], list, { identify }).accounts).map(([k, v]) => [k, [v.file, v.admin]]),
    );

  it('the other accounts of an administrator open their Wrapped without the role', () => {
    expect(roles(['ana'])).toEqual({ 'github:ana': ['f', true], 'gitlab:gitlab.com:ana-old': ['f', false] });
    expect(roles(['gitlab.com/ana-old'])).toEqual({
      'github:ana': ['f', false],
      'gitlab:gitlab.com:ana-old': ['f', true],
    });
    expect(roles(['ana', 'gitlab.com/ana-old'])).toEqual({
      'github:ana': ['f', true],
      'gitlab:gitlab.com:ana-old': ['f', true],
    });
  });

  it('names the accounts of an administrator that do not have the role', () => {
    const bo = {
      accounts: [
        { platform: 'github' as const, login: 'bo' },
        { platform: 'gitlab' as const, login: 'bo' },
      ],
    };
    expect(accountsWithoutRole([ana, bo], ['ANA'])).toEqual(['gitlab.com/ana-old']);
    expect(accountsWithoutRole([ana, bo], ['ana', 'gitlab.com/ana-old'])).toEqual([]);
    expect(accountsWithoutRole([ana, bo], [])).toEqual([]);
  });

  it('an unencrypted site publishes only the identifier of the account written', async () => {
    const ids = await adminIdentities(['ana'], (a) => ({ id: a.platform === 'github' ? '1' : '2' }), {
      known: ana.accounts,
    });
    expect(ids).toEqual({ ana: ['1'] });
  });
});

describe('admins: a bare name is only a github.com account', () => {
  const G = 'aaaaaaaa-0000-0000-0000-000000000001';
  const person = (file: string, account: Parameters<typeof workerAccounts>[0][number]['accounts'][number]) => ({
    file,
    key: 'k',
    accounts: [account],
  });
  const admins = (list: string[], people: Parameters<typeof workerAccounts>[0]) =>
    Object.fromEntries(
      Object.entries(workerAccounts(people, list, { identify }).accounts)
        .filter(([, v]) => v.file)
        .map(([k, v]) => [k, v.admin]),
    );
  it('the same “ana” on another platform or on GitHub Enterprise does not administer', () => {
    expect(
      admins(
        ['ana'],
        [
          person('a', { platform: 'github', login: 'Ana' }),
          person('b', { platform: 'gitlab', login: 'ana' }),
          person('c', { platform: 'gitea', host: 'git.example.com', login: 'ana' }),
          person('d', { platform: 'bitbucket', login: 'ana' }),
          person('e', { platform: 'codeberg', login: 'ana' }),
          person('f', { platform: 'github', host: 'ghe.example.com', login: 'ana' }),
          person('g', { platform: 'azure-devops', login: 'ana', tenant: G, subject: G }),
        ],
      ),
    ).toEqual({
      'github:ana': true,
      'gitlab:gitlab.com:ana': false,
      'gitea:git.example.com:ana': false,
      'bitbucket:bitbucket.org:ana': false,
      'gitea:codeberg.org:ana': false,
      'github:ghe.example.com:ana': false,
      [`azure-devops:${G}:${G}`]: false,
    });
  });
  it('“server/user” only counts on that server', () => {
    expect(
      admins(
        ['GitLab.example.com/Ana'],
        [
          person('a', { platform: 'gitlab', host: 'gitlab.example.com', login: 'ana' }),
          person('b', { platform: 'gitlab', login: 'ana' }),
          person('c', { platform: 'github', login: 'ana' }),
        ],
      ),
    ).toEqual({ 'gitlab:gitlab.example.com:ana': true, 'gitlab:gitlab.com:ana': false, 'github:ana': false });
  });
  it('the documented forms of each platform', () => {
    expect(
      admins(
        [
          'gitlab.com/ana',
          'codeberg.org/bo',
          'git.example.com/cy',
          'bitbucket.org/557058:dee',
          'dev.azure.com/eve@example.com',
          'ghe.example.com/fay',
        ],
        [
          person('a', { platform: 'gitlab', login: 'ana' }),
          person('b', { platform: 'codeberg', login: 'bo' }),
          person('c', { platform: 'forgejo', host: 'git.example.com', login: 'cy' }),
          person('d', { platform: 'bitbucket', login: '557058:Dee' }),
          person('e', { platform: 'azure-devops', login: 'Eve@example.com', tenant: G, subject: G }),
          person('f', { platform: 'github', host: 'ghe.example.com', login: 'fay' }),
        ],
      ),
    ).toEqual({
      'gitlab:gitlab.com:ana': true,
      'gitea:codeberg.org:bo': true,
      'gitea:git.example.com:cy': true,
      'bitbucket:bitbucket.org:557058:dee': true,
      [`azure-devops:${G}:${G}`]: true,
      'github:ghe.example.com:fay': true,
    });
  });
});

describe('encrypted instance: neither the master key in the files nor names in the site', () => {
  const build = async (yaml: string, env: Record<string, string>, keys = true) => {
    const dir = repo();
    const out = tmp();
    const cfgDir = tmp();
    const cfg = join(cfgDir, 'wrapped.yml');
    const keysDir = join(tmp(), 'secretos');
    const keysOut = join(keysDir, 'keys.json');
    const logs: string[] = [];
    writeFileSync(
      cfg,
      `encrypt: true\nperiod: { mode: calendar-year, year: 2026 }\n${yaml}${PEOPLE}sources:\n  - type: git\n    path: ${JSON.stringify(dir)}\n`,
    );
    await buildFromConfig(cfg, { fetch: users, out, now, env, log: (m) => logs.push(m), ...(keys ? { keysOut } : {}) });
    return { out, keysDir, keysOut, logs: logs.join('\n') };
  };
  const env = { WRAPPED_MASTER_KEY: 'M'.repeat(43) };

  it('the keys file holds only the people, never the master key', async () => {
    const { keysDir, keysOut } = await build(AUTH, env);
    const text = readFileSync(keysOut, 'utf8');
    expect(Object.keys(JSON.parse(text))).toEqual(['people']);
    expect(text + readFileSync(join(keysDir, 'worker-accounts.json'), 'utf8')).not.toContain(env.WRAPPED_MASTER_KEY);
  });
  it.skipIf(process.platform === 'win32')('only their owner can read the key files', async () => {
    const { keysDir, keysOut } = await build(AUTH, env);
    for (const f of [keysOut, join(keysDir, 'worker-accounts.json')]) expect(statSync(f).mode & 0o777).toBe(0o600);
  });
  it('with requireMasterKey, an encrypted instance without a master key is not built and writes no keys', async () => {
    const dir = tmp();
    const cfg = join(dir, 'wrapped.yml');
    writeFileSync(cfg, 'encrypt: true\nsources:\n  - { type: git, path: ./no-se-lee }\n');
    const out = tmp();
    const keysOut = join(tmp(), 'keys.json');
    for (const env of [{}, { WRAPPED_MASTER_KEY: '' }]) {
      await expect(
        buildFromConfig(cfg, { out, keysOut, now, env, log: () => {}, requireMasterKey: true }),
      ).rejects.toThrow(/WRAPPED_MASTER_KEY is missing/);
    }
    expect(existsSync(keysOut)).toBe(false);
    expect(readdirSync(out)).toEqual([]);
  });
  it('without WRAPPED_MASTER_KEY it says how to create it and writes no key to the log', async () => {
    const { keysOut, logs } = await build(AUTH, {});
    expect(logs).toMatch(/WRAPPED_MASTER_KEY.*randomBytes\(32\)/);
    const ana = (JSON.parse(readFileSync(keysOut, 'utf8')) as { people: Record<string, { key: string }> }).people.ana!;
    expect(logs).not.toContain(ana.key);
  });
  it('config.json does not publish who administers', async () => {
    const { out } = await build(AUTH, env);
    const text = readFileSync(join(out, 'data/config.json'), 'utf8');
    expect(JSON.parse(text).admins).toEqual([]);
    expect(text.toLowerCase()).not.toContain('ana-gl');
  });
  it('warns if there are administrators and no key service', async () => {
    expect((await build('admins: [ana-dev]\n', env)).logs).toMatch(/nobody will be able to enter the administration/);
    expect((await build(AUTH, env)).logs).not.toMatch(/nobody will be able to enter/);
  });
});

describe('an administrator without a Wrapped', () => {
  const providers = publicAuth(
    parseConfig(
      'auth:\n  gitlab: [{ host: gitlab.example.com, client_id: x }]\n  providers: [{ type: gitea, host: git.example.com, client_id: g }]\n',
    ),
  ).providers;
  const G = 'aaaaaaaa-0000-0000-0000-000000000001';

  it('gets in the key service an entry with the role only', () => {
    const { accounts, unresolved } = workerAccounts(
      [],
      ['Boss', 'gitlab.example.com/Lead', 'git.example.com/cy', 'codeberg.org/bo', 'dev.azure.com/eve@example.com'],
      {
        providers,
        identify,
        known: [{ platform: 'azure-devops', login: 'Eve@example.com', tenant: G, subject: G }],
      },
    );
    expect(accounts).toEqual({
      'github:boss': { admin: true, id: '1' },
      'gitlab:gitlab.example.com:lead': { admin: true, id: '1' },
      'gitea:git.example.com:cy': { admin: true, id: '1' },
      'gitea:codeberg.org:bo': { admin: true, id: '1' },
      [`azure-devops:${G}:${G}`]: { admin: true },
    });
    expect(unresolved).toEqual([]);
  });
  it('points out the entries whose account cannot be known', () => {
    expect(
      workerAccounts([], ['dev.azure.com/eve@example.com', 'unknown.example.org/ana', 'ana@x.io'], { providers }),
    ).toEqual({ accounts: {}, unresolved: ['dev.azure.com/eve@example.com', 'unknown.example.org/ana', 'ana@x.io'] });
  });
});
