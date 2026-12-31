import { afterEach, describe, expect, it, vi } from 'vitest';
import { forgetHealth, handle, type Env } from '../../src/index';
import { RateLimiter } from '../../src/http/rate-limiter';
import { nameOfAccount } from '../../src/routes/admin/access';
import { RECENT_SECONDS } from '../../src/routes/admin/admin.limits';
import { describeOps } from '../../src/routes/admin/describe-ops';
import { forgetTokens } from '../../src/storage/github-store';
import { PKCS1, PKCS8, fakeRepository, strictFetch } from '../github-fake';
import { generateSealingKeys, open, readPrivateKey } from '../../../../packages/core/src/sealed';

const SITE = 'https://wrapped.example.org';
const NOW = Date.parse('2026-12-29T12:00:00Z');
const env: Env = {
  ALLOWED_ORIGINS: SITE,
  GITHUB_CLIENT_ID: 'Iv1.public',
  GITHUB_CLIENT_SECRET: 'TOP-SECRET-VALUE',
  GITLAB_HOSTS: 'gitlab.example.com=gl-app',
  RATE_LIMIT_PER_MINUTE: '0',
  SETTINGS_REPOSITORY: 'team/settings',
  SETTINGS_APP_ID: '12',
  SETTINGS_APP_KEY: PKCS1,
  ACCOUNTS: JSON.stringify({
    'github:ana-dev': { file: 'f-ana', key: 'k-ana', admin: true, id: '101' },
    'github:boss': { admin: true, id: '103' },
    'github:bo': { file: 'f-bo', key: 'k-bo', id: '102' },
    'gitlab:gitlab.example.com:ana.gl': { admin: true, id: '105' },
  }),
};
const SETTINGS = `# Saved from the administration
title: Team
languages: [es, en]
admins: [ana-dev, gitlab.example.com/ana.gl]
people:
  - { id: ana, name: Ana, accounts: [{ platform: github, login: ana-dev }] }
`;
const EMAIL = 'ana.private@example.org';

/** What each token is for the providers of the tests. */
const PEOPLE: Record<string, { login: string; id: number }> = {
  'token-ana': { login: 'ana-dev', id: 101 },
  'token-boss': { login: 'boss', id: 103 },
  'token-bo': { login: 'bo', id: 102 },
  'token-taken': { login: 'ana-dev', id: 999 },
  'token-stranger': { login: 'eve', id: 500 },
};
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });

function setup(
  files: Record<string, string> = { 'config/settings.yml': SETTINGS },
  over: Partial<Env> = {},
  gitlabAge = 30,
) {
  const repo = fakeRepository(files);
  const f = vi.fn(
    strictFetch((input, init) => {
      const url = new URL(String(input));
      if (url.hostname === 'gitlab.example.com') {
        if (url.pathname === '/oauth/token/info')
          return json({ application: { uid: 'gl-app' }, created_at: NOW / 1000 - gitlabAge });
        return json({ username: 'ana.gl', id: 105 });
      }
      if (url.pathname === '/login/oauth/access_token') return json({ access_token: 'token-ana', scope: '' });
      if (url.pathname === '/applications/Iv1.public/token') {
        const who = PEOPLE[(JSON.parse(String(init?.body)) as { access_token: string }).access_token];
        return who ? json({ app: { client_id: 'Iv1.public' }, user: who }) : json({}, 404);
      }
      return repo.handle(url, init);
    }),
  );
  const call = async (
    path: string,
    o: {
      token?: string;
      method?: string;
      body?: unknown;
      provider?: string;
      host?: string;
      proof?: string;
      env?: Env;
    } = {},
  ) => {
    const headers: Record<string, string> = {
      Origin: SITE,
      'X-Provider': o.provider ?? 'github',
      ...(o.host ? { 'X-Host': o.host } : {}),
      ...(o.proof ? { 'X-Signin-Proof': o.proof } : {}),
    };
    if (o.token !== '') headers.Authorization = `Bearer ${o.token ?? 'token-ana'}`;
    const method = o.method ?? 'POST';
    const sent = method === 'GET' ? undefined : JSON.stringify(o.body ?? {});
    const r = await handle(
      new Request(`https://auth.example.org${path}`, { method, headers, body: sent }),
      { ...env, ...over, ...o.env },
      { fetch: f as typeof fetch, now: NOW },
    );
    return { status: r.status, body: (await r.json()) as Record<string, any> };
  };
  const version = async () => (await call('/admin/read')).body.version as string;
  /** A sign-in through the service, `seconds` ago. */
  const proof = async (seconds = 0) => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW - seconds * 1000 });
    const r = await call('/github/token', { token: '', body: { code: 'c', redirect_uri: `${SITE}/` } });
    vi.useRealTimers();
    return r.body.signin_proof as string;
  };
  return { repo, f, call, version, proof };
}
const title = (value: string) => [{ k: 'set', file: 'config', key: 'title', value }];
const newAdmin = [{ k: 'add', file: 'config', key: 'admins', value: 'boss' }];

