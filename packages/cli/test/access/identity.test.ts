import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { generateKeyPairSync } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { parseConfig, type Account } from '@git-wrapped/core';
import { appTokens } from '../../src/access/app-token';
import { identifiable, publicAuth, publicIdentity, workerAccounts } from '../../src/access/auth';
import { identify } from '../../src/access/identity';
import { buildFromConfig } from '../../src/pipeline';

const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
const spy = (fn: (url: string) => Response) => vi.fn(async (url: string, _init?: RequestInit) => fn(url));
const quick = { sleep: async () => {} };
type Extra = Partial<Pick<Parameters<typeof identify>[2], 'strict' | 'unused' | 'seen' | 'wait' | 'lang'>>;
const run = async (
  accounts: Account[],
  f: ReturnType<typeof spy>,
  yaml = 'title: X\n',
  env: Record<string, string> = {},
  extra: Extra = {},
) => {
  const logs: string[] = [];
  const log = (m: string) => {
    logs.push(m);
  };
  const tokens = appTokens(env, { fetch: f as unknown as typeof fetch, log });
  const who = await identify(accounts, parseConfig(yaml), {
    env,
    log,
    tokens,
    fetch: f as unknown as typeof fetch,
    wait: () => quick,
    ...extra,
  });
  return { who, logs: logs.join('\n'), tokens };
};
const appEnv = {
  GITHUB_APP_ID: '1',
  GITHUB_APP_PRIVATE_KEY: generateKeyPairSync('rsa', { modulusLength: 2048 })
    .privateKey.export({ type: 'pkcs8', format: 'pem' })
    .toString(),
};
/** The GitHub API for an App: installation, token and users. */
const appApi = (users: (url: string) => Response) =>
  spy((url) =>
    url.endsWith('/installation')
      ? reply({ id: 7, permissions: { contents: 'read', pull_requests: 'read', issues: 'read', metadata: 'read' } })
      : url.endsWith('/access_tokens')
        ? reply({ token: 'ghs_de_la_app_0123456789', expires_at: new Date(Date.now() + 3_600_000).toISOString() }, 201)
        : users(url),
  );
const asked = (f: ReturnType<typeof spy>, end: string) => f.mock.calls.filter(([u]) => u.endsWith(end)).length;
const ana: Account = { platform: 'github', login: 'Ana' };
const person = (account: Account) => [{ file: 'f', key: 'k', accounts: [account] }];

