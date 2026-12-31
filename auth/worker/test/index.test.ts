import { describe, expect, it, vi } from 'vitest';
import worker, { handle, type Env } from '../src/index';
import { RateLimiter } from '../src/http/rate-limiter';

const SITE = 'https://wrapped.example.org';
const env: Env = {
  ALLOWED_ORIGINS: `${SITE}, https://other.example.org/`,
  GITHUB_CLIENT_ID: 'Iv1.public',
  GITHUB_CLIENT_SECRET: 'TOP-SECRET-VALUE',
  GITLAB_HOSTS: 'gitlab.example.com=gl-app, GitLab.com=gl-com',
  RATE_LIMIT_PER_MINUTE: '0',
  ACCOUNTS: JSON.stringify({
    'github:ana-dev': { file: 'f-ana', key: 'k-ana', admin: true, id: '101' },
    'github:bo': { file: 'f-bo', key: 'k-bo', id: '102' },
    'github:boss': { admin: true, id: '103' },
    'github:nobody': { admin: false, id: '104' },
    'gitlab:gitlab.example.com:ana.gl': { file: 'f-ana', key: 'k-ana', admin: false, id: '105' },
  }),
};

const post = (path: string, body: unknown, headers: Record<string, string> = {}, origin: string | null = SITE) =>
  new Request(`https://auth.example.workers.dev${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}), ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });

describe('CORS and health', () => {
  it('GET /health responde ok', async () => {
    const r = await handle(new Request('https://a.dev/health'), env);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true });
    expect(r.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });
  it('/health with an allowed origin returns the CORS headers of that origin', async () => {
    const r = await handle(
      new Request('https://a.dev/health', { headers: { Origin: 'https://other.example.org' } }),
      env,
    );
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe('https://other.example.org');
    expect(r.headers.get('Vary')).toBe('Origin');
  });
  it('the preflight request (OPTIONS) is only accepted from allowed origins', async () => {
    const ok = await handle(new Request('https://a.dev/key', { method: 'OPTIONS', headers: { Origin: SITE } }), env);
    expect(ok.status).toBe(204);
    expect(ok.headers.get('Access-Control-Allow-Origin')).toBe(SITE);
    expect(ok.headers.get('Access-Control-Allow-Headers')).toContain('Authorization');
    const bad = await handle(
      new Request('https://a.dev/key', { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } }),
      env,
    );
    expect(bad.status).toBe(403);
    expect(bad.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });
  it('rejects origins that are not allowed and requests without origin, without calling the provider', async () => {
    const f = vi.fn();
    for (const origin of ['https://evil.example', 'https://wrapped.example.org.evil.example', null]) {
      const r = await handle(post('/github/token', { code: 'c', redirect_uri: `${SITE}/` }, {}, origin), env, f);
      expect(r.status).toBe(403);
      expect(await r.json()).toEqual({ error: 'origin_not_allowed' });
      expect(r.headers.get('Access-Control-Allow-Origin')).toBeNull();
    }
    const k = await handle(
      post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }, 'https://evil.example'),
      env,
      f,
    );
    expect(k.status).toBe(403);
    expect(f).not.toHaveBeenCalled();
  });
  it('unknown routes and methods', async () => {
    expect((await handle(new Request('https://a.dev/nada', { headers: { Origin: SITE } }), env)).status).toBe(404);
    expect((await handle(new Request('https://a.dev/key', { headers: { Origin: SITE } }), env)).status).toBe(405);
    expect((await handle(new Request('https://a.dev/github/token', { headers: { Origin: SITE } }), env)).status).toBe(
      405,
    );
  });
  it('the default export serves requests', async () => {
    const r = await worker.fetch(new Request('https://a.dev/health'), env);
    expect(r.status).toBe(200);
  });
});

describe('POST /github/token', () => {
  it('exchanges the code and returns only the token and the scope', async () => {
    const f = vi.fn(async () =>
      reply({ access_token: 'gho_abc', scope: 'read:user', token_type: 'bearer', refresh_token: 'nope' }),
    );
    const r = await handle(
      post('/github/token', { code: 'c1', redirect_uri: `${SITE}/callback` }),
      env,
      f as unknown as typeof fetch,
    );
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ access_token: 'gho_abc', scope: 'read:user' });
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe(SITE);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://github.com/login/oauth/access_token');
    expect(JSON.parse(init.body as string)).toEqual({
      client_id: 'Iv1.public',
      client_secret: 'TOP-SECRET-VALUE',
      code: 'c1',
      redirect_uri: `${SITE}/callback`,
    });
  });
  it('rejects a redirect_uri of another origin', async () => {
    const f = vi.fn();
    const r = await handle(post('/github/token', { code: 'c', redirect_uri: 'https://evil.example/cb' }), env, f);
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ error: 'redirect_uri_not_allowed' });
    const r2 = await handle(post('/github/token', { code: 'c', redirect_uri: 'not a url' }), env, f);
    expect(r2.status).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });
  it('validates the body', async () => {
    const f = vi.fn();
    for (const b of ['{', '[]', {}, { code: 'c' }, { redirect_uri: SITE }, { code: 1, redirect_uri: SITE }]) {
      const r = await handle(post('/github/token', b), env, f);
      expect(r.status).toBe(400);
    }
    expect(f).not.toHaveBeenCalled();
  });
  it('translates the provider error without leaking the secret or other fields', async () => {
    const f = vi.fn(async () =>
      reply({ error: 'bad_verification_code', error_description: 'secret TOP-SECRET-VALUE', error_uri: 'x' }),
    );
    const r = await handle(post('/github/token', { code: 'c', redirect_uri: SITE }), env, f as unknown as typeof fetch);
    expect(r.status).toBe(400);
    const text = await r.text();
    expect(JSON.parse(text)).toEqual({ error: 'bad_verification_code' });
    expect(text).not.toContain('TOP-SECRET-VALUE');
  });
  it('network or format errors of the provider are 502', async () => {
    const down = vi.fn(async () => {
      throw new Error('boom TOP-SECRET-VALUE');
    });
    const r = await handle(
      post('/github/token', { code: 'c', redirect_uri: SITE }),
      env,
      down as unknown as typeof fetch,
    );
    expect(r.status).toBe(502);
    expect(await r.text()).not.toContain('TOP-SECRET-VALUE');
    const html = vi.fn(async () => new Response('<html>', { status: 200 }));
    expect(
      (await handle(post('/github/token', { code: 'c', redirect_uri: SITE }), env, html as unknown as typeof fetch))
        .status,
    ).toBe(502);
  });
  it('without a configured secret it answers 501', async () => {
    const r = await handle(post('/github/token', { code: 'c', redirect_uri: SITE }), {
      ...env,
      GITHUB_CLIENT_SECRET: undefined,
    });
    expect(r.status).toBe(501);
  });
});

/** Mocked GitHub: `POST /applications/{id}/token` (token check) and `GET /user`. */
const IDS: Record<string, number> = { 'ana-dev': 101, bo: 102, boss: 103, nobody: 104, 'ana.gl': 105 };
const idOf = (login: string): number =>
  Object.hasOwn(IDS, login.toLowerCase()) ? (IDS[login.toLowerCase()] as number) : 999;
const githubApi = (login: string, o: { appClientId?: string; check?: number; user?: boolean; id?: number } = {}) =>
  vi.fn(async (url: string) => {
    if (url.includes('/applications/')) {
      if (o.check && o.check !== 200) return reply({ message: 'x' }, o.check);
      return reply({
        app: { client_id: o.appClientId ?? 'Iv1.public' },
        ...(o.user === false ? {} : { user: { login, id: o.id ?? idOf(login), email: 'private@x.io' } }),
      });
    }
    return reply({ login, id: o.id ?? idOf(login) });
  });

describe('POST /key', () => {
  const asUser = (login: string, key = 'login') =>
    key === 'login'
      ? githubApi(login)
      : vi.fn(async (url: string) =>
          url.endsWith('/oauth/token/info')
            ? reply({ application: { uid: url.startsWith('https://gitlab.com/') ? 'gl-com' : 'gl-app' } })
            : reply({ [key]: login, id: idOf(login), email: 'private@x.io' }),
        );

  it('GitHub: hands out the file, key and role of the account (login in lower case)', async () => {
    const f = asUser('Ana-Dev');
    const r = await handle(
      post('/key', { provider: 'github' }, { Authorization: 'Bearer gho_tok' }),
      env,
      f as unknown as typeof fetch,
    );
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ file: 'f-ana', key: 'k-ana', admin: true });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.github.com/applications/Iv1.public/token');
    expect(init.method).toBe('POST');
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Basic ${btoa('Iv1.public:TOP-SECRET-VALUE')}`);
    expect(JSON.parse(init.body as string)).toEqual({ access_token: 'gho_tok' });
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('an administrator without a Wrapped gets the role only, and an entry without role or file does not exist', async () => {
    const ask = (login: string) =>
      handle(
        post('/key', { provider: 'github' }, { Authorization: 'Bearer gho_tok' }),
        env,
        asUser(login) as unknown as typeof fetch,
      );
    const boss = await ask('Boss');
    expect(boss.status).toBe(200);
    expect(await boss.json()).toEqual({ admin: true });
    expect((await ask('nobody')).status).toBe(404);
  });
  it('GitHub: a valid token of another application is rejected with 401', async () => {
    const other = githubApi('ana-dev', { check: 404 });
    const r = await handle(
      post('/key', { provider: 'github' }, { Authorization: 'Bearer gho_otra_app' }),
      env,
      other as unknown as typeof fetch,
    );
    expect(r.status).toBe(401);
    expect(await r.json()).toEqual({ error: 'invalid_token' });
    expect(other.mock.calls.every(([u]) => !String(u).endsWith('/user'))).toBe(true);
    const mismatch = githubApi('ana-dev', { appClientId: 'Iv1.other' });
    const r2 = await handle(
      post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }),
      env,
      mismatch as unknown as typeof fetch,
    );
    expect(r2.status).toBe(401);
    expect(await r2.json()).toEqual({ error: 'invalid_token' });
    const bad = await handle(
      post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }),
      env,
      githubApi('ana-dev', { check: 422 }) as unknown as typeof fetch,
    );
    expect(bad.status).toBe(401);
  });
  it('GitHub: if the check does not report the user, /user is asked', async () => {
    const f = githubApi('Bo', { user: false });
    const r = await handle(
      post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }),
      env,
      f as unknown as typeof fetch,
    );
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ file: 'f-bo', key: 'k-bo', admin: false });
    expect(f.mock.calls.map(([u]) => u)).toEqual([
      'https://api.github.com/applications/Iv1.public/token',
      'https://api.github.com/user',
    ]);
  });
  it('GitHub: without the application credentials it answers 501; if GitHub rejects them, 502', async () => {
    const f = githubApi('bo');
    for (const e of [
      { ...env, GITHUB_CLIENT_SECRET: undefined },
      { ...env, GITHUB_CLIENT_ID: undefined },
    ]) {
      const r = await handle(
        post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }),
        e,
        f as unknown as typeof fetch,
      );
      expect(r.status).toBe(501);
      expect(await r.json()).toEqual({ error: 'github_not_configured' });
    }
    expect(f).not.toHaveBeenCalled();
    for (const check of [401, 403, 500]) {
      const r = await handle(
        post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }),
        env,
        githubApi('bo', { check }) as unknown as typeof fetch,
      );
      expect(r.status).toBe(502);
      expect(JSON.stringify(await r.json())).not.toContain('TOP-SECRET-VALUE');
    }
  });
  it('admin is false when the entry does not say so', async () => {
    const r = await handle(
      post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }),
      env,
      asUser('BO') as unknown as typeof fetch,
    );
    expect(await r.json()).toEqual({ file: 'f-bo', key: 'k-bo', admin: false });
  });
  it('GitLab: asks the allowed instance and looks up gitlab:<host>:<login>', async () => {
    const f = asUser('Ana.GL', 'username');
    const r = await handle(
      post('/key', { provider: 'gitlab', host: 'GitLab.Example.com' }, { Authorization: 'Bearer glpat' }),
      env,
      f as unknown as typeof fetch,
    );
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ file: 'f-ana', key: 'k-ana', admin: false });
    expect(f.mock.calls.map((c) => (c as unknown as [string])[0])).toEqual([
      'https://gitlab.example.com/oauth/token/info',
      'https://gitlab.example.com/api/v4/user',
    ]);
  });
  it('GitLab: only the instances of the list; no other is ever called', async () => {
    const f = vi.fn();
    for (const host of [
      'evil.example',
      'gitlab.example.com.evil.example',
      'gitlab.example.com/x#',
      'gitlab.example.com@evil.example',
      '',
    ]) {
      const r = await handle(post('/key', { provider: 'gitlab', host }, { Authorization: 'Bearer t' }), env, f);
      expect(r.status).toBe(400);
    }
    expect((await handle(post('/key', { provider: 'gitlab' }, { Authorization: 'Bearer t' }), env, f)).status).toBe(
      400,
    );
    expect(
      (
        await handle(
          post('/key', { provider: 'gitlab', host: 'gitlab.com' }, { Authorization: 'Bearer t' }),
          { ...env, GITLAB_HOSTS: undefined },
          f,
        )
      ).status,
    ).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });
  it('a username that now belongs to another person hands out neither the file nor the key of the previous one', async () => {
    const ask = (body: object, f: unknown) =>
      handle(post('/key', body, { Authorization: 'Bearer t' }), env, f as typeof fetch);
    for (const r of [
      await ask({ provider: 'github' }, githubApi('ana-dev', { id: 555 })),
      await ask({ provider: 'github' }, githubApi('ana-dev', { user: false, id: 555 })),
      await ask({ provider: 'github' }, githubApi('boss', { id: 555 })),
      await ask(
        { provider: 'gitlab', host: 'gitlab.example.com' },
        vi.fn(async (url: string) =>
          reply(
            url.endsWith('/oauth/token/info') ? { application: { uid: 'gl-app' } } : { username: 'ana.gl', id: 555 },
          ),
        ),
      ),
    ]) {
      expect(r.status).toBe(404);
      expect(await r.json()).toEqual({ error: 'not_found' });
    }
  });
  it('an entry without identifier, or a provider that does not report it, hands out nothing', async () => {
    const h = { Authorization: 'Bearer t' };
    const old = {
      ...env,
      ACCOUNTS: JSON.stringify({ 'github:bo': { file: 'f-bo', key: 'k-bo' }, 'github:boss': { admin: true } }),
    };
    for (const login of ['bo', 'boss'])
      expect(
        (await handle(post('/key', { provider: 'github' }, h), old, githubApi(login) as unknown as typeof fetch))
          .status,
      ).toBe(404);
    const noId = vi.fn(async (url: string) =>
      reply(
        url.includes('/applications/') ? { app: { client_id: 'Iv1.public' }, user: { login: 'bo' } } : { login: 'bo' },
      ),
    );
    expect((await handle(post('/key', { provider: 'github' }, h), env, noId as unknown as typeof fetch)).status).toBe(
      404,
    );
  });
  it('GitHub: a check that does not name the application is rejected and /user is not asked', async () => {
    for (const app of [undefined, null, {}, { client_id: 7 }]) {
      const f = vi.fn(async () => reply({ app, user: { login: 'bo', id: 102 } }));
      const r = await handle(
        post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }),
        env,
        f as unknown as typeof fetch,
      );
      expect(r.status, JSON.stringify(app)).toBe(401);
      expect(f).toHaveBeenCalledTimes(1);
    }
  });
  it('404 if the account does not exist, without revealing other entries', async () => {
    const r = await handle(
      post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }),
      env,
      asUser('desconocido') as unknown as typeof fetch,
    );
    expect(r.status).toBe(404);
    const text = await r.text();
    expect(JSON.parse(text)).toEqual({ error: 'not_found' });
    expect(text).not.toMatch(/k-ana|k-bo|f-ana|ana-dev/);
  });
  it('keys inherited from Object do not count as accounts', async () => {
    for (const login of ['__proto__', 'constructor', 'toString']) {
      const r = await handle(
        post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }),
        env,
        asUser(login) as unknown as typeof fetch,
      );
      expect(r.status).toBe(404);
    }
  });
  it('the same login on another platform or instance does not serve', async () => {
    const r = await handle(
      post('/key', { provider: 'gitlab', host: 'gitlab.com' }, { Authorization: 'Bearer t' }),
      env,
      asUser('ana-dev', 'username') as unknown as typeof fetch,
    );
    expect(r.status).toBe(404);
  });
  it('missing or malformed token: 401 without calling the provider', async () => {
    const f = vi.fn();
    expect((await handle(post('/key', { provider: 'github' }), env, f)).status).toBe(401);
    expect((await handle(post('/key', { provider: 'github' }, { Authorization: 'Basic abc' }), env, f)).status).toBe(
      401,
    );
    expect(f).not.toHaveBeenCalled();
  });
  it('token rejected by the provider: 401', async () => {
    const f = githubApi('x', { check: 404 });
    const r = await handle(
      post('/key', { provider: 'github' }, { Authorization: 'Bearer malo' }),
      env,
      f as unknown as typeof fetch,
    );
    expect(r.status).toBe(401);
    expect(await r.json()).toEqual({ error: 'invalid_token' });
  });
  it('provider down, odd answer or unknown provider', async () => {
    const h = { Authorization: 'Bearer t' };
    const down = vi.fn(async () => {
      throw new Error('x');
    });
    expect((await handle(post('/key', { provider: 'github' }, h), env, down as unknown as typeof fetch)).status).toBe(
      502,
    );
    const s500 = vi.fn(async () => reply({}, 500));
    expect((await handle(post('/key', { provider: 'github' }, h), env, s500 as unknown as typeof fetch)).status).toBe(
      502,
    );
    const noLogin = vi.fn(async (url: string) =>
      reply(url.includes('/applications/') ? { app: { client_id: 'Iv1.public' } } : { id: 1 }),
    );
    expect(
      (await handle(post('/key', { provider: 'github' }, h), env, noLogin as unknown as typeof fetch)).status,
    ).toBe(502);
    expect((await handle(post('/key', { provider: 'svn' }, h), env, vi.fn() as unknown as typeof fetch)).status).toBe(
      400,
    );
    expect((await handle(post('/key', {}, h), env, vi.fn() as unknown as typeof fetch)).status).toBe(400);
  });
  it('ACCOUNTS missing or corrupt: 501 and nothing leaks', async () => {
    const h = { Authorization: 'Bearer t' };
    for (const accounts of [undefined, '{no json', '[]']) {
      const r = await handle(
        post('/key', { provider: 'github' }, h),
        { ...env, ACCOUNTS: accounts },
        vi.fn() as unknown as typeof fetch,
      );
      expect(r.status).toBe(501);
      expect(await r.json()).toEqual({ error: 'accounts_not_configured' });
    }
  });
  it('the accounts can come in parts, and then ACCOUNTS is ignored, as are parts left over from a bigger team', async () => {
    const parts = {
      ...env,
      ACCOUNTS: JSON.stringify({ 'github:ana-dev': { file: 'old', key: 'old', id: '101' } }),
      ACCOUNTS_PARTS: '2',
      ACCOUNTS_1: JSON.stringify({ 'github:bo': { file: 'f-bo', key: 'k-bo', id: '102' } }),
      ACCOUNTS_2: JSON.stringify({ 'github:ana-dev': { file: 'f-ana', key: 'k-ana', id: '101' } }),
      ACCOUNTS_3: JSON.stringify({ 'github:gone': { file: 'f-gone', key: 'k-gone', id: '999' } }),
    };
    const ask = (login: string, id: number) =>
      handle(
        post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }),
        parts,
        githubApi(login, { id }) as unknown as typeof fetch,
      );
    expect(await (await ask('ana-dev', 101)).json()).toEqual({ file: 'f-ana', key: 'k-ana', admin: false });
    expect((await ask('bo', 102)).status).toBe(200);
    expect((await ask('gone', 999)).status).toBe(404);
  });
  it('a missing, broken or repeated part, or a wrong number of them, hands out nothing: 501', async () => {
    const one = JSON.stringify({ 'github:bo': { file: 'f-bo', key: 'k-bo', id: '102' } });
    const cases: Partial<Env>[] = [
      { ACCOUNTS_PARTS: '2', ACCOUNTS_1: one },
      { ACCOUNTS_PARTS: '2', ACCOUNTS_1: one, ACCOUNTS_2: '{no json' },
      { ACCOUNTS_PARTS: '2', ACCOUNTS_1: one, ACCOUNTS_2: '[]' },
      { ACCOUNTS_PARTS: '2', ACCOUNTS_1: one, ACCOUNTS_2: one },
      ...['0', '-1', '1.5', 'two', '65', '100'].map((n) => ({ ACCOUNTS_PARTS: n, ACCOUNTS_1: one })),
    ];
    for (const parts of cases) {
      const f = vi.fn();
      const r = await handle(
        post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }),
        { ...env, ...parts },
        f as unknown as typeof fetch,
      );
      expect([r.status, await r.json()]).toEqual([501, { error: 'accounts_not_configured' }]);
      expect(f).not.toHaveBeenCalled();
    }
  });
  it('an incomplete entry is not handed out', async () => {
    const r = await handle(
      post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }),
      { ...env, ACCOUNTS: JSON.stringify({ 'github:x': { file: 'f' } }) },
      asUser('x') as unknown as typeof fetch,
    );
    expect(r.status).toBe(404);
  });
});

