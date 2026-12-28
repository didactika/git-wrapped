/**
 * Worker de inicio de sesión de git-wrapped.
 *
 * Solo usa APIs web (fetch, Request, Response, URL), de modo que también funciona en Deno y en Node 22.
 * No guarda nada y no registra tokens. Dos tareas:
 *   POST /github/token  intercambia el código de OAuth de GitHub (necesita el secreto de la aplicación).
 *   POST /key           entrega la clave personal de una instancia cifrada a quien demuestre quién es.
 */

export interface Env {
  /** Orígenes del sitio permitidos, separados por comas (por ejemplo `https://wrapped.example.org`). */
  ALLOWED_ORIGINS: string;
  /** Identificador público de la OAuth App de GitHub. */
  GITHUB_CLIENT_ID?: string;
  /** Secreto de la OAuth App de GitHub (secret). */
  GITHUB_CLIENT_SECRET?: string;
  /** Instancias de GitLab permitidas, separadas por comas (por ejemplo `gitlab.example.com`). */
  GITLAB_HOSTS?: string;
  /** JSON `{ "github:<login>": {file,key,admin}, "gitlab:<host>:<login>": {...} }` (secret). */
  ACCOUNTS?: string;
}

type Fetch = typeof fetch;

interface AccountEntry { file: string; key: string; admin?: boolean }

const MAX_BODY = 8 * 1024;
const UA = 'git-wrapped-auth';

const list = (s: string | undefined): string[] => (s ?? '').split(',').map((x) => x.trim()).filter(Boolean);
const normOrigin = (o: string): string => o.trim().replace(/\/+$/, '');
const normHost = (h: string): string => h.trim().toLowerCase();
const isHostname = (h: string): boolean => /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/.test(h);

function allowedOrigins(env: Env): string[] {
  return list(env.ALLOWED_ORIGINS).map(normOrigin);
}

function corsHeaders(origin: string | null, env: Env): Record<string, string> {
  const h: Record<string, string> = { Vary: 'Origin' };
  if (origin && allowedOrigins(env).includes(normOrigin(origin))) {
    h['Access-Control-Allow-Origin'] = normOrigin(origin);
    h['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    h['Access-Control-Allow-Headers'] = 'Authorization, Content-Type';
    h['Access-Control-Max-Age'] = '600';
  }
  return h;
}

function json(data: unknown, status: number, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors },
  });
}

async function readBody(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const text = await req.text();
    if (text.length > MAX_BODY) return null;
    const v: unknown = JSON.parse(text);
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const str = (v: unknown): string | undefined => (typeof v === 'string' && v.length > 0 ? v : undefined);

async function githubToken(req: Request, env: Env, f: Fetch, cors: Record<string, string>): Promise<Response> {
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return json({ error: 'github_not_configured' }, 501, cors);
  const body = await readBody(req);
  const code = str(body?.code);
  const redirect = str(body?.redirect_uri);
  if (!code || !redirect) return json({ error: 'invalid_request' }, 400, cors);
  let redirectOrigin: string;
  try { redirectOrigin = new URL(redirect).origin; } catch { return json({ error: 'invalid_redirect_uri' }, 400, cors); }
  if (!allowedOrigins(env).includes(redirectOrigin)) return json({ error: 'redirect_uri_not_allowed' }, 400, cors);
  let res: Response;
  try {
    res = await f('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': UA },
      body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: redirect }),
    });
  } catch {
    return json({ error: 'provider_unreachable' }, 502, cors);
  }
  let data: { access_token?: unknown; scope?: unknown; error?: unknown } = {};
  try { data = (await res.json()) as typeof data; } catch { return json({ error: 'provider_error' }, 502, cors); }
  const token = str(data.access_token);
  if (!res.ok || !token) {
    const err = typeof data.error === 'string' && /^[a-z_]{1,64}$/.test(data.error) ? data.error : 'exchange_failed';
    return json({ error: err }, res.status >= 500 ? 502 : 400, cors);
  }
  return json({ access_token: token, scope: typeof data.scope === 'string' ? data.scope : '' }, 200, cors);
}