afterEach(() => {
  forgetTokens();
  forgetHealth();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('who may read and save', () => {
  it('an administrator reads the settings with their version', async () => {
    const { call } = setup();
    const r = await call('/admin/read');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ version: expect.stringMatching(/^[0-9a-f]{40}\.-$/), settings: SETTINGS, rules: null });
  });
  it('the role goes with the numeric identifier, not with the name', async () => {
    const { call, repo } = setup();
    expect((await call('/admin/read', { token: 'token-taken' })).body).toEqual({ error: 'not_of_this_site' });
    expect(repo.calls).toHaveLength(0);
  });
  it('refuses an account that is not an administrator, or not of the site, without reading the store', async () => {
    const { call, repo } = setup();
    for (const token of ['token-bo', 'token-stranger']) {
      for (const path of ['/admin/read', '/admin/history']) expect((await call(path, { token })).status).toBe(403);
      expect((await call('/admin/settings', { token, body: { version: 'x', ops: title('y') } })).status).toBe(403);
    }
    expect(repo.calls).toHaveLength(0);
  });
  it('an administrator of the service that the settings no longer name cannot save', async () => {
    const { call } = setup();
    expect((await call('/admin/read', { token: 'token-boss' })).body).toEqual({ error: 'not_admin' });
  });
  it('refuses a missing or expired token', async () => {
    const { call } = setup();
    expect((await call('/admin/read', { token: '' })).body).toEqual({ error: 'missing_token' });
    expect((await call('/admin/read', { token: 'token-old' })).status).toBe(401);
  });
  it('refuses the token of another provider', async () => {
    const { call, repo } = setup();
    expect((await call('/admin/read', { provider: 'gitea', host: 'git.example.org' })).body).toEqual({
      error: 'provider_not_supported',
    });
    // A GitHub token presented as GitLab is asked to that GitLab, which does not know it.
    expect((await call('/admin/read', { provider: 'gitlab', host: 'gitlab.evil.example' })).body).toEqual({
      error: 'host_not_allowed',
    });
    expect(repo.calls).toHaveLength(0);
  });
  it('an administrator of GitLab saves too', async () => {
    const { call, version, repo } = setup();
    const r = await call('/admin/settings', {
      token: 'gl',
      provider: 'gitlab',
      host: 'gitlab.example.com',
      body: { version: await version(), ops: title('From GitLab') },
    });
    expect(r.status).toBe(200);
    expect(repo.message()).toBe('Settings: title (by gitlab:gitlab.example.com:ana.gl)');
  });
  it('without a store nothing changes: 501 and no sign-in proof', async () => {
    const { call, repo } = setup(undefined, { SETTINGS_APP_KEY: undefined });
    expect((await call('/admin/read')).body).toEqual({ error: 'settings_not_configured' });
    expect((await call('/github/token', { token: '', body: { code: 'c', redirect_uri: `${SITE}/` } })).body).toEqual({
      access_token: 'token-ana',
      scope: '',
    });
    expect(repo.calls).toHaveLength(0);
  });
  it('a store without settings yet says so', async () => {
    const { call } = setup({ 'README.md': 'x' });
    expect((await call('/admin/read')).body).toEqual({ error: 'settings_not_initialized' });
  });
  it('every route is a POST: the browser names the origin also on the address of the site', async () => {
    const { call, repo } = setup();
    for (const path of ['/admin/read', '/admin/settings', '/admin/history', '/admin/restore', '/settings/live'])
      expect((await call(path, { method: 'GET' })).status).toBe(405);
    expect(repo.calls).toHaveLength(0);
  });
});