describe('POST /github/revoke', () => {
  const revoke = (body: unknown, f: unknown, e: Env = env, origin: string | null = SITE) =>
    handle(post('/github/revoke', body, {}, origin), e, f as typeof fetch);
  it('revokes with the application credentials and returns neither the token nor the secret', async () => {
    const f = vi.fn(async () => new Response(null, { status: 204 }));
    const r = await revoke({ token: 'ghu_tok' }, f);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ revoked: true });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.github.com/applications/Iv1.public/token');
    expect(init.method).toBe('DELETE');
    expect((init.headers as Record<string, string>).Authorization).toBe(`Basic ${btoa('Iv1.public:TOP-SECRET-VALUE')}`);
    expect(JSON.parse(init.body as string)).toEqual({ access_token: 'ghu_tok' });
  });
  it('a token of another application is not revoked; a GitHub failure is 502', async () => {
    for (const [status, expected] of [
      [404, 401],
      [422, 401],
      [401, 502],
      [500, 502],
      [200, 502],
    ] as const) {
      const r = await revoke(
        { token: 'gho_de_otra' },
        vi.fn(async () => reply({ message: 'x' }, status)),
      );
      expect(r.status, String(status)).toBe(expected);
      expect(await r.text()).not.toMatch(/TOP-SECRET-VALUE|gho_de_otra/);
    }
    expect(
      (
        await revoke(
          { token: 't' },
          vi.fn(async () => {
            throw new Error('x');
          }),
        )
      ).status,
    ).toBe(502);
  });
  it('requires an allowed origin, POST, a well-formed token and the configured application, and limits the rate', async () => {
    const never = vi.fn();
    expect((await revoke({ token: 't' }, never, env, 'https://evil.example')).status).toBe(403);
    expect((await revoke({ token: 't' }, never, env, null)).status).toBe(403);
    expect((await handle(new Request('https://a.dev/github/revoke', { headers: { Origin: SITE } }), env)).status).toBe(
      405,
    );
    for (const body of [{}, { token: 1 }, { token: 'a b' }, { token: 'a'.repeat(2049) }, '{'])
      expect((await revoke(body, never)).status).toBe(400);
    expect((await revoke({ token: 't' }, never, { ...env, GITHUB_CLIENT_SECRET: undefined })).status).toBe(501);
    expect(never).not.toHaveBeenCalled();
    const limiter = new RateLimiter(1);
    const f = vi.fn(async () => new Response(null, { status: 204 })) as unknown as typeof fetch;
    const call = () => handle(post('/github/revoke', { token: 't' }), env, { ip: 'r', limiter, fetch: f, now: 1_000 });
    expect((await call()).status).toBe(200);
    expect((await call()).status).toBe(429);
  });
});

