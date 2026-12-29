import { describe, expect, it, vi } from 'vitest';
import worker, { handle, type Env } from '../src/index';
import { RateLimiter } from '../src/ratelimit';

const SITE = 'https://wrapped.example.org';
const env: Env = {
  ALLOWED_ORIGINS: `${SITE}, https://otro.example.org/`,
  GITHUB_CLIENT_ID: 'Iv1.public',
  GITHUB_CLIENT_SECRET: 'TOP-SECRET-VALUE',
  GITLAB_HOSTS: 'gitlab.example.com=gl-app, GitLab.com=gl-com',
  RATE_LIMIT_PER_MINUTE: '0',
  ACCOUNTS: JSON.stringify({
    'github:ana-dev': { file: 'f-ana', key: 'k-ana', admin: true },
    'github:bo': { file: 'f-bo', key: 'k-bo' },
    'github:boss': { admin: true },
    'github:nobody': { admin: false },
    'gitlab:gitlab.example.com:ana.gl': { file: 'f-ana', key: 'k-ana', admin: false },
  }),
};

const post = (path: string, body: unknown, headers: Record<string, string> = {}, origin: string | null = SITE) =>
  new Request(`https://auth.example.workers.dev${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}), ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });

describe('CORS y salud', () => {
  it('GET /health responde ok', async () => {
    const r = await handle(new Request('https://a.dev/health'), env);
    expect(r.status).toBe(200); expect(await r.json()).toEqual({ ok: true });
    expect(r.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });
  it('/health con un origen permitido devuelve las cabeceras CORS de ese origen', async () => {
    const r = await handle(new Request('https://a.dev/health', { headers: { Origin: 'https://otro.example.org' } }), env);
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe('https://otro.example.org');
    expect(r.headers.get('Vary')).toBe('Origin');
  });
  it('la petición previa (OPTIONS) se acepta solo desde orígenes permitidos', async () => {
    const ok = await handle(new Request('https://a.dev/key', { method: 'OPTIONS', headers: { Origin: SITE } }), env);
    expect(ok.status).toBe(204);
    expect(ok.headers.get('Access-Control-Allow-Origin')).toBe(SITE);
    expect(ok.headers.get('Access-Control-Allow-Headers')).toContain('Authorization');
    const bad = await handle(new Request('https://a.dev/key', { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } }), env);
    expect(bad.status).toBe(403);
    expect(bad.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });
  it('rechaza orígenes no permitidos y peticiones sin origen, sin llamar al proveedor', async () => {
    const f = vi.fn();
    for (const origin of ['https://evil.example', 'https://wrapped.example.org.evil.example', null]) {
      const r = await handle(post('/github/token', { code: 'c', redirect_uri: `${SITE}/` }, {}, origin), env, f);
      expect(r.status).toBe(403); expect(await r.json()).toEqual({ error: 'origin_not_allowed' });
      expect(r.headers.get('Access-Control-Allow-Origin')).toBeNull();
    }
    const k = await handle(post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }, 'https://evil.example'), env, f);
    expect(k.status).toBe(403);
    expect(f).not.toHaveBeenCalled();
  });
  it('rutas y métodos desconocidos', async () => {
    expect((await handle(new Request('https://a.dev/nada', { headers: { Origin: SITE } }), env)).status).toBe(404);
    expect((await handle(new Request('https://a.dev/key', { headers: { Origin: SITE } }), env)).status).toBe(405);
    expect((await handle(new Request('https://a.dev/github/token', { headers: { Origin: SITE } }), env)).status).toBe(405);
  });
  it('la exportación por defecto atiende peticiones', async () => {
    const r = await worker.fetch(new Request('https://a.dev/health'), env);
    expect(r.status).toBe(200);
  });
});

describe('POST /github/token', () => {
  it('intercambia el código y devuelve solo el token y el alcance', async () => {
    const f = vi.fn(async () => reply({ access_token: 'gho_abc', scope: 'read:user', token_type: 'bearer', refresh_token: 'nope' }));
    const r = await handle(post('/github/token', { code: 'c1', redirect_uri: `${SITE}/callback` }), env, f as unknown as typeof fetch);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ access_token: 'gho_abc', scope: 'read:user' });
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe(SITE);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://github.com/login/oauth/access_token');
    expect(JSON.parse(init.body as string)).toEqual({ client_id: 'Iv1.public', client_secret: 'TOP-SECRET-VALUE', code: 'c1', redirect_uri: `${SITE}/callback` });
  });
  it('rechaza una redirect_uri de otro origen', async () => {
    const f = vi.fn();
    const r = await handle(post('/github/token', { code: 'c', redirect_uri: 'https://evil.example/cb' }), env, f);
    expect(r.status).toBe(400); expect(await r.json()).toEqual({ error: 'redirect_uri_not_allowed' });
    const r2 = await handle(post('/github/token', { code: 'c', redirect_uri: 'no es una url' }), env, f);
    expect(r2.status).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });
  it('valida el cuerpo', async () => {
    const f = vi.fn();
    for (const b of ['{', '[]', {}, { code: 'c' }, { redirect_uri: SITE }, { code: 1, redirect_uri: SITE }]) {
      const r = await handle(post('/github/token', b), env, f);
      expect(r.status).toBe(400);
    }
    expect(f).not.toHaveBeenCalled();
  });
  it('traduce el error del proveedor sin filtrar el secreto ni otros campos', async () => {
    const f = vi.fn(async () => reply({ error: 'bad_verification_code', error_description: 'secret TOP-SECRET-VALUE', error_uri: 'x' }));
    const r = await handle(post('/github/token', { code: 'c', redirect_uri: SITE }), env, f as unknown as typeof fetch);
    expect(r.status).toBe(400);
    const text = await r.text();
    expect(JSON.parse(text)).toEqual({ error: 'bad_verification_code' });
    expect(text).not.toContain('TOP-SECRET-VALUE');
  });
  it('errores de red o de formato del proveedor son 502', async () => {
    const down = vi.fn(async () => { throw new Error('boom TOP-SECRET-VALUE'); });
    const r = await handle(post('/github/token', { code: 'c', redirect_uri: SITE }), env, down as unknown as typeof fetch);
    expect(r.status).toBe(502);
    expect(await r.text()).not.toContain('TOP-SECRET-VALUE');
    const html = vi.fn(async () => new Response('<html>', { status: 200 }));
    expect((await handle(post('/github/token', { code: 'c', redirect_uri: SITE }), env, html as unknown as typeof fetch)).status).toBe(502);
  });
  it('sin secreto configurado responde 501', async () => {
    const r = await handle(post('/github/token', { code: 'c', redirect_uri: SITE }), { ...env, GITHUB_CLIENT_SECRET: undefined });
    expect(r.status).toBe(501);
  });
});

/** GitHub simulado: `POST /applications/{id}/token` (comprobación del token) y `GET /user`. */
const githubApi = (login: string, o: { appClientId?: string; check?: number; user?: boolean } = {}) =>
  vi.fn(async (url: string) => {
    if (url.includes('/applications/')) {
      if (o.check && o.check !== 200) return reply({ message: 'x' }, o.check);
      return reply({ app: { client_id: o.appClientId ?? 'Iv1.public' }, ...(o.user === false ? {} : { user: { login, email: 'private@x.io' } }) });
    }
    return reply({ login });
  });

describe('POST /key', () => {
  const asUser = (login: string, key = 'login') => (key === 'login' ? githubApi(login) : vi.fn(async (url: string) => (url.endsWith('/oauth/token/info')
    ? reply({ application: { uid: url.startsWith('https://gitlab.com/') ? 'gl-com' : 'gl-app' } })
    : reply({ [key]: login, email: 'private@x.io' }))));

  it('GitHub: entrega archivo, clave y rol de la cuenta (login en minúsculas)', async () => {
    const f = asUser('Ana-Dev');
    const r = await handle(post('/key', { provider: 'github' }, { Authorization: 'Bearer gho_tok' }), env, f as unknown as typeof fetch);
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
  it('quien administra sin Wrapped recibe solo el rol, y una entrada sin rol ni archivo no existe', async () => {
    const ask = (login: string) => handle(post('/key', { provider: 'github' }, { Authorization: 'Bearer gho_tok' }), env, asUser(login) as unknown as typeof fetch);
    const boss = await ask('Boss');
    expect(boss.status).toBe(200); expect(await boss.json()).toEqual({ admin: true });
    expect((await ask('nobody')).status).toBe(404);
  });
  it('GitHub: un token válido de otra aplicación se rechaza con 401', async () => {
    const other = githubApi('ana-dev', { check: 404 });
    const r = await handle(post('/key', { provider: 'github' }, { Authorization: 'Bearer gho_otra_app' }), env, other as unknown as typeof fetch);
    expect(r.status).toBe(401); expect(await r.json()).toEqual({ error: 'invalid_token' });
    expect(other.mock.calls.every(([u]) => !String(u).endsWith('/user'))).toBe(true);
    const mismatch = githubApi('ana-dev', { appClientId: 'Iv1.otra' });
    const r2 = await handle(post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }), env, mismatch as unknown as typeof fetch);
    expect(r2.status).toBe(401); expect(await r2.json()).toEqual({ error: 'invalid_token' });
    const bad = await handle(post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }), env, githubApi('ana-dev', { check: 422 }) as unknown as typeof fetch);
    expect(bad.status).toBe(401);
  });
  it('GitHub: si la comprobación no informa del usuario se consulta /user', async () => {
    const f = githubApi('Bo', { user: false });
    const r = await handle(post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }), env, f as unknown as typeof fetch);
    expect(r.status).toBe(200); expect(await r.json()).toEqual({ file: 'f-bo', key: 'k-bo', admin: false });
    expect(f.mock.calls.map(([u]) => u)).toEqual(['https://api.github.com/applications/Iv1.public/token', 'https://api.github.com/user']);
  });
  it('GitHub: sin credenciales de la aplicación responde 501; si GitHub las rechaza, 502', async () => {
    const f = githubApi('bo');
    for (const e of [{ ...env, GITHUB_CLIENT_SECRET: undefined }, { ...env, GITHUB_CLIENT_ID: undefined }]) {
      const r = await handle(post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }), e, f as unknown as typeof fetch);
      expect(r.status).toBe(501); expect(await r.json()).toEqual({ error: 'github_not_configured' });
    }
    expect(f).not.toHaveBeenCalled();
    for (const check of [401, 403, 500]) {
      const r = await handle(post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }), env, githubApi('bo', { check }) as unknown as typeof fetch);
      expect(r.status).toBe(502);
      expect(JSON.stringify(await r.json())).not.toContain('TOP-SECRET-VALUE');
    }
  });
  it('admin es falso cuando la entrada no lo indica', async () => {
    const r = await handle(post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }), env, asUser('BO') as unknown as typeof fetch);
    expect(await r.json()).toEqual({ file: 'f-bo', key: 'k-bo', admin: false });
  });
  it('GitLab: consulta la instancia permitida y busca gitlab:<host>:<login>', async () => {
    const f = asUser('Ana.GL', 'username');
    const r = await handle(post('/key', { provider: 'gitlab', host: 'GitLab.Example.com' }, { Authorization: 'Bearer glpat' }), env, f as unknown as typeof fetch);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ file: 'f-ana', key: 'k-ana', admin: false });
    expect(f.mock.calls.map((c) => (c as unknown as [string])[0])).toEqual(['https://gitlab.example.com/oauth/token/info', 'https://gitlab.example.com/api/v4/user']);
  });
  it('GitLab: solo las instancias de la lista; nunca se llama a otra', async () => {
    const f = vi.fn();
    for (const host of ['evil.example', 'gitlab.example.com.evil.example', 'gitlab.example.com/x#', 'gitlab.example.com@evil.example', '']) {
      const r = await handle(post('/key', { provider: 'gitlab', host }, { Authorization: 'Bearer t' }), env, f);
      expect(r.status).toBe(400);
    }
    expect((await handle(post('/key', { provider: 'gitlab' }, { Authorization: 'Bearer t' }), env, f)).status).toBe(400);
    expect((await handle(post('/key', { provider: 'gitlab', host: 'gitlab.com' }, { Authorization: 'Bearer t' }), { ...env, GITLAB_HOSTS: undefined }, f)).status).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });
  it('404 si la cuenta no existe, sin revelar otras entradas', async () => {
    const r = await handle(post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }), env, asUser('desconocido') as unknown as typeof fetch);
    expect(r.status).toBe(404);
    const text = await r.text();
    expect(JSON.parse(text)).toEqual({ error: 'not_found' });
    expect(text).not.toMatch(/k-ana|k-bo|f-ana|ana-dev/);
  });
  it('las claves heredadas de Object no cuentan como cuentas', async () => {
    for (const login of ['__proto__', 'constructor', 'toString']) {
      const r = await handle(post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }), env, asUser(login) as unknown as typeof fetch);
      expect(r.status).toBe(404);
    }
  });
  it('el mismo login en otra plataforma o instancia no sirve', async () => {
    const r = await handle(post('/key', { provider: 'gitlab', host: 'gitlab.com' }, { Authorization: 'Bearer t' }), env, asUser('ana-dev', 'username') as unknown as typeof fetch);
    expect(r.status).toBe(404);
  });
  it('token ausente o mal formado: 401 sin llamar al proveedor', async () => {
    const f = vi.fn();
    expect((await handle(post('/key', { provider: 'github' }), env, f)).status).toBe(401);
    expect((await handle(post('/key', { provider: 'github' }, { Authorization: 'Basic abc' }), env, f)).status).toBe(401);
    expect(f).not.toHaveBeenCalled();
  });
  it('token rechazado por el proveedor: 401', async () => {
    const f = githubApi('x', { check: 404 });
    const r = await handle(post('/key', { provider: 'github' }, { Authorization: 'Bearer malo' }), env, f as unknown as typeof fetch);
    expect(r.status).toBe(401); expect(await r.json()).toEqual({ error: 'invalid_token' });
  });
  it('proveedor caído, respuesta rara o proveedor desconocido', async () => {
    const h = { Authorization: 'Bearer t' };
    const down = vi.fn(async () => { throw new Error('x'); });
    expect((await handle(post('/key', { provider: 'github' }, h), env, down as unknown as typeof fetch)).status).toBe(502);
    const s500 = vi.fn(async () => reply({}, 500));
    expect((await handle(post('/key', { provider: 'github' }, h), env, s500 as unknown as typeof fetch)).status).toBe(502);
    const noLogin = vi.fn(async () => reply({ id: 1 }));
    expect((await handle(post('/key', { provider: 'github' }, h), env, noLogin as unknown as typeof fetch)).status).toBe(502);
    expect((await handle(post('/key', { provider: 'svn' }, h), env, vi.fn() as unknown as typeof fetch)).status).toBe(400);
    expect((await handle(post('/key', {}, h), env, vi.fn() as unknown as typeof fetch)).status).toBe(400);
  });
  it('ACCOUNTS ausente o corrupto: 501 y nada se filtra', async () => {
    const h = { Authorization: 'Bearer t' };
    for (const accounts of [undefined, '{no json', '[]']) {
      const r = await handle(post('/key', { provider: 'github' }, h), { ...env, ACCOUNTS: accounts }, vi.fn() as unknown as typeof fetch);
      expect(r.status).toBe(501);
      expect(await r.json()).toEqual({ error: 'accounts_not_configured' });
    }
  });
  it('una entrada incompleta no se entrega', async () => {
    const r = await handle(post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }), { ...env, ACCOUNTS: JSON.stringify({ 'github:x': { file: 'f' } }) }, asUser('x') as unknown as typeof fetch);
    expect(r.status).toBe(404);
  });
});

describe('seguridad', () => {
  it('todas las respuestas llevan cabeceras de seguridad y no se almacenan en caché', async () => {
    for (const r of [
      await handle(new Request('https://a.dev/health'), env),
      await handle(post('/key', {}, {}, 'https://evil.example'), env),
      await handle(post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }), env, vi.fn(async () => reply({ login: 'bo' })) as unknown as typeof fetch),
    ]) {
      expect(r.headers.get('Cache-Control')).toBe('no-store');
      expect(r.headers.get('X-Content-Type-Options')).toBe('nosniff');
      expect(r.headers.get('Referrer-Policy')).toBe('no-referrer');
      expect(r.headers.get('Content-Security-Policy')).toContain("default-src 'none'");
      expect(r.headers.get('Strict-Transport-Security')).toContain('max-age=');
      expect(r.headers.get('X-Frame-Options')).toBe('DENY');
    }
  });
  it('limita el ritmo por dirección y devuelve 429 con Retry-After', async () => {
    const limiter = new RateLimiter(2);
    const f = githubApi('nadie');
    const call = (ip: string) => handle(post('/key', { provider: 'github' }, { Authorization: 'Bearer t' }), env, { ip, limiter, fetch: f as unknown as typeof fetch, now: 1_000 });
    expect((await call('1.1.1.1')).status).toBe(404);
    expect((await call('1.1.1.1')).status).toBe(404);
    const blocked = await call('1.1.1.1');
    expect(blocked.status).toBe(429);
    expect(await blocked.json()).toEqual({ error: 'rate_limited' });
    expect(Number(blocked.headers.get('Retry-After'))).toBeGreaterThan(0);
    expect(blocked.headers.get('Access-Control-Allow-Origin')).toBe(SITE);
    expect(f).toHaveBeenCalledTimes(2); // solo la comprobación del token: el login ya viene en la respuesta
    expect((await call('2.2.2.2')).status).toBe(404);
  });
  it('la ventana se renueva y el límite 0 lo desactiva', () => {
    const l = new RateLimiter(1, 1000);
    expect(l.check('a', 0)).toBe(0); expect(l.check('a', 10)).toBeGreaterThan(0); expect(l.check('a', 1001)).toBe(0);
    const off = new RateLimiter(0);
    for (let i = 0; i < 100; i++) expect(off.check('a')).toBe(0);
  });
  it('no cuenta las peticiones de origen no permitido ni /health', async () => {
    const limiter = new RateLimiter(1);
    for (let i = 0; i < 5; i++) {
      expect((await handle(new Request('https://a.dev/health'), env, { ip: 'x', limiter })).status).toBe(200);
      expect((await handle(post('/key', {}, {}, 'https://evil.example'), env, { ip: 'x', limiter })).status).toBe(403);
    }
  });
  it('reenvía code_verifier (PKCE) solo si tiene un formato válido', async () => {
    const f = vi.fn(async () => reply({ access_token: 'gho_p', scope: '' }));
    const verifier = 'a'.repeat(43);
    const ok = await handle(post('/github/token', { code: 'c', redirect_uri: SITE, code_verifier: verifier }), env, f as unknown as typeof fetch);
    expect(ok.status).toBe(200);
    expect(JSON.parse(((f.mock.calls[0] as unknown as [string, RequestInit])[1].body) as string).code_verifier).toBe(verifier);
    const bad = await handle(post('/github/token', { code: 'c', redirect_uri: SITE, code_verifier: 'corto' }), env, f as unknown as typeof fetch);
    expect(bad.status).toBe(400);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('los errores internos y las respuestas nunca contienen el token recibido', async () => {
    const token = 'gho_SUPERSECRETTOKEN1234567890';
    const down = vi.fn(async () => { throw new Error(`fallo con ${token}`); });
    for (const f of [down, vi.fn(async () => reply({ message: 'Bad credentials' }, 401)), vi.fn(async () => reply({}, 500))]) {
      const r = await handle(post('/key', { provider: 'github' }, { Authorization: `Bearer ${token}` }), env, f as unknown as typeof fetch);
      expect(await r.text()).not.toContain(token);
    }
  });
});