describe('saving', () => {
  it('writes one commit over the same version, keeping what was written by hand', async () => {
    const { call, version, repo } = setup();
    const before = await version();
    const r = await call('/admin/settings', { body: { version: before, ops: title('New title') } });
    expect(r.status).toBe(200);
    expect(r.body.version).not.toBe(before);
    expect(repo.files()['config/settings.yml']).toBe(SETTINGS.replace('title: Team', 'title: New title'));
    expect(repo.message()).toBe('Settings: title (by github:ana-dev)');
  });
  it('a change made elsewhere is a conflict and nothing is written over it', async () => {
    const { call, version, repo } = setup();
    const before = await version();
    repo.push({ 'config/settings.yml': SETTINGS.replace('Team', 'Elsewhere') });
    const r = await call('/admin/settings', { body: { version: before, ops: title('Mine') } });
    expect(r.status).toBe(409);
    expect(r.body).toMatchObject({
      error: 'conflict',
      settings: expect.stringContaining('Elsewhere'),
      version: expect.any(String),
    });
    expect(repo.files()['config/settings.yml']).toContain('Elsewhere');
  });
  it('also when it happens while writing', async () => {
    const { call, version, repo } = setup();
    const before = await version();
    repo.hooks.beforeMove = () => {
      repo.hooks.beforeMove = undefined;
      repo.push({ 'config/settings.yml': SETTINGS.replace('Team', 'Raced') });
    };
    expect((await call('/admin/settings', { body: { version: before, ops: title('Mine') } })).status).toBe(409);
    expect(repo.files()['config/settings.yml']).toContain('Raced');
  });
  it('a commit in another file is not a conflict', async () => {
    const { call, version, repo } = setup();
    const before = await version();
    repo.hooks.beforeMove = () => {
      repo.hooks.beforeMove = undefined;
      repo.push({ 'README.md': 'new' });
    };
    expect((await call('/admin/settings', { body: { version: before, ops: title('Mine') } })).status).toBe(200);
    expect(repo.files()).toMatchObject({
      'README.md': 'new',
      'config/settings.yml': expect.stringContaining('title: Mine'),
    });
  });
  it('refuses invalid settings', async () => {
    const { call, version, repo } = setup();
    const r = await call('/admin/settings', {
      body: { version: await version(), ops: [{ k: 'set', file: 'config', key: 'timezone', value: 'Nowhere/Town' }] },
    });
    expect(r.status).toBe(400);
    expect(r.body).toMatchObject({
      error: 'invalid_settings',
      issues: [expect.objectContaining({ path: 'timezone' })],
    });
    expect(repo.message()).toBe('first');
  });
  it.each([
    'sources',
    'encrypt',
    'visibility',
    'auth',
    'modules',
    'rules',
    'archive',
    'domain',
    'analytics',
    'settings',
    'demo',
    'publish_private_data_unencrypted',
  ])('never writes “%s”', async (key) => {
    const { call, version, repo } = setup();
    const r = await call('/admin/settings', {
      body: { version: await version(), ops: [{ k: 'set', file: 'config', key, value: false }] },
    });
    expect(r.body).toEqual({ error: 'not_editable' });
    expect(repo.message()).toBe('first');
  });
  it('refuses anything that is not a list of operations', async () => {
    const { call, version } = setup();
    for (const ops of [
      undefined,
      'x',
      [],
      [{ k: 'run', file: 'config', key: 'title' }],
      [{ k: 'set', file: 'workflow', key: 'title', value: 1 }],
    ]) {
      expect((await call('/admin/settings', { body: { version: await version(), ops } })).status).toBe(400);
    }
  });
});