describe('security', () => {
  it('every answer carries security headers and is not cached', async () => {
    for (const r of [
      await handle(new Request('https://a.dev/health'), env),
      await handle(post('/key', {}, {}, 'https://evil.example'), env),
      await handle(
        post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }),
        env,
        vi.fn(async () => reply({ login: 'bo' })) as unknown as typeof fetch,
      ),
    ]) {
      expect(r.headers.get('Cache-Control')).toBe('no-store');
      expect(r.headers.get('X-Content-Type-Options')).toBe('nosniff');
      expect(r.headers.get('Referrer-Policy')).toBe('no-referrer');
      expect(r.headers.get('Content-Security-Policy')).toContain("default-src 'none'");
      expect(r.headers.get('Strict-Transport-Security')).toContain('max-age=');
      expect(r.headers.get('X-Frame-Options')).toBe('DENY');
    }
  });
  it('limits the rate per address and returns 429 with Retry-After', async () => {
    const limiter = new RateLimiter(2);
    const f = githubApi('nadie');
    const call = (ip: string) =>
      handle(post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }), env, {
        ip,
        limiter,
        fetch: f as unknown as typeof fetch,
        now: 1_000,
      });
    expect((await call('1.1.1.1')).status).toBe(404);
    expect((await call('1.1.1.1')).status).toBe(404);
    const blocked = await call('1.1.1.1');
    expect(blocked.status).toBe(429);
    expect(await blocked.json()).toEqual({ error: 'rate_limited' });
    expect(Number(blocked.headers.get('Retry-After'))).toBeGreaterThan(0);
    expect(blocked.headers.get('Access-Control-Allow-Origin')).toBe(SITE);
    expect(f).toHaveBeenCalledTimes(2); // only the token check: the login already comes in the answer
    expect((await call('2.2.2.2')).status).toBe(404);
  });
  it('the window renews and a limit of 0 turns it off', () => {
    const l = new RateLimiter(1, 1000);
    expect(l.check('a', 0)).toBe(0);
    expect(l.check('a', 10)).toBeGreaterThan(0);
    expect(l.check('a', 1001)).toBe(0);
    const off = new RateLimiter(0);
    for (let i = 0; i < 100; i++) expect(off.check('a')).toBe(0);
  });
  it('does not count requests of origins that are not allowed, nor /health', async () => {
    const limiter = new RateLimiter(1);
    for (let i = 0; i < 5; i++) {
      expect((await handle(new Request('https://a.dev/health'), env, { ip: 'x', limiter })).status).toBe(200);
      expect((await handle(post('/key', {}, {}, 'https://evil.example'), env, { ip: 'x', limiter })).status).toBe(403);
    }
  });
  it('forwards code_verifier (PKCE) only if its format is valid', async () => {
    const f = vi.fn(async () => reply({ access_token: 'gho_p', scope: '' }));
    const verifier = 'a'.repeat(43);
    const ok = await handle(
      post('/github/token', { code: 'c', redirect_uri: SITE, code_verifier: verifier }),
      env,
      f as unknown as typeof fetch,
    );
    expect(ok.status).toBe(200);
    expect(JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string).code_verifier).toBe(
      verifier,
    );
    const bad = await handle(
      post('/github/token', { code: 'c', redirect_uri: SITE, code_verifier: 'corto' }),
      env,
      f as unknown as typeof fetch,
    );
    expect(bad.status).toBe(400);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('internal errors and answers never contain the token received', async () => {
    const token = 'gho_SUPERSECRETTOKEN1234567890';
    const down = vi.fn(async () => {
      throw new Error(`failure with ${token}`);
    });
    for (const f of [
      down,
      vi.fn(async () => reply({ message: 'Bad credentials' }, 401)),
      vi.fn(async () => reply({}, 500)),
    ]) {
      const r = await handle(
        post('/key', { provider: 'github' }, { Authorization: `Bearer ${token}` }),
        env,
        f as unknown as typeof fetch,
      );
      expect(await r.text()).not.toContain(token);
    }
  });
});