describe('numeric identifier of the accounts', () => {
  it('asks the users API of each platform once per account', async () => {
    const f = spy((url) =>
      reply(url.includes('/api/v4/') ? [{ username: 'Ana', id: 2 }] : { id: url.includes('/api/v1/') ? 3 : 1 }),
    );
    const gitlab: Account = { platform: 'gitlab', host: 'gitlab.example.com', login: 'ana' };
    const gitea: Account = { platform: 'codeberg', login: 'ana' };
    const ghe: Account = { platform: 'github', host: 'ghe.example.com', login: 'ana' };
    const { who } = await run([ana, ana, gitlab, gitea, ghe, { platform: 'bitbucket', login: 'x' }], f);
    expect([who(ana).id, who(gitlab).id, who(gitea).id, who(ghe).id]).toEqual(['1', '2', '3', '1']);
    expect(f.mock.calls.map(([u]) => u)).toEqual([
      'https://api.github.com/users/Ana',
      'https://gitlab.example.com/api/v4/users?username=ana',
      'https://codeberg.org/api/v1/users/ana',
      'https://ghe.example.com/api/v3/users/ana',
    ]);
    for (const [, init] of f.mock.calls) expect(init?.redirect).toBe('manual');
  });
  it('does not follow a redirect to another server', async () => {
    const f = spy(() => new Response(null, { status: 302, headers: { location: 'https://evil.example/users/Ana' } }));
    const { who, logs } = await run([ana], f);
    expect(who(ana)).toEqual({ problem: 'unresolved' });
    expect(f.mock.calls.map(([u]) => u)).toEqual(['https://api.github.com/users/Ana']);
    expect(logs).toMatch(/another server blocked/);
  });
  it('with a GitHub App, all the accounts of a source use a single token, which is noted', async () => {
    const f = appApi((url) => reply({ id: url.length }));
    const accounts: Account[] = ['ana', 'bo', 'cris', 'dani', 'eva', 'fran'].map((login) => ({
      platform: 'github',
      login,
    }));
    const { tokens } = await run(accounts, f, 'sources:\n  - { type: github, org: acme }\n', appEnv);
    expect(asked(f, '/access_tokens')).toBe(1);
    expect(asked(f, '/installation')).toBe(1);
    const users = f.mock.calls.filter(([u]) => u.includes('/users/'));
    expect(users).toHaveLength(6);
    for (const [, init] of users) expect(JSON.stringify(init?.headers)).toContain('Bearer ghs_de_la_app_0123456789');
    expect([...tokens.minted]).toEqual(['ghs_de_la_app_0123456789']);
  });
  it('a rate limit or a passing failure is retried', async () => {
    for (const status of [429, 503]) {
      let calls = 0;
      const f = spy(() => (++calls === 1 ? reply({ message: 'rate limit' }, status) : reply({ id: 4 })));
      const { who, logs } = await run([ana], f, 'title: X\n', {}, { strict: true });
      expect(who(ana)).toEqual({ id: '4' });
      expect(calls).toBe(2);
      expect(logs).not.toMatch(/could not be/);
    }
  });
  it('if the provider keeps failing, an encrypted instance stops instead of publishing without that account', async () => {
    for (const status of [500, 429, 401]) {
      await expect(
        run(
          [ana],
          spy(() => reply({}, status)),
          'title: X\n',
          {},
          { strict: true },
        ),
      ).rejects.toThrow(new RegExp(`Accounts without a fixed “id”[^]*: 1\\.[^]*“Ana”[^]*HTTP ${status}`));
    }
    await expect(
      run(
        [ana],
        spy(() => reply({ login: 'Ana' })),
        'title: X\n',
        {},
        { strict: true },
      ),
    ).rejects.toThrow(/carries no identifier/);
    // Without keys to publish it warns and goes on.
    const open = await run(
      [ana],
      spy(() => reply({}, 500)),
    );
    expect(open.who(ana)).toEqual({ problem: 'unresolved' });
    expect(open.logs).toMatch(/the identifier of the account .* could not be read/);
  });
  it('at the first final failure of a server it stops asking it, without stopping asking the others', async () => {
    const many: Account[] = Array.from({ length: 20 }, (_, i) => ({ platform: 'github', login: `u${i}` }));
    const gitlab: Account = { platform: 'gitlab', login: 'ana' };
    const f = spy((url) => (url.includes('/api/v4/') ? reply([{ username: 'ana', id: 2 }]) : reply({}, 401)));
    await expect(
      run([...many.slice(0, 10), gitlab, ...many.slice(10)], f, 'title: X\n', {}, { strict: true }),
    ).rejects.toThrow(/Accounts without a fixed “id”[^]*: 20\./);
    // The four that were already in flight and, after them, only those of the other server.
    expect(f.mock.calls.filter(([u]) => new URL(u).host === 'api.github.com')).toHaveLength(4);
    expect(f.mock.calls.filter(([u]) => u.includes('/api/v4/'))).toHaveLength(1);
  });
  it('an account that does not exist is left out with a warning, also in an encrypted instance', async () => {
    const { who, logs } = await run(
      [ana],
      spy(() => reply({}, 404)),
      'title: X\n',
      {},
      { strict: true },
    );
    expect(who(ana)).toEqual({ problem: 'unresolved' });
    expect(logs).toMatch(/“Ana”.*the provider does not find it/);
    const gitlab: Account = { platform: 'gitlab', login: 'ana' };
    expect(
      (
        await run(
          [gitlab],
          spy(() => reply([])),
          'title: X\n',
          {},
          { strict: true },
        )
      ).logs,
    ).toMatch(/does not find it/);
  });
  it('does not ask again for what collection already read, and the fixed one still rules', async () => {
    const f = spy(() => reply({ id: 1 }));
    const pinned: Account = { platform: 'github', login: 'bo', id: '2' };
    const { who } = await run(
      [ana, pinned],
      f,
      'title: X\n',
      {},
      {
        seen: new Map([
          ['github:ana', '8'],
          ['github:bo', '9'],
        ]),
      },
    );
    expect(f).not.toHaveBeenCalled();
    expect(who(ana)).toEqual({ id: '8' });
    expect(who(pinned)).toEqual({ id: '2', problem: 'changed' });
  });
  it('the token of a source is only sent to its own server', async () => {
    const f = spy((url) => reply(url.includes('/api/v4/') ? [{ username: 'ana', id: 2 }] : { id: 1 }));
    await run(
      [
        ana,
        { platform: 'gitlab', host: 'gitlab.example.com', login: 'ana' },
        { platform: 'gitlab', host: 'otro.example.org', login: 'ana' },
      ],
      f,
      'sources:\n  - { type: gitlab, host: gitlab.example.com, groups: [g], token_env: GL }\n',
      { GL: 'glpat-secreto' },
    );
    const sent = f.mock.calls
      .filter(([, init]) => JSON.stringify(init?.headers).includes('glpat-secreto'))
      .map(([u]) => u);
    expect(sent).toEqual(['https://gitlab.example.com/api/v4/users?username=ana']);
  });
  it('a reused name: with a fixed “id” the new one is not adopted and no key is handed out', async () => {
    const pinned: Account = { ...ana, id: '1' };
    const { who, logs } = await run(
      [pinned],
      spy(() => reply({ id: 999 })),
    );
    expect(who(pinned)).toEqual({ id: '1', problem: 'changed' });
    expect(logs).toMatch(/“Ana”.*identifier other than/);
    expect(logs).not.toContain('999');
    expect(workerAccounts(person(pinned), [], { identify: who }).accounts).toEqual({});
    expect(workerAccounts([], ['ana'], { identify: who, known: [pinned] })).toEqual({
      accounts: {},
      unresolved: ['ana'],
    });
    // The web publishes the fixed one: whoever has the name now (999) is not recognised.
    expect(await publicIdentity(pinned, who)).toBe('1');
  });
  it('with a fixed “id”, a provider that does not answer changes nothing', async () => {
    const pinned: Account = { ...ana, id: '1' };
    const { who, logs } = await run(
      [pinned],
      spy(() => reply({}, 500)),
    );
    expect(workerAccounts(person(pinned), [], { identify: who }).accounts['github:ana']).toEqual({
      file: 'f',
      key: 'k',
      admin: false,
      id: '1',
    });
    expect(logs).toBe('');
  });
  it('without identifier there is no key, and it warns', async () => {
    for (const answer of [
      () => reply({}, 404),
      () => reply({ login: 'Ana' }),
      () => reply({ id: '1' }),
      (): Response => {
        throw new Error('red');
      },
    ]) {
      const { who, logs } = await run([ana], spy(answer));
      expect(who(ana)).toEqual({ problem: 'unresolved' });
      expect(workerAccounts(person(ana), [], { identify: who }).accounts).toEqual({});
      expect(logs).toMatch(/the identifier of the account .* could not be read/);
    }
    expect(workerAccounts(person(ana), []).accounts).toEqual({});
  });
  it('GitLab: a result of another user does not count', async () => {
    const a: Account = { platform: 'gitlab', login: 'ana' };
    const { who } = await run(
      [a],
      spy(() => reply([{ username: 'ana2', id: 5 }])),
    );
    expect(who(a).problem).toBe('unresolved');
  });
  it('warns how many accounts have no fixed “id”', async () => {
    const { logs } = await run(
      [ana],
      spy(() => reply({ id: 1 })),
    );
    expect(logs).toMatch(/accounts without a fixed “id”: 1\./);
  });
  it('includes the accounts of administrators without a Wrapped', () => {
    const providers = publicAuth(
      parseConfig('auth:\n  gitlab: [{ host: gitlab.example.com, client_id: x }]\n'),
    ).providers;
    expect(identifiable([], ['boss', 'gitlab.example.com/lead'], { providers })).toMatchObject([
      { platform: 'github', login: 'boss' },
      { platform: 'gitlab', host: 'gitlab.example.com', login: 'lead' },
    ]);
  });
});