describe('administrators and accounts', () => {
  it('ask for a confirmation and a sign-in of the last ten minutes, checked here', async () => {
    const { call, version, proof, repo } = setup();
    const body = { version: await version(), ops: newAdmin };
    expect((await call('/admin/settings', { body, proof: await proof() })).body).toEqual({ error: 'confirm_required' });
    const sure = { ...body, confirm: true };
    expect((await call('/admin/settings', { body: sure })).body).toEqual({ error: 'recent_sign_in_required' });
    expect((await call('/admin/settings', { body: sure, proof: await proof(RECENT_SECONDS + 1) })).body).toEqual({
      error: 'recent_sign_in_required',
    });
    const good = await proof(60);
    // A proof of another moment or of another token is worth nothing.
    expect(
      (await call('/admin/settings', { body: sure, proof: `${Math.floor(NOW / 1000)}.${good.split('.')[1]}` })).body,
    ).toEqual({ error: 'recent_sign_in_required' });
    expect((await call('/admin/settings', { body: sure, proof: good, token: 'token-boss' })).status).toBe(403);
    expect(repo.message()).toBe('first');
    expect((await call('/admin/settings', { body: sure, proof: good })).status).toBe(200);
    expect(repo.message()).toBe('Settings: admins (by github:ana-dev)');
  });
  it('on GitLab the age of the token is the age of the sign-in', async () => {
    const ops = [{ k: 'add', file: 'config', key: 'admins', value: 'boss' }];
    for (const [age, status] of [
      [60, 200],
      [RECENT_SECONDS + 1, 403],
    ] as const) {
      const { call, version } = setup(undefined, {}, age);
      const r = await call('/admin/settings', {
        token: 'gl',
        provider: 'gitlab',
        host: 'gitlab.example.com',
        body: { version: await version(), ops, confirm: true },
      });
      expect(r.status).toBe(status);
      forgetTokens();
    }
  });
  it('the accounts of a person are of the same kind of change, and the history holds no address', async () => {
    const { call, version, proof, repo } = setup();
    const ops = [
      {
        k: 'upsert',
        file: 'config',
        key: 'people',
        id: 'ana',
        value: {
          id: 'ana',
          name: 'Ana',
          accounts: [
            { platform: 'github', login: 'ana-dev' },
            { platform: 'gitlab', login: EMAIL },
          ],
        },
      },
    ];
    const body = { version: await version(), ops };
    expect((await call('/admin/settings', { body })).body).toEqual({ error: 'confirm_required' });
    expect((await call('/admin/settings', { body: { ...body, confirm: true }, proof: await proof() })).status).toBe(
      200,
    );
    expect(repo.message()).toBe('Settings: people.ana (by github:ana-dev)');
    expect(repo.message()).not.toContain('@');
  });
  it.each([
    ['removes them all', { k: 'set', file: 'config', key: 'admins', value: [] }],
    ['removes the list', { k: 'unset', file: 'config', key: 'admins' }],
    [
      'leaves only accounts the service does not know',
      { k: 'set', file: 'config', key: 'admins', value: ['someone-new'] },
    ],
  ])('refuses a change that %s', async (_, op) => {
    const { call, version, proof, repo } = setup();
    const r = await call('/admin/settings', {
      body: { version: await version(), ops: [op], confirm: true },
      proof: await proof(),
    });
    expect(r.body).toEqual({ error: 'last_admin' });
    expect(repo.message()).toBe('first');
  });
});

describe('history and restore', () => {
  it('lists the changes and restores one over the version in view', async () => {
    const { call, version, repo } = setup();
    const first = repo.head();
    await call('/admin/settings', { body: { version: await version(), ops: title('Second') } });
    const history = await call('/admin/history');
    expect(history.body.entries.map((e: { message: string }) => e.message)).toEqual([
      'Settings: title (by github:ana-dev)',
      'first',
    ]);
    const r = await call('/admin/restore', { body: { id: first, version: history.body.version } });
    expect(r.status).toBe(200);
    expect(repo.files()['config/settings.yml']).toBe(SETTINGS);
    expect(repo.message()).toBe(`Settings: restore of ${first.slice(0, 7)} (by github:ana-dev)`);
  });
  it('restores only revisions of the history, and asks the same as saving', async () => {
    const { call, version, repo } = setup();
    repo.push({ 'config/settings.yml': SETTINGS.replace('admins: [ana-dev,', 'admins: [ana-dev, boss,') });
    expect((await call('/admin/restore', { body: { id: 'a'.repeat(40), version: await version() } })).status).toBe(404);
    const [, old] = (await call('/admin/history')).body.entries as { id: string }[];
    expect((await call('/admin/restore', { body: { id: old!.id, version: await version() } })).body).toEqual({
      error: 'confirm_required',
    });
    expect((await call('/admin/restore', { body: { id: old!.id, version: 'stale' } })).status).toBe(409);
  });
});

describe('reading live', () => {
  it('gives whoever is of the site only what changes its look', async () => {
    const { call } = setup();
    const r = await call('/settings/live', { token: 'token-bo' });
    expect(r.body).toEqual({ version: expect.any(String), title: 'Team', languages: ['es', 'en'] });
    expect((await call('/settings/live', { token: 'token-stranger' })).body).toEqual({ error: 'not_of_this_site' });
  });
});

