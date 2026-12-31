import { describe, expect, it, vi } from 'vitest';
import { handle, type Env } from '../../src/index';

const SITE = 'https://wrapped.example.org';
const AZ_APP = '11111111-2222-3333-4444-555555555555';
const env: Env = {
  ALLOWED_ORIGINS: SITE,
  RATE_LIMIT_PER_MINUTE: '0',
  GITEA_HOSTS: 'git.example.com=cid, codeberg.org=app-cb, forge.example.org=wrong, open.example.com',
  BITBUCKET_CLIENT_ID: 'bb-key',
  BITBUCKET_CLIENT_SECRET: 'BB-SECRET-VALUE',
  AZURE_CLIENT_ID: AZ_APP,
  AZURE_TENANTS: 'AAAAAAAA-0000-0000-0000-000000000001',
  GITLAB_HOSTS: 'gitlab.example.com=gl-app, gl.example.org',
  ACCOUNTS: JSON.stringify({
    'gitea:git.example.com:ana': { file: 'f-ana', key: 'k-ana', admin: true, id: '201' },
    'gitea:codeberg.org:bo': { file: 'f-bo', key: 'k-bo', id: '202' },
    'bitbucket:bitbucket.org:557058:ana-id': { file: 'f-ana', key: 'k-ana' },
    'azure-devops:aaaaaaaa-0000-0000-0000-000000000001:bbbbbbbb-0000-0000-0000-000000000002': {
      file: 'f-ana',
      key: 'k-ana',
      admin: true,
    },
    'gitlab:gitlab.example.com:ana': { file: 'f-ana', key: 'k-ana', id: '203' },
    'gitlab:gl.example.org:ana': { file: 'f-ana', key: 'k-ana', id: '204' },
  }),
};
const post = (path: string, body: unknown, headers: Record<string, string> = {}, origin: string | null = SITE) =>
  new Request(`https://auth.example.workers.dev${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}), ...headers },
    body: JSON.stringify(body),
  });
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
const f = (fn: (url: string, init: RequestInit) => Response | Promise<Response>) =>
  vi.fn(async (url: string, init: RequestInit) => fn(String(url), init)) as unknown as typeof fetch &
    ReturnType<typeof vi.fn>;
const VERIFIER = 'a'.repeat(43);
/** The signature the service hands out when exchanging a code, which /key demands for Gitea and Bitbucket. */
async function proofOf(
  provider: 'gitea' | 'bitbucket',
  token: string,
  host?: string,
  client_id?: string,
): Promise<string> {
  const body = {
    provider,
    host,
    client_id,
    code: 'c',
    redirect_uri: `${SITE}/`,
    ...(provider === 'gitea' ? { code_verifier: VERIFIER } : {}),
  };
  const r = await handle(
    post('/oauth/token', body),
    env,
    f(() => reply({ access_token: token })),
  );
  return ((await r.json()) as { key_proof: string }).key_proof;
}

describe('POST /oauth/token (Gitea, Forgejo, Codeberg and Bitbucket Cloud)', () => {
  it('Gitea: exchanges the code with PKCE and without a secret, only on allowed servers', async () => {
    const ff = f(() =>
      reply({ access_token: 'gto_abc', expires_in: 3600, refresh_token: 'no-debe-salir', scope: 'x' }),
    );
    const r = await handle(
      post('/oauth/token', {
        provider: 'gitea',
        host: 'Git.Example.com',
        client_id: 'cid',
        code: 'code1',
        redirect_uri: `${SITE}/`,
        code_verifier: VERIFIER,
      }),
      env,
      ff,
    );
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ access_token: 'gto_abc', expires_in: 3600, key_proof: expect.any(String) });
    const [url, init] = (ff as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0]!;
    expect(url).toBe('https://git.example.com/login/oauth/access_token');
    expect(JSON.parse(init.body as string)).toEqual({
      client_id: 'cid',
      grant_type: 'authorization_code',
      code: 'code1',
      redirect_uri: `${SITE}/`,
      code_verifier: VERIFIER,
    });
    expect(JSON.stringify(init)).not.toMatch(/secret/i);
  });
  it('Gitea: also returns the profile read on the server, so that Gitea does not need CORS', async () => {
    const ff = f((url) =>
      url.endsWith('/access_token')
        ? reply({ access_token: 'gto' })
        : reply({ login: 'ana', full_name: 'Ana P', email: 'privado@x.io' }),
    );
    const r = await handle(
      post('/oauth/token', {
        provider: 'gitea',
        host: 'git.example.com',
        client_id: 'cid',
        code: 'c',
        redirect_uri: `${SITE}/`,
        code_verifier: VERIFIER,
      }),
      env,
      ff,
    );
    expect(await r.json()).toEqual({
      access_token: 'gto',
      user: { login: 'ana', name: 'Ana P' },
      key_proof: expect.any(String),
    });
    const calls = (ff as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls;
    expect(calls[1]![0]).toBe('https://git.example.com/api/v1/user');
    expect(calls[1]![1].redirect).toBe('manual');
  });
  it('Gitea: server not allowed, another application or no verifier, without calling the provider', async () => {
    const ff = f(() => reply({}));
    const base = { provider: 'gitea', client_id: 'cid', code: 'c', redirect_uri: `${SITE}/`, code_verifier: VERIFIER };
    for (const host of [
      'evil.example',
      'git.example.com.evil.example',
      'git.example.com@evil.example',
      'git.example.com/x#',
      '',
    ]) {
      expect((await handle(post('/oauth/token', { ...base, host }), env, ff)).status, host).toBe(400);
    }
    expect(
      (await handle(post('/oauth/token', { ...base, host: 'codeberg.org', client_id: 'otra' }), env, ff)).status,
    ).toBe(400);
    expect(
      (await handle(post('/oauth/token', { ...base, host: 'git.example.com', code_verifier: undefined }), env, ff))
        .status,
    ).toBe(400);
    expect(
      (await handle(post('/oauth/token', { ...base, host: 'git.example.com', code_verifier: 'corto' }), env, ff))
        .status,
    ).toBe(400);
    expect(ff).not.toHaveBeenCalled();
    const ok = f(() => reply({ access_token: 't' }));
    expect(
      (await handle(post('/oauth/token', { ...base, host: 'codeberg.org', client_id: 'app-cb' }), env, ok)).status,
    ).toBe(200);
  });
  it('Bitbucket: the consumer secret travels only in the Basic header to bitbucket.org and does not go back to the browser', async () => {
    const ff = f(() => reply({ access_token: 'bbtok', expires_in: 7200, scopes: 'account', refresh_token: 'rt' }));
    const r = await handle(
      post('/oauth/token', { provider: 'bitbucket', code: 'c1', redirect_uri: `${SITE}/` }),
      env,
      ff,
    );
    expect(await r.json()).toEqual({ access_token: 'bbtok', expires_in: 7200, key_proof: expect.any(String) });
    const [url, init] = (ff as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0]!;
    expect(url).toBe('https://bitbucket.org/site/oauth2/access_token');
    expect((init.headers as Record<string, string>).Authorization).toBe(`Basic ${btoa('bb-key:BB-SECRET-VALUE')}`);
    expect(String(init.body)).toBe('grant_type=authorization_code&code=c1');
    expect(
      (
        await handle(
          post('/oauth/token', { provider: 'bitbucket', code: 'c1', redirect_uri: `${SITE}/` }),
          { ...env, BITBUCKET_CLIENT_SECRET: undefined },
          ff,
        )
      ).status,
    ).toBe(501);
  });
  it('rejects origins and redirects of other sites, unknown providers and malformed bodies', async () => {
    const ff = f(() => reply({}));
    expect(
      (
        await handle(
          post(
            '/oauth/token',
            { provider: 'bitbucket', code: 'c', redirect_uri: `${SITE}/` },
            {},
            'https://evil.example',
          ),
          env,
          ff,
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await handle(
          post('/oauth/token', { provider: 'bitbucket', code: 'c', redirect_uri: 'https://evil.example/' }),
          env,
          ff,
        )
      ).status,
    ).toBe(400);
    expect(
      (await handle(post('/oauth/token', { provider: 'github', code: 'c', redirect_uri: `${SITE}/` }), env, ff)).status,
    ).toBe(400);
    expect((await handle(post('/oauth/token', { provider: 'bitbucket' }), env, ff)).status).toBe(400);
    expect(
      (await handle(new Request('https://a.dev/oauth/token', { headers: { Origin: SITE } }), env, ff)).status,
    ).toBe(405);
    expect(ff).not.toHaveBeenCalled();
  });
  it('translates provider errors without leaking other fields and limits the rate like the rest', async () => {
    const bad = f(() => reply({ error: 'invalid_grant', error_description: 'internal secret' }, 400));
    const r = await handle(
      post('/oauth/token', { provider: 'bitbucket', code: 'c', redirect_uri: `${SITE}/` }),
      env,
      bad,
    );
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ error: 'invalid_grant' });
    const down = f(() => {
      throw new Error('x');
    });
    expect(
      (await handle(post('/oauth/token', { provider: 'bitbucket', code: 'c', redirect_uri: `${SITE}/` }), env, down))
        .status,
    ).toBe(502);
    const limited = { ...env, RATE_LIMIT_PER_MINUTE: '1' };
    const ok = f(() => reply({ access_token: 't' }));
    const mk = () => post('/oauth/token', { provider: 'bitbucket', code: 'c', redirect_uri: `${SITE}/` });
    const { RateLimiter } = await import('../../src/http/rate-limiter');
    const limiter = new RateLimiter(1);
    expect((await handle(mk(), limited, { fetch: ok, limiter, ip: '1.1.1.1', now: 0 })).status).toBe(200);
    const second = await handle(mk(), limited, { fetch: ok, limiter, ip: '1.1.1.1', now: 1 });
    expect(second.status).toBe(429);
    expect(second.headers.get('Retry-After')).toBeTruthy();
  });
});

describe('POST /key with the new providers', () => {
  const key = (body: object, ff: typeof fetch, e: Env = env, token = 't') =>
    handle(post('/key', body, { Authorization: `Bearer ${token}` }), e, ff);
  const never = vi.fn() as unknown as typeof fetch;
  it('Gitea, Forgejo and Codeberg share the key and only the allowed servers are asked', async () => {
    const ff = f(() => reply({ login: 'Ana', id: 201, email: 'private@x.io' }));
    const proof = await proofOf('gitea', 't', 'git.example.com', 'cid');
    for (const provider of ['gitea', 'forgejo']) {
      const r = await key({ provider, host: 'git.example.com', proof }, ff);
      expect(await r.json()).toEqual({ file: 'f-ana', key: 'k-ana', admin: true });
    }
    expect((ff as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0]![0]).toBe(
      'https://git.example.com/api/v1/user',
    );
    const cb = f(() => reply({ login: 'bo', id: 202 }));
    const r = await key({ provider: 'codeberg', proof: await proofOf('gitea', 't', 'codeberg.org', 'app-cb') }, cb);
    expect(await r.json()).toEqual({ file: 'f-bo', key: 'k-bo', admin: false });
    expect((cb as unknown as { mock: { calls: [string][] } }).mock.calls[0]![0]).toBe(
      'https://codeberg.org/api/v1/user',
    );
    for (const host of ['evil.example', 'git.example.com.evil.example', ''])
      expect((await key({ provider: 'gitea', host, proof }, never)).status).toBeGreaterThanOrEqual(400);
    expect(never).not.toHaveBeenCalled();
    expect(
      (
        await key(
          { provider: 'gitea', host: 'git.example.com', proof },
          f(() => reply({}, 401)),
        )
      ).status,
    ).toBe(401);
  });
  it('Gitea and Bitbucket: without the exchange signature, or with that of another token, another server or an expired one, nothing is handed out and the provider is not asked', async () => {
    const proof = await proofOf('gitea', 't', 'git.example.com', 'cid');
    const [exp, sig] = proof.split('.') as [string, string];
    const spy = vi.fn() as unknown as typeof fetch;
    for (const body of [
      { provider: 'gitea', host: 'git.example.com' },
      { provider: 'gitea', host: 'git.example.com', proof: `${Number(exp) + 60}.${sig}` },
      { provider: 'gitea', host: 'codeberg.org', proof },
      { provider: 'gitea', host: 'open.example.com', proof },
      { provider: 'bitbucket', proof },
    ])
      expect((await key(body, spy)).status, JSON.stringify(body)).toBe(401);
    expect((await key({ provider: 'gitea', host: 'git.example.com', proof }, spy, env, 'token-personal')).status).toBe(
      401,
    );
    expect(
      (
        await key({ provider: 'gitea', host: 'git.example.com', proof }, spy, {
          ...env,
          GITEA_HOSTS: 'git.example.com=otra-app',
        })
      ).status,
    ).toBe(401);
    vi.useFakeTimers({ now: Date.now() + 9 * 3600_000 });
    try {
      expect((await key({ provider: 'gitea', host: 'git.example.com', proof }, spy)).status).toBe(401);
    } finally {
      vi.useRealTimers();
    }
    expect(spy).not.toHaveBeenCalled();
  });
  it('Bitbucket: asks api.bitbucket.org without following redirects and looks up bitbucket:bitbucket.org:<account_id>', async () => {
    const ff = f(() => reply({ nickname: 'AnaP', account_id: '557058:Ana-ID', display_name: 'Ana' }));
    const proof = await proofOf('bitbucket', 't');
    const r = await key({ provider: 'bitbucket', proof }, ff);
    expect(await r.json()).toEqual({ file: 'f-ana', key: 'k-ana', admin: false });
    const [url, init] = (ff as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0]!;
    expect(url).toBe('https://api.bitbucket.org/2.0/user');
    expect(init.redirect).toBe('manual');
    expect(
      (await key({ provider: 'bitbucket', proof }, never, { ...env, BITBUCKET_CLIENT_ID: undefined })).status,
    ).toBe(401);
  });
  const jwt = (claims: object) => `${btoa('{"alg":"RS256"}')}.${btoa(JSON.stringify(claims)).replace(/=+$/, '')}.firma`;
  it('Bitbucket: copying another person’s nickname does not hand out their key, and without account_id there is no alternative', async () => {
    const proof = await proofOf('bitbucket', 't');
    // Whoever copies the configured nickname has another account_id; also when the nickname is the account_id of another person.
    for (const user of [
      { nickname: 'anap', account_id: '557058:intruso' },
      { nickname: '557058:ana-id', account_id: '557058:intruso' },
    ]) {
      expect(
        (
          await key(
            { provider: 'bitbucket', proof },
            f(() => reply(user)),
          )
        ).status,
        user.nickname,
      ).toBe(404);
    }
    expect(
      (
        await key(
          { provider: 'bitbucket', proof },
          f(() => reply({ nickname: '557058:ana-id' })),
        )
      ).status,
    ).toBe(502);
  });
  it('Gitea: a username that now belongs to another person does not hand out the key', async () => {
    const proof = await proofOf('gitea', 't', 'git.example.com', 'cid');
    for (const user of [{ login: 'ana', id: 999 }, { login: 'ana' }]) {
      expect(
        (
          await key(
            { provider: 'gitea', host: 'git.example.com', proof },
            f(() => reply(user)),
          )
        ).status,
      ).toBe(404);
    }
  });
  it('the exchange signature does not use ACCOUNTS directly as its key', async () => {
    const [exp] = (await proofOf('gitea', 't', 'git.example.com', 'cid')).split('.') as [string];
    const enc = new TextEncoder();
    const b64url = (b: ArrayBuffer): string => Buffer.from(b).toString('base64url');
    const direct = await crypto.subtle.importKey(
      'raw',
      enc.encode(env.ACCOUNTS as string),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    const digest = b64url(await crypto.subtle.digest('SHA-256', enc.encode('t')));
    const forged = b64url(
      await crypto.subtle.sign('HMAC', direct, enc.encode(`key-proof|gitea|git.example.com|cid|${digest}|${exp}`)),
    );
    const never = vi.fn() as unknown as typeof fetch;
    expect((await key({ provider: 'gitea', host: 'git.example.com', proof: `${exp}.${forged}` }, never)).status).toBe(
      401,
    );
    expect(never).not.toHaveBeenCalled();
  });
  const TID = 'aaaaaaaa-0000-0000-0000-000000000001';
  const good = {
    appid: AZ_APP,
    aud: '499b84ac-1321-427f-aa17-267ca6975798',
    exp: Math.floor(Date.now() / 1000) + 3600,
    tid: TID,
    oid: 'BBBBBBBB-0000-0000-0000-000000000002',
    preferred_username: 'ana@contoso.com',
  };
  const azure = (claims: object, ff: typeof fetch, e: Env = env) =>
    key({ provider: 'azure-devops' }, ff, e, jwt(claims));
  const profile = (email: string) => f(() => reply({ id: 'p1', emailAddress: email, displayName: 'x' }));
  it('Azure DevOps: the identity is tid + oid; changing the profile e-mail or the sign-in name does not give another person’s key', async () => {
    const intruder = {
      ...good,
      oid: 'cccccccc-0000-0000-0000-000000000003',
      preferred_username: 'ana@contoso.com',
      upn: 'ana@contoso.com',
    };
    expect((await azure(intruder, profile('ana@contoso.com'))).status).toBe(404);
    // And the person it is receives it even after changing their e-mail.
    expect((await azure({ ...good, preferred_username: 'otra@x.io' }, profile('otra@x.io'))).status).toBe(200);
    expect((await azure({ ...good, oid: undefined }, profile('ana@contoso.com'))).status).toBe(401);
  });
  it('Azure DevOps: another tenant is rejected and without AZURE_TENANTS (or without a GUID) no key is handed out', async () => {
    const never = vi.fn() as unknown as typeof fetch;
    expect((await azure({ ...good, tid: 'dddddddd-0000-0000-0000-000000000004' }, never)).status).toBe(401);
    for (const tenants of [undefined, '', 'contoso.onmicrosoft.com, organizations']) {
      const r = await azure(good, never, { ...env, AZURE_TENANTS: tenants });
      expect(r.status, String(tenants)).toBe(501);
      expect(await r.json()).toEqual({ error: 'azure_tenants_not_configured' });
    }
    expect(never).not.toHaveBeenCalled();
    // A 203 answer (the Azure DevOps sign-in page) is not an accepted token.
    expect(
      (
        await azure(
          good,
          f(() => new Response('<html>', { status: 203 })),
        )
      ).status,
    ).toBe(401);
  });
  const gitlab = (info: (token: string) => Response) =>
    f((url) => (url.endsWith('/oauth/token/info') ? info(url) : reply({ username: 'Ana', id: 203 })));
  it('GitLab: only hands the key to a token issued to the configured application', async () => {
    const good = gitlab(() => reply({ resource_owner_id: 1, application: { uid: 'gl-app' } }));
    const r = await key({ provider: 'gitlab', host: 'gitlab.example.com' }, good);
    expect(await r.json()).toEqual({ file: 'f-ana', key: 'k-ana', admin: false });
    const calls = (good as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls;
    expect(calls[0]![0]).toBe('https://gitlab.example.com/oauth/token/info');
    expect(calls[0]![1].redirect).toBe('manual');
    const cases: [string, () => Response][] = [
      ['another application', () => reply({ application: { uid: 'other' } })],
      ['personal token', () => reply({ error: 'invalid_token' }, 401)],
      ['no application', () => reply({ resource_owner_id: 1, application: null })],
      ['redirect', () => new Response('', { status: 302 })],
    ];
    for (const [name, info] of cases) {
      const ff = gitlab(info);
      expect((await key({ provider: 'gitlab', host: 'gitlab.example.com' }, ff)).status, name).toBe(401);
      expect((ff as unknown as { mock: { calls: unknown[] } }).mock.calls).toHaveLength(1);
    }
  });
  it('GitLab: a server without a client identifier in GITLAB_HOSTS hands out no keys', async () => {
    const never = vi.fn() as unknown as typeof fetch;
    const r = await key({ provider: 'gitlab', host: 'gl.example.org' }, never);
    expect(r.status).toBe(501);
    expect(await r.json()).toEqual({ error: 'gitlab_client_not_configured' });
    expect(never).not.toHaveBeenCalled();
  });
  it('Azure DevOps: checks application, audience, expiry and tenant before trusting the token', async () => {
    const ff = profile('Ana@Contoso.com');
    const r = await handle(
      post('/key', { provider: 'azure-devops' }, { Authorization: `Bearer ${jwt(good)}` }),
      env,
      ff,
    );
    expect(await r.json()).toEqual({ file: 'f-ana', key: 'k-ana', admin: true });
    expect((ff as unknown as { mock: { calls: [string][] } }).mock.calls[0]![0]).toContain(
      'https://app.vssps.visualstudio.com/_apis/profile/profiles/me',
    );
    const never = vi.fn();
    for (const claims of [
      { ...good, appid: 'other-app' },
      { ...good, aud: 'https://graph.microsoft.com' },
      { ...good, exp: 1 },
      { ...good, tid: 'other' },
    ]) {
      const x = await handle(
        post('/key', { provider: 'azure-devops' }, { Authorization: `Bearer ${jwt(claims)}` }),
        env,
        never as unknown as typeof fetch,
      );
      expect(x.status).toBe(401);
    }
    expect(
      (
        await handle(
          post('/key', { provider: 'azure-devops' }, { Authorization: 'Bearer no-es-jwt' }),
          env,
          never as unknown as typeof fetch,
        )
      ).status,
    ).toBe(401);
    expect(never).not.toHaveBeenCalled();
    // A token that looks good but Azure DevOps does not accept (forged signature): 401.
    const forged = f(() => new Response('', { status: 302, headers: { location: 'https://login' } }));
    expect(
      (await handle(post('/key', { provider: 'azure-devops' }, { Authorization: `Bearer ${jwt(good)}` }), env, forged))
        .status,
    ).toBe(401);
    expect(
      (
        await handle(
          post('/key', { provider: 'azure-devops' }, { Authorization: `Bearer ${jwt(good)}` }),
          { ...env, AZURE_CLIENT_ID: undefined },
          ff,
        )
      ).status,
    ).toBe(501);
  });
});