describe('“id” in the configuration', () => {
  const yaml = (account: string) => `people:\n  - id: ana\n    name: Ana\n    accounts: [${account}]\n`;
  it('is accepted as a number or string of digits on GitHub, GitLab and Gitea', () => {
    for (const account of [
      '{ platform: github, login: ana, id: 12 }',
      '{ platform: gitlab, login: ana, id: "12" }',
      '{ platform: codeberg, login: ana, id: 12 }',
    ]) {
      expect(parseConfig(yaml(account)).people[0]?.accounts[0]?.id).toBe('12');
    }
  });
  it('is rejected if not a positive integer or the platform does not use it', () => {
    for (const account of [
      '{ platform: github, login: ana, id: 0 }',
      '{ platform: github, login: ana, id: -1 }',
      '{ platform: github, login: ana, id: 1.5 }',
      '{ platform: github, login: ana, id: abc }',
      '{ platform: bitbucket, login: ana, id: 12 }',
      '{ platform: git, login: a@x.io, id: 12 }',
    ]) {
      expect(() => parseConfig(yaml(account)), account).toThrow(/id/);
    }
  });
});

describe('build with a reused name', () => {
  it('an encrypted instance leaves out the account whose identifier has changed', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'gw-id-'));
    const out = mkdtempSync(join(tmpdir(), 'gw-id-out-'));
    const env = {
      ...process.env,
      GIT_AUTHOR_NAME: 'Ana',
      GIT_AUTHOR_EMAIL: 'ana@x.io',
      GIT_COMMITTER_NAME: 'Ana',
      GIT_COMMITTER_EMAIL: 'ana@x.io',
      GIT_AUTHOR_DATE: '2026-03-01T10:00:00+00:00',
      GIT_COMMITTER_DATE: '2026-03-01T10:00:00+00:00',
    };
    execFileSync('git', ['init', '-q', '-b', 'main', dir]);
    writeFileSync(join(dir, 'a.ts'), 'export const a = 1;\n');
    execFileSync('git', ['-C', dir, 'add', '-A']);
    execFileSync('git', ['-C', dir, 'commit', '-q', '-m', 'feat: a'], { env });
    const keysDir = mkdtempSync(join(tmpdir(), 'gw-id-keys-'));
    const cfg = join(keysDir, 'wrapped.yml');
    writeFileSync(
      cfg,
      `encrypt: true\nperiod: { mode: calendar-year, year: 2026 }\npeople_mode: list\npeople:\n  - id: ana\n    name: Ana\n    accounts: [{ platform: github, login: ana, id: 1 }, { platform: gitlab, login: ana, id: 2 }]\n    aliases: ["email:ana@x.io"]\nsources:\n  - type: git\n    path: ${JSON.stringify(dir)}\n`,
    );
    const users = (async (url: string) =>
      reply(url.includes('/api/v4/') ? [{ username: 'ana', id: 2 }] : { id: 999 })) as unknown as typeof fetch;
    const logs: string[] = [];
    await buildFromConfig(cfg, {
      out,
      keysOut: join(keysDir, 'keys.json'),
      now: new Date('2026-12-28T10:00:00Z'),
      env: {},
      fetch: users,
      log: (m) => logs.push(m),
    });
    const accounts = JSON.parse(readFileSync(join(keysDir, 'worker-accounts.json'), 'utf8')) as Record<
      string,
      { id?: string }
    >;
    expect(Object.keys(accounts)).toEqual(['gitlab:gitlab.com:ana']);
    expect(accounts['gitlab:gitlab.com:ana']?.id).toBe('2');
    expect(logs.join('\n')).toMatch(/identifier other than/);
  });
});