describe('the store', () => {
  it('asks for a token of its repository and of its contents only, and keeps it', async () => {
    const { call, repo } = setup(undefined, { SETTINGS_APP_KEY: PKCS8 });
    await call('/admin/read');
    await call('/admin/read');
    const made = repo.calls.filter((c) => c.path.endsWith('/access_tokens'));
    expect(made).toHaveLength(1);
    expect(made[0]?.body).toEqual({ repositories: ['settings'], permissions: { contents: 'write' } });
  });
  it('a failure is a 502 and its log holds no token, key or address', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { call, version, f } = setup();
    const before = await version();
    const real = f.getMockImplementation()!;
    f.mockImplementation(async (input, init) =>
      String(input).includes('/git/trees') ? json({ message: `token-ana ${EMAIL}` }, 500) : real(input, init),
    );
    const r = await call('/admin/settings', { body: { version: before, ops: title('x') } });
    expect(r).toEqual({ status: 502, body: { error: 'store_unavailable', step: 'write' } });
    expect(log.mock.calls.flat().join(' ')).toBe('settings store: the new tree answered 500');
  });
});

describe('names', () => {
  it('writes accounts as “admins” does', () => {
    expect(nameOfAccount('github:ana-dev')).toBe('ana-dev');
    expect(nameOfAccount('gitlab:gitlab.example.com:ana.gl')).toBe('gitlab.example.com/ana.gl');
  });
  it('the history names keys and identifiers, never a value', () => {
    expect(
      describeOps([
        { k: 'add', file: 'config', key: 'exclude', value: EMAIL },
        { k: 'drop', file: 'config', key: 'people', id: EMAIL },
      ]),
    ).toBe('exclude, people.…');
  });
});

describe('a store that fails', () => {
  const broken = {
    'not a PEM key': 'nothing like a key',
    'a key that is not base64': '-----BEGIN PRIVATE KEY-----\n!!!\n-----END PRIVATE KEY-----',
    'a key that Web Crypto cannot read': '-----BEGIN PRIVATE KEY-----\nbm90IGEga2V5\n-----END PRIVATE KEY-----',
  };
  it.each(Object.entries(broken))('%s is answered as such, to the origin that asked', async (_, key) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { f } = setup(undefined, { SETTINGS_APP_KEY: key });
    const r = await handle(
      new Request('https://auth.example.org/admin/read', {
        method: 'POST',
        headers: { Origin: SITE, Authorization: 'Bearer token-ana', 'X-Provider': 'github' },
      }),
      { ...env, SETTINGS_APP_KEY: key },
      { fetch: f as typeof fetch, now: NOW },
    );
    expect(r.status).toBe(502);
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe(SITE);
    expect(await r.json()).toEqual({ error: 'store_unavailable', step: 'key' });
    expect(log.mock.calls.flat().join(' ')).toMatch(/^settings store: the private key of the App [A-Za-z ]+$/);
  });

  it.each([
    ['connect', '/repos/team/settings/installation', 0],
    ['app', '/repos/team/settings/installation', 404],
    ['token', '/app/installations/7/access_tokens', 422],
    ['repository', '/repos/team/settings', 404],
  ])('says the step “%s” and nothing of what GitHub answered', async (step, path, status) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { call, repo } = setup();
    const real = repo.handle;
    repo.handle = (url, init) => {
      if (url.pathname !== path) return real(url, init);
      if (!status) throw new TypeError('secret detail of the network');
      return json({ message: 'secret detail of GitHub' }, status);
    };
    expect(await call('/admin/read')).toEqual({ status: 502, body: { error: 'store_unavailable', step } });
  });
});

