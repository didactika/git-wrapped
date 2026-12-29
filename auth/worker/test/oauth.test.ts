import { describe, expect, it, vi } from 'vitest';
import { handle, type Env } from '../src/index';

const SITE = 'https://wrapped.example.org';
const AZ_APP = '11111111-2222-3333-4444-555555555555';
const env: Env = {
  ALLOWED_ORIGINS: SITE, RATE_LIMIT_PER_MINUTE: '0',
  GITEA_HOSTS: 'git.example.com=cid, codeberg.org=app-cb, forge.example.org=wrong, open.example.com',
  BITBUCKET_CLIENT_ID: 'bb-key', BITBUCKET_CLIENT_SECRET: 'BB-SECRET-VALUE',
  AZURE_CLIENT_ID: AZ_APP, AZURE_TENANTS: 'tenant-1',
  ACCOUNTS: JSON.stringify({
    'gitea:git.example.com:ana': { file: 'f-ana', key: 'k-ana', admin: true },
    'gitea:codeberg.org:bo': { file: 'f-bo', key: 'k-bo' },
    'bitbucket:bitbucket.org:anap': { file: 'f-ana', key: 'k-ana' },
    'azure-devops:dev.azure.com:ana@contoso.com': { file: 'f-ana', key: 'k-ana', admin: true },
  }),
};
const post = (path: string, body: unknown, headers: Record<string, string> = {}, origin: string | null = SITE) =>
  new Request(`https://auth.example.workers.dev${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}), ...headers }, body: JSON.stringify(body) });
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
const f = (fn: (url: string, init: RequestInit) => Response | Promise<Response>) => vi.fn(async (url: string, init: RequestInit) => fn(String(url), init)) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
const VERIFIER = 'a'.repeat(43);
/** La firma que el servicio entrega al canjear un código y que /key exige en Gitea y Bitbucket. */
async function proofOf(provider: 'gitea' | 'bitbucket', token: string, host?: string, client_id?: string): Promise<string> {
  const body = { provider, host, client_id, code: 'c', redirect_uri: `${SITE}/`, ...(provider === 'gitea' ? { code_verifier: VERIFIER } : {}) };
  const r = await handle(post('/oauth/token', body), env, f(() => reply({ access_token: token })));
  return ((await r.json()) as { key_proof: string }).key_proof;
}

describe('POST /oauth/token (Gitea, Forgejo, Codeberg y Bitbucket Cloud)', () => {
  it('Gitea: canjea el código con PKCE y sin secreto, solo en servidores permitidos', async () => {
    const ff = f(() => reply({ access_token: 'gto_abc', expires_in: 3600, refresh_token: 'no-debe-salir', scope: 'x' }));
    const r = await handle(post('/oauth/token', { provider: 'gitea', host: 'Git.Example.com', client_id: 'cid', code: 'code1', redirect_uri: `${SITE}/`, code_verifier: VERIFIER }), env, ff);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ access_token: 'gto_abc', expires_in: 3600, key_proof: expect.any(String) });
    const [url, init] = (ff as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0]!;
    expect(url).toBe('https://git.example.com/login/oauth/access_token');
    expect(JSON.parse(init.body as string)).toEqual({ client_id: 'cid', grant_type: 'authorization_code', code: 'code1', redirect_uri: `${SITE}/`, code_verifier: VERIFIER });
    expect(JSON.stringify(init)).not.toMatch(/secret/i);
  });
  it('Gitea: devuelve también el perfil leído en el servidor, para que Gitea no necesite CORS', async () => {
    const ff = f((url) => (url.endsWith('/access_token') ? reply({ access_token: 'gto' }) : reply({ login: 'ana', full_name: 'Ana P', email: 'privado@x.io' })));
    const r = await handle(post('/oauth/token', { provider: 'gitea', host: 'git.example.com', client_id: 'cid', code: 'c', redirect_uri: `${SITE}/`, code_verifier: VERIFIER }), env, ff);
    expect(await r.json()).toEqual({ access_token: 'gto', user: { login: 'ana', name: 'Ana P' }, key_proof: expect.any(String) });
    const calls = (ff as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls;
    expect(calls[1]![0]).toBe('https://git.example.com/api/v1/user');
    expect(calls[1]![1].redirect).toBe('manual');
  });
  it('Gitea: servidor no permitido, otra aplicación o sin verificador, sin llamar al proveedor', async () => {
    const ff = f(() => reply({}));
    const base = { provider: 'gitea', client_id: 'cid', code: 'c', redirect_uri: `${SITE}/`, code_verifier: VERIFIER };
    for (const host of ['evil.example', 'git.example.com.evil.example', 'git.example.com@evil.example', 'git.example.com/x#', '']) {
      expect((await handle(post('/oauth/token', { ...base, host }), env, ff)).status, host).toBe(400);
    }
    expect((await handle(post('/oauth/token', { ...base, host: 'codeberg.org', client_id: 'otra' }), env, ff)).status).toBe(400);
    expect((await handle(post('/oauth/token', { ...base, host: 'git.example.com', code_verifier: undefined }), env, ff)).status).toBe(400);
    expect((await handle(post('/oauth/token', { ...base, host: 'git.example.com', code_verifier: 'corto' }), env, ff)).status).toBe(400);
    expect(ff).not.toHaveBeenCalled();
    const ok = f(() => reply({ access_token: 't' }));
    expect((await handle(post('/oauth/token', { ...base, host: 'codeberg.org', client_id: 'app-cb' }), env, ok)).status).toBe(200);
  });
  it('Bitbucket: el secreto del consumidor viaja solo en la cabecera Basic hacia bitbucket.org y no vuelve al navegador', async () => {
    const ff = f(() => reply({ access_token: 'bbtok', expires_in: 7200, scopes: 'account', refresh_token: 'rt' }));
    const r = await handle(post('/oauth/token', { provider: 'bitbucket', code: 'c1', redirect_uri: `${SITE}/` }), env, ff);
    expect(await r.json()).toEqual({ access_token: 'bbtok', expires_in: 7200, key_proof: expect.any(String) });
    const [url, init] = (ff as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0]!;
    expect(url).toBe('https://bitbucket.org/site/oauth2/access_token');
    expect((init.headers as Record<string, string>).Authorization).toBe(`Basic ${btoa('bb-key:BB-SECRET-VALUE')}`);
    expect(String(init.body)).toBe('grant_type=authorization_code&code=c1');
    expect((await handle(post('/oauth/token', { provider: 'bitbucket', code: 'c1', redirect_uri: `${SITE}/` }), { ...env, BITBUCKET_CLIENT_SECRET: undefined }, ff)).status).toBe(501);
  });
  it('rechaza orígenes y redirecciones de otros sitios, proveedores desconocidos y cuerpos mal formados', async () => {
    const ff = f(() => reply({}));
    expect((await handle(post('/oauth/token', { provider: 'bitbucket', code: 'c', redirect_uri: `${SITE}/` }, {}, 'https://evil.example'), env, ff)).status).toBe(403);
    expect((await handle(post('/oauth/token', { provider: 'bitbucket', code: 'c', redirect_uri: 'https://evil.example/' }), env, ff)).status).toBe(400);
    expect((await handle(post('/oauth/token', { provider: 'github', code: 'c', redirect_uri: `${SITE}/` }), env, ff)).status).toBe(400);
    expect((await handle(post('/oauth/token', { provider: 'bitbucket' }), env, ff)).status).toBe(400);
    expect((await handle(new Request('https://a.dev/oauth/token', { headers: { Origin: SITE } }), env, ff)).status).toBe(405);
    expect(ff).not.toHaveBeenCalled();
  });
  it('traduce los errores del proveedor sin filtrar otros campos y limita el ritmo como el resto', async () => {
    const bad = f(() => reply({ error: 'invalid_grant', error_description: 'secreto interno' }, 400));
    const r = await handle(post('/oauth/token', { provider: 'bitbucket', code: 'c', redirect_uri: `${SITE}/` }), env, bad);
    expect(r.status).toBe(400); expect(await r.json()).toEqual({ error: 'invalid_grant' });
    const down = f(() => { throw new Error('x'); });
    expect((await handle(post('/oauth/token', { provider: 'bitbucket', code: 'c', redirect_uri: `${SITE}/` }), env, down)).status).toBe(502);
    const limited = { ...env, RATE_LIMIT_PER_MINUTE: '1' };
    const ok = f(() => reply({ access_token: 't' }));
    const mk = () => post('/oauth/token', { provider: 'bitbucket', code: 'c', redirect_uri: `${SITE}/` });
    const { RateLimiter } = await import('../src/ratelimit');
    const limiter = new RateLimiter(1);
    expect((await handle(mk(), limited, { fetch: ok, limiter, ip: '1.1.1.1', now: 0 })).status).toBe(200);
    const second = await handle(mk(), limited, { fetch: ok, limiter, ip: '1.1.1.1', now: 1 });
    expect(second.status).toBe(429); expect(second.headers.get('Retry-After')).toBeTruthy();
  });
});

describe('POST /key con los proveedores nuevos', () => {
  const key = (body: object, ff: typeof fetch, e: Env = env, token = 't') => handle(post('/key', body, { Authorization: `Bearer ${token}` }), e, ff);
  const never = vi.fn() as unknown as typeof fetch;
  it('Gitea, Forgejo y Codeberg comparten clave y solo se consultan los servidores permitidos', async () => {
    const ff = f(() => reply({ login: 'Ana', email: 'private@x.io' }));
    const proof = await proofOf('gitea', 't', 'git.example.com', 'cid');
    for (const provider of ['gitea', 'forgejo']) {
      const r = await key({ provider, host: 'git.example.com', proof }, ff);
      expect(await r.json()).toEqual({ file: 'f-ana', key: 'k-ana', admin: true });
    }
    expect((ff as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0]![0]).toBe('https://git.example.com/api/v1/user');
    const cb = f(() => reply({ login: 'bo' }));
    const r = await key({ provider: 'codeberg', proof: await proofOf('gitea', 't', 'codeberg.org', 'app-cb') }, cb);
    expect(await r.json()).toEqual({ file: 'f-bo', key: 'k-bo', admin: false });
    expect((cb as unknown as { mock: { calls: [string][] } }).mock.calls[0]![0]).toBe('https://codeberg.org/api/v1/user');
    for (const host of ['evil.example', 'git.example.com.evil.example', '']) expect((await key({ provider: 'gitea', host, proof }, never)).status).toBeGreaterThanOrEqual(400);
    expect(never).not.toHaveBeenCalled();
    expect((await key({ provider: 'gitea', host: 'git.example.com', proof }, f(() => reply({}, 401)))).status).toBe(401);
  });
  it('Gitea y Bitbucket: sin la firma del canje, con la de otro token, otro servidor o caducada, no se entrega nada ni se consulta al proveedor', async () => {
    const proof = await proofOf('gitea', 't', 'git.example.com', 'cid');
    const [exp, sig] = proof.split('.') as [string, string];
    const spy = vi.fn() as unknown as typeof fetch;
    for (const body of [
      { provider: 'gitea', host: 'git.example.com' },
      { provider: 'gitea', host: 'git.example.com', proof: `${Number(exp) + 60}.${sig}` },
      { provider: 'gitea', host: 'codeberg.org', proof },
      { provider: 'gitea', host: 'open.example.com', proof },
      { provider: 'bitbucket', proof },
    ]) expect((await key(body, spy)).status, JSON.stringify(body)).toBe(401);
    expect((await key({ provider: 'gitea', host: 'git.example.com', proof }, spy, env, 'token-personal')).status).toBe(401);
    expect((await key({ provider: 'gitea', host: 'git.example.com', proof }, spy, { ...env, GITEA_HOSTS: 'git.example.com=otra-app' })).status).toBe(401);
    vi.useFakeTimers({ now: Date.now() + 9 * 3600_000 });
    try { expect((await key({ provider: 'gitea', host: 'git.example.com', proof }, spy)).status).toBe(401); } finally { vi.useRealTimers(); }
    expect(spy).not.toHaveBeenCalled();
  });
  it('Bitbucket: consulta api.bitbucket.org sin seguir redirecciones y busca bitbucket:bitbucket.org:<apodo>', async () => {
    const ff = f(() => reply({ nickname: 'AnaP', account_id: 'x', display_name: 'Ana' }));
    const proof = await proofOf('bitbucket', 't');
    const r = await key({ provider: 'bitbucket', proof }, ff);
    expect(await r.json()).toEqual({ file: 'f-ana', key: 'k-ana', admin: false });
    const [url, init] = (ff as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0]!;
    expect(url).toBe('https://api.bitbucket.org/2.0/user');
    expect(init.redirect).toBe('manual');
    expect((await key({ provider: 'bitbucket', proof }, never, { ...env, BITBUCKET_CLIENT_ID: undefined })).status).toBe(401);
  });
  const jwt = (claims: object) => `${btoa('{"alg":"RS256"}')}.${btoa(JSON.stringify(claims)).replace(/=+$/, '')}.firma`;
  const good = { appid: AZ_APP, aud: '499b84ac-1321-427f-aa17-267ca6975798', exp: Math.floor(Date.now() / 1000) + 3600, tid: 'tenant-1', preferred_username: 'ana@contoso.com' };
  it('Azure DevOps: comprueba aplicación, destinatario, caducidad e inquilino antes de fiarse del token', async () => {
    const ff = f(() => reply({ emailAddress: 'Ana@Contoso.com', displayName: 'Ana' }));
    const r = await handle(post('/key', { provider: 'azure-devops' }, { Authorization: `Bearer ${jwt(good)}` }), env, ff);
    expect(await r.json()).toEqual({ file: 'f-ana', key: 'k-ana', admin: true });
    expect((ff as unknown as { mock: { calls: [string][] } }).mock.calls[0]![0]).toContain('https://app.vssps.visualstudio.com/_apis/profile/profiles/me');
    const never = vi.fn();
    for (const claims of [{ ...good, appid: 'otra-app' }, { ...good, aud: 'https://graph.microsoft.com' }, { ...good, exp: 1 }, { ...good, tid: 'otro' }]) {
      const x = await handle(post('/key', { provider: 'azure-devops' }, { Authorization: `Bearer ${jwt(claims)}` }), env, never as unknown as typeof fetch);
      expect(x.status).toBe(401);
    }
    expect((await handle(post('/key', { provider: 'azure-devops' }, { Authorization: 'Bearer no-es-jwt' }), env, never as unknown as typeof fetch)).status).toBe(401);
    expect(never).not.toHaveBeenCalled();
    // Un token que parece bueno pero que Azure DevOps no acepta (firma falsa): 401.
    const forged = f(() => new Response('', { status: 302, headers: { location: 'https://login' } }));
    expect((await handle(post('/key', { provider: 'azure-devops' }, { Authorization: `Bearer ${jwt(good)}` }), env, forged)).status).toBe(401);
    expect((await handle(post('/key', { provider: 'azure-devops' }, { Authorization: `Bearer ${jwt(good)}` }), { ...env, AZURE_CLIENT_ID: undefined }, ff)).status).toBe(501);
  });
});