/** Pregunta al proveedor quién es el dueño del token. Devuelve el usuario en minúsculas o un estado de error. */
async function providerLogin(
  provider: string, host: string | undefined, token: string, env: Env, f: Fetch,
): Promise<{ key: string } | { status: number; error: string }> {
  let url: string;
  let accountKey: (login: string) => string;
  if (provider === 'github') {
    url = 'https://api.github.com/user';
    accountKey = (l) => `github:${l}`;
  } else if (provider === 'gitlab') {
    const h = host ? normHost(host) : '';
    if (!h || !isHostname(h)) return { status: 400, error: 'invalid_host' };
    if (!list(env.GITLAB_HOSTS).map(normHost).includes(h)) return { status: 400, error: 'host_not_allowed' };
    url = `https://${h}/api/v4/user`;
    accountKey = (l) => `gitlab:${h}:${l}`;
  } else {
    return { status: 400, error: 'invalid_provider' };
  }
  let res: Response;
  try {
    res = await f(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': UA } });
  } catch {
    return { status: 502, error: 'provider_unreachable' };
  }
  if (res.status === 401 || res.status === 403) return { status: 401, error: 'invalid_token' };
  if (!res.ok) return { status: 502, error: 'provider_error' };
  let user: { login?: unknown; username?: unknown } = {};
  try { user = (await res.json()) as typeof user; } catch { return { status: 502, error: 'provider_error' }; }
  const login = str(provider === 'github' ? user.login : user.username);
  if (!login) return { status: 502, error: 'provider_error' };
  return { key: accountKey(login.toLowerCase()) };
}

async function key(req: Request, env: Env, f: Fetch, cors: Record<string, string>): Promise<Response> {
  const m = /^Bearer\s+(\S+)$/i.exec(req.headers.get('Authorization') ?? '');
  if (!m) return json({ error: 'missing_token' }, 401, cors);
  const body = await readBody(req);
  const provider = str(body?.provider);
  if (!provider) return json({ error: 'invalid_request' }, 400, cors);
  let accounts: Record<string, AccountEntry>;
  try {
    const parsed: unknown = JSON.parse(env.ACCOUNTS ?? '');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('shape');
    accounts = parsed as Record<string, AccountEntry>;
  } catch {
    return json({ error: 'accounts_not_configured' }, 501, cors);
  }
  const who = await providerLogin(provider, str(body?.host), m[1] as string, env, f);
  if ('error' in who) return json({ error: who.error }, who.status, cors);
  const entry = Object.hasOwn(accounts, who.key) ? accounts[who.key] : undefined;
  if (!entry || typeof entry.file !== 'string' || typeof entry.key !== 'string') return json({ error: 'not_found' }, 404, cors);
  return json({ file: entry.file, key: entry.key, admin: entry.admin === true }, 200, cors);
}

export async function handle(req: Request, env: Env, f: Fetch = fetch): Promise<Response> {
  const url = new URL(req.url);
  const origin = req.headers.get('Origin');
  const cors = corsHeaders(origin, env);
  const originOk = 'Access-Control-Allow-Origin' in cors;
  const path = url.pathname.replace(/\/+$/, '') || '/';

  if (req.method === 'OPTIONS') {
    return originOk ? new Response(null, { status: 204, headers: cors }) : json({ error: 'origin_not_allowed' }, 403, cors);
  }
  if (path === '/health' && req.method === 'GET') return json({ ok: true }, 200, cors);

  // Todo lo demás exige un origen permitido: los navegadores siempre envían Origin en las peticiones POST entre sitios.
  if (!originOk) return json({ error: 'origin_not_allowed' }, 403, cors);

  if (path === '/github/token') return req.method === 'POST' ? githubToken(req, env, f, cors) : json({ error: 'method_not_allowed' }, 405, cors);
  if (path === '/key') return req.method === 'POST' ? key(req, env, f, cors) : json({ error: 'method_not_allowed' }, 405, cors);
  return json({ error: 'not_found' }, 404, cors);
}

export default {
  fetch: (req: Request, env: Env): Promise<Response> => handle(req, env),
};