describe('GET /health/settings', () => {
  const ask = async (f: unknown, over: Partial<Env> = {}, o: { now?: number; limiter?: RateLimiter } = {}) => {
    // No origin and no token: it is whoever deploys that asks.
    const r = await handle(
      new Request('https://auth.example.org/health/settings'),
      { ...env, ...over },
      { fetch: f as typeof fetch, now: NOW, ...o },
    );
    return { status: r.status, body: (await r.json()) as Record<string, unknown> };
  };

  it('says the settings can be read, only reading, and nothing of them', async () => {
    const { f, repo } = setup();
    expect(await ask(f)).toEqual({ status: 200, body: { settings: 'ok' } });
    expect(repo.calls.filter((c) => c.method !== 'GET').map((c) => c.path)).toEqual([
      '/app/installations/7/access_tokens',
    ]);
  });

  it('says there is no store', async () => {
    const { f, repo } = setup();
    expect(await ask(f, { SETTINGS_APP_KEY: undefined })).toEqual({
      status: 501,
      body: { error: 'settings_not_configured' },
    });
    expect(repo.calls).toHaveLength(0);
  });

  it('says the step at which they cannot be read', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { f } = setup();
    expect(await ask(f, { SETTINGS_APP_KEY: 'nothing like a key' })).toEqual({
      status: 503,
      body: { settings: 'unavailable', step: 'key' },
    });
    expect(log).toHaveBeenCalledTimes(1);
  });

  it('keeps what it found for a minute', async () => {
    const { f, repo } = setup();
    await ask(f);
    const asked = repo.calls.length;
    expect((await ask(f, {}, { now: NOW + 59_000 })).status).toBe(200);
    expect(repo.calls).toHaveLength(asked);
    await ask(f, {}, { now: NOW + 60_000 });
    expect(repo.calls.length).toBeGreaterThan(asked);
  });

  it('asks the store once while a check is under way', async () => {
    const { f, repo } = setup();
    const both = await Promise.all([ask(f), ask(f)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 429]);
    expect(repo.calls.filter((c) => c.path === '/repos/team/settings/installation')).toHaveLength(1);
  });

  it('goes through the rate limiter', async () => {
    const { f } = setup();
    const limiter = new RateLimiter(1);
    expect((await ask(f, {}, { limiter })).status).toBe(200);
    expect((await ask(f, {}, { limiter })).body).toEqual({ error: 'rate_limited' });
  });
});

describe('saving own images', () => {
  const image = `data:image/png;base64,${'A'.repeat(200 * 1024)}`;
  it('lets the body of a save grow for the rules file only', async () => {
    const { call, version } = setup();
    const v = await version();
    const big = await call('/admin/settings', { body: { version: v, ops: title('x'.repeat(70 * 1024)) } });
    expect(big).toEqual({ status: 413, body: { error: 'payload_too_large' } });
    // Large operations of the rules are read and then checked: this one is not an image.
    const rules = await call('/admin/settings', {
      body: {
        version: v,
        ops: [
          { k: 'upsert', file: 'rules', key: 'images', id: 'a', value: { data: image } },
          { k: 'upsert', file: 'rules', key: 'badges', id: 'a', value: { id: 'a', image: 'a' } },
        ],
      },
    });
    expect(rules.status).toBe(400);
    expect(rules.body.issues).toMatchObject([{ path: 'images.a' }]);
  });
});