describe('encrypted build and its identity requests', () => {
  const setup = (yaml: string) => {
    const dir = mkdtempSync(join(tmpdir(), 'gw-id-all-'));
    const cfg = join(dir, 'wrapped.yml');
    writeFileSync(cfg, `encrypt: true\nperiod: { mode: calendar-year, year: 2026 }\n${yaml}`);
    return {
      cfg,
      out: mkdtempSync(join(tmpdir(), 'gw-id-all-out-')),
      keysOut: join(dir, 'keys.json'),
      accounts: join(dir, 'worker-accounts.json'),
    };
  };
  const build = (s: ReturnType<typeof setup>, f: ReturnType<typeof spy>, env: Record<string, string>) =>
    buildFromConfig(s.cfg, {
      out: s.out,
      keysOut: s.keysOut,
      now: new Date('2026-12-28T10:00:00Z'),
      env,
      fetch: f as unknown as typeof fetch,
      log: () => {},
    });

  it('collecting and identifying share the token of the GitHub App', async () => {
    const s = setup('admins: [ana, bo, cris]\nsources:\n  - { type: github, org: acme }\n');
    const f = appApi((url) => reply(url.includes('/users/') ? { id: url.length } : []));
    await build(s, f, appEnv);
    expect(asked(f, '/access_tokens')).toBe(1);
    expect(f.mock.calls.filter(([u]) => u.includes('/users/'))).toHaveLength(3);
  });
  const down = () =>
    spy((url) =>
      url.includes('/users/') ? new Response('{}', { status: 502, headers: { 'retry-after': '0' } }) : reply([]),
    );
  it('with a key service and the provider down it does not write the accounts file', async () => {
    const s = setup(
      'admins: [ana]\nauth: { key_proxy: "https://keys.example.org" }\nsources:\n  - { type: github, org: acme }\n',
    );
    await expect(build(s, down(), { GITHUB_TOKEN: 'ghp_test_value' })).rejects.toThrow(/without a fixed “id”/);
    expect(() => readFileSync(s.accounts)).toThrow(/ENOENT/);
  });
  it('without “auth.key_proxy” nobody uses that file: warns and goes on', async () => {
    const s = setup('admins: [ana]\nsources:\n  - { type: github, org: acme }\n');
    const logs: string[] = [];
    await buildFromConfig(s.cfg, {
      out: s.out,
      keysOut: s.keysOut,
      now: new Date('2026-12-28T10:00:00Z'),
      env: { GITHUB_TOKEN: 'ghp_test_value' },
      fetch: down() as unknown as typeof fetch,
      log: (m) => logs.push(m),
    });
    expect(JSON.parse(readFileSync(s.accounts, 'utf8'))).toEqual({});
    expect(logs.join('\n')).toMatch(/could not be read \(1\)[^]*“ana”/);
  });
  /** A rate limit that resets within an hour, and the pauses that are asked for. */
  const limited = async (yaml: string) => {
    const s = setup(
      `admins: [ana, bo, cris, dani, eva, fran, gus, hugo]\n${yaml}sources:\n  - { type: github, org: acme }\n`,
    );
    const f = spy((url) =>
      url.includes('/users/')
        ? new Response('{"message":"API rate limit exceeded"}', {
            status: 403,
            headers: {
              'x-ratelimit-remaining': '0',
              'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 3600),
            },
          })
        : reply([]),
    );
    const pauses: number[] = [];
    const real = globalThis.setTimeout;
    const timer = vi.spyOn(globalThis, 'setTimeout').mockImplementation(((fn: () => void, ms?: number) => {
      if (ms) pauses.push(ms);
      return real(fn, 0);
    }) as typeof setTimeout);
    const logs: string[] = [];
    try {
      const done = buildFromConfig(s.cfg, {
        out: s.out,
        keysOut: s.keysOut,
        now: new Date('2026-12-28T10:00:00Z'),
        env: { GITHUB_TOKEN: 'ghp_test_value' },
        fetch: f as unknown as typeof fetch,
        log: (m) => logs.push(m),
      });
      await done.catch((e) => logs.push(String(e)));
    } finally {
      timer.mockRestore();
    }
    return {
      logs: logs.join('\n'),
      longest: Math.max(0, ...pauses),
      asked: f.mock.calls.filter(([u]) => u.includes('/users/')).length,
    };
  };
  it('without “auth.key_proxy” it does not wait for a rate limit: warns once and goes on', async () => {
    const r = await limited('');
    expect(r.longest).toBeLessThanOrEqual(5000);
    expect(r.logs.match(/identifier of/g)).toHaveLength(1);
    expect(r.logs).toMatch(/could not be read \(8\)/);
    expect(r.logs).not.toMatch(/waiting until/);
    // The four in flight, with their retries; the others are not asked any more.
    expect(r.asked).toBe(16);
  });
  it('with “auth.key_proxy” it waits for the limit to reset', async () => {
    const r = await limited('auth: { key_proxy: "https://keys.example.org" }\n');
    expect(r.longest).toBeGreaterThan(3_000_000);
    expect(r.logs).toMatch(/waiting until/);
  });
});

describe('language of the identity warnings', () => {
  it('gives them in the language asked for', async () => {
    const f = spy(() => reply({ id: 1 }));
    const pinned: Account = { ...ana, id: '2' };
    expect((await run([pinned], f, 'title: X\n', {}, { lang: 'es' })).logs).toContain(
      'aviso: la cuenta «Ana» (github, github.com)',
    );
    const logs: string[] = [];
    await identify([pinned, { platform: 'github', login: 'leo' }], parseConfig('title: X\n'), {
      env: {},
      log: (m) => logs.push(m),
      tokens: appTokens({}, { log: () => {} }),
      fetch: f as unknown as typeof fetch,
      wait: () => quick,
      lang: 'en',
    });
    expect(logs[0]).toContain('warning: the account “Ana” (github, github.com)');
    expect(logs[1]).toContain('warning: accounts without a fixed “id”: 1.');
  });
});