describe('saving credentials', () => {
  const VALUE = 'synthetic-credential-0123456789';
  const binding = { name: 'GITEA_TOKEN', type: 'gitea', host: 'git.example.com' };
  const keyed = async () => {
    const pair = await generateSealingKeys();
    const at = setup(undefined, { CREDENTIALS_PUBLIC_KEY: pair.publicKey });
    return { ...at, pair };
  };

  it('is off without a public key, or with one that cannot be read, and then saves nothing', async () => {
    const off = setup();
    expect(await off.call('/admin/credentials')).toEqual({ status: 200, body: { enabled: false, entries: [] } });
    expect((await off.call('/admin/credentials/save', { body: { ...binding, value: VALUE } })).status).toBe(501);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const wrong = setup(undefined, { CREDENTIALS_PUBLIC_KEY: (await generateSealingKeys()).privateKey });
    expect((await wrong.call('/admin/credentials')).body).toEqual({ enabled: false, entries: [] });
    expect(log.mock.calls.flat().join(' ')).toContain('CREDENTIALS_PUBLIC_KEY');
    expect(off.repo.files()['config/credentials/GITEA_TOKEN.json']).toBeUndefined();
  });

  it('seals what an administrator saves and answers with the name, the date and the key alone', async () => {
    const { call, repo, pair } = await keyed();
    const summary = { name: 'GITEA_TOKEN', saved: '2026-12-29T12:00:00.000Z', keyId: pair.kid };
    expect(await call('/admin/credentials/save', { body: { ...binding, value: `${VALUE}\r\n` } })).toEqual({
      status: 200,
      body: summary,
    });
    const stored = repo.files()['config/credentials/GITEA_TOKEN.json']!;
    expect(stored).not.toContain(VALUE);
    expect(repo.message()).toBe('Credential: GITEA_TOKEN saved (by github:ana-dev)');
    expect(await open(JSON.parse(stored), [await readPrivateKey(pair.privateKey)], binding)).toBe(VALUE);
    const listed = await call('/admin/credentials');
    expect(listed).toEqual({ status: 200, body: { enabled: true, keyId: pair.kid, entries: [summary] } });
    expect(JSON.stringify(listed.body)).not.toContain(JSON.parse(stored).ct);
    expect((await call('/admin/credentials/remove', { body: { name: 'GITEA_TOKEN' } })).body).toEqual({
      name: 'GITEA_TOKEN',
    });
    expect(repo.files()['config/credentials/GITEA_TOKEN.json']).toBeUndefined();
    expect((await call('/admin/credentials/remove', { body: { name: 'GITEA_TOKEN' } })).status).toBe(404);
  });

  it('keeps the lines of a key, each one ended', async () => {
    const { call, repo, pair } = await keyed();
    await call('/admin/credentials/save', { body: { ...binding, value: 'line one\r\nline two' } });
    expect(
      await open(
        JSON.parse(repo.files()['config/credentials/GITEA_TOKEN.json']!),
        [await readPrivateKey(pair.privateKey)],
        binding,
      ),
    ).toBe('line one\nline two\n');
  });

  it('answers nobody else: without a session, not an administrator, or from another origin', async () => {
    const { call, repo, pair, f } = await keyed();
    const body = { ...binding, value: VALUE };
    for (const path of ['/admin/credentials', '/admin/credentials/save', '/admin/credentials/remove']) {
      expect((await call(path, { token: '', body })).status, path).toBe(401);
      expect((await call(path, { token: 'token-bo', body })).body, path).toEqual({ error: 'not_admin' });
      // An administrator of the service that the settings do not name.
      expect((await call(path, { token: 'token-boss', body })).body, path).toEqual({ error: 'not_admin' });
      expect((await call(path, { token: 'token-stranger', body })).status, path).toBe(403);
      const foreign = await handle(
        new Request(`https://auth.example.org${path}`, {
          method: 'POST',
          headers: { Origin: 'https://evil.example', Authorization: 'Bearer token-ana', 'X-Provider': 'github' },
          body: JSON.stringify(body),
        }),
        { ...env, CREDENTIALS_PUBLIC_KEY: pair.publicKey },
        { fetch: f as typeof fetch },
      );
      expect([foreign.status, await foreign.json()], path).toEqual([403, { error: 'origin_not_allowed' }]);
      expect((await call(path, { method: 'GET' })).status, path).toBe(405);
    }
    expect(repo.files()['config/credentials/GITEA_TOKEN.json']).toBeUndefined();
  });

  it('refuses a name that is never saved, a server that is none and a value that is empty or too large', async () => {
    const { call, repo } = await keyed();
    for (const name of [
      'WRAPPED_MASTER_KEY',
      'GITHUB_APP_PRIVATE_KEY',
      'ANALYTICS_PASSWORD',
      'SETTINGS_DATABASE_URL',
      'CREDENTIALS_PRIVATE_KEY',
      '../../config/settings',
    ]) {
      expect((await call('/admin/credentials/save', { body: { ...binding, name, value: VALUE } })).body, name).toEqual({
        error: 'not_storable',
      });
    }
    expect((await call('/admin/credentials/save', { body: { ...binding, host: '', value: VALUE } })).body).toEqual({
      error: 'not_storable',
    });
    for (const value of ['', '\n\n', 'a\0b', 'é'.repeat(8193), 42])
      expect(
        (await call('/admin/credentials/save', { body: { ...binding, value } })).body,
        String(value).slice(0, 8),
      ).toEqual({ error: 'invalid_value' });
    // Past the size of the body of a save of settings.
    const huge = await call('/admin/credentials/save', { body: { ...binding, value: 'x'.repeat(70_000) } });
    expect([huge.status, huge.body]).toEqual([400, { error: 'invalid_request' }]);
    expect(Object.keys(repo.files())).toEqual(['config/settings.yml']);
  });
});
