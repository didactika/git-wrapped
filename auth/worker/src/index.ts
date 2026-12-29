/**
 * Servicio de autenticación de git-wrapped.
 *
 * Solo usa APIs web (fetch, Request, Response, URL): la misma lógica corre como Cloudflare Worker (`index.ts`)
 * y como servidor Node en un contenedor (`server.ts`). No guarda nada y no registra tokens. Dos tareas:
 *   POST /github/token  intercambia el código de OAuth de la GitHub App (necesita su secreto de cliente).
 *   POST /oauth/token   canjea el código de Gitea, Forgejo, Codeberg (PKCE) o Bitbucket Cloud (con secreto).
 *   POST /github/revoke revoca un token de la GitHub App al cerrar la sesión.
 *   POST /key           entrega la clave personal de una instancia cifrada a quien demuestre quién es.
 */
import { RateLimiter } from './ratelimit';

export interface Env {
  /** Orígenes del sitio permitidos, separados por comas (por ejemplo `https://wrapped.example.org`). */
  ALLOWED_ORIGINS: string;
  /** Client ID de la GitHub App (o de la OAuth App) usada para iniciar sesión. */
  GITHUB_CLIENT_ID?: string;
  /** Secreto de cliente de esa aplicación (secreto). */
  GITHUB_CLIENT_SECRET?: string;
  /**
   * Instancias de GitLab permitidas, separadas por comas, como `host=client_id` (por ejemplo `gitlab.example.com=abc123`). Sin el client id
   * de la aplicación, /key no entrega claves de esa instancia.
   */
  GITLAB_HOSTS?: string;
  /** Servidores permitidos de Gitea, Forgejo y Codeberg, separados por comas: `host` o `host=client_id`. */
  GITEA_HOSTS?: string;
  /** Client ID del consumidor OAuth de Bitbucket Cloud y su secreto (secreto). */
  BITBUCKET_CLIENT_ID?: string;
  BITBUCKET_CLIENT_SECRET?: string;
  /** Client ID de la aplicación de Microsoft Entra para Azure DevOps y los inquilinos permitidos (`tid`, GUID), separados por comas. Sin inquilinos no se entregan claves. */
  AZURE_CLIENT_ID?: string;
  AZURE_TENANTS?: string;
  /** JSON `{ "github:<login>": {file,key,admin,id}, "gitlab:<host>:<login>": {...} }` (secreto). */
  ACCOUNTS?: string;
  /** Peticiones POST por minuto y dirección IP. 0 desactiva el límite. Por defecto 30. */
  RATE_LIMIT_PER_MINUTE?: string;
}

type Fetch = typeof fetch;

/** Sin `file` ni `key`: quien administra y no tiene Wrapped; solo recibe el rol. `id`: el identificador numérico que debe dar el proveedor. */
interface AccountEntry { file?: string; key?: string; admin?: boolean; id?: string }

/** Identificador numérico tal como lo da el proveedor. */
const numericId = (v: unknown): string | undefined => (typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? String(v) : undefined);

export interface HandleOptions {
  /** Dirección del cliente, para el límite de ritmo. */
  ip?: string;
  fetch?: Fetch;
  limiter?: RateLimiter;
  now?: number;
}

const MAX_BODY = 8 * 1024;
const UA = 'git-wrapped-auth';
const TIMEOUT_MS = 8000;

const SECURITY_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
  'Permissions-Policy': 'interest-cohort=()',
};

const list = (s: string | undefined): string[] => (s ?? '').split(',').map((x) => x.trim()).filter(Boolean);
const trimSlashes = (s: string): string => {
  let end = s.length;
  while (end > 0 && s[end - 1] === '/') end--;
  return s.slice(0, end);
};
const normOrigin = (o: string): string => trimSlashes(o.trim());
const normHost = (h: string): string => h.trim().toLowerCase();
const isHostname = (h: string): boolean => /^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?(:\d{1,5})?$/.test(h);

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

function json(data: unknown, status: number, cors: Record<string, string>, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...SECURITY_HEADERS, ...cors, ...extra },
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
const signal = (): AbortSignal => AbortSignal.timeout(TIMEOUT_MS);

async function githubToken(req: Request, env: Env, f: Fetch, cors: Record<string, string>): Promise<Response> {
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return json({ error: 'github_not_configured' }, 501, cors);
  const body = await readBody(req);
  const code = str(body?.code);
  const redirect = str(body?.redirect_uri);
  const verifier = str(body?.code_verifier);
  if (!code || !redirect || code.length > 256 || (verifier && !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier))) return json({ error: 'invalid_request' }, 400, cors);
  let redirectOrigin: string;
  try { redirectOrigin = new URL(redirect).origin; } catch { return json({ error: 'invalid_redirect_uri' }, 400, cors); }
  if (!allowedOrigins(env).includes(redirectOrigin)) return json({ error: 'redirect_uri_not_allowed' }, 400, cors);
  let res: Response;
  try {
    res = await f('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': UA },
      body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: redirect, ...(verifier ? { code_verifier: verifier } : {}) }),
      signal: signal(),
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

/**
 * Comprueba que el token de GitHub se emitió a la aplicación configurada (la GitHub App del inicio de sesión) y no a otra
 * aplicación OAuth de la misma persona. Usa `POST /applications/{client_id}/token`, autenticado con el client id y su secreto:
 * GitHub responde 404 si el token no es válido o pertenece a otra aplicación. La respuesta debe nombrar además la aplicación configurada:
 * sin ella no se acepta. Devuelve el login y el identificador del dueño si los informa.
 */
async function verifyGithubToken(token: string, env: Env, f: Fetch): Promise<{ login?: string; id?: string } | { status: number; error: string }> {
  const id = env.GITHUB_CLIENT_ID; const secret = env.GITHUB_CLIENT_SECRET;
  if (!id || !secret) return { status: 501, error: 'github_not_configured' };
  let res: Response;
  try {
    res = await f(`https://api.github.com/applications/${encodeURIComponent(id)}/token`, {
      method: 'POST',
      headers: { Authorization: `Basic ${btoa(`${id}:${secret}`)}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', 'User-Agent': UA },
      body: JSON.stringify({ access_token: token }),
      signal: signal(),
    });
  } catch {
    return { status: 502, error: 'provider_unreachable' };
  }
  // 404: token inexistente, caducado o de otra aplicación. 422: formato que GitHub no reconoce como token.
  if (res.status === 404 || res.status === 422) return { status: 401, error: 'invalid_token' };
  // 401 o 403: GitHub rechaza las credenciales de la propia aplicación (o el límite de uso): es un fallo del despliegue, no de la persona.
  if (!res.ok) return { status: 502, error: 'provider_error' };
  let data: { app?: { client_id?: unknown }; user?: { login?: unknown; id?: unknown } } = {};
  try { data = (await res.json()) as typeof data; } catch { return { status: 502, error: 'provider_error' }; }
  const appId = data?.app?.client_id;
  if (typeof appId !== 'string' || appId.toLowerCase() !== id.toLowerCase()) return { status: 401, error: 'invalid_token' };
  return { login: str(data.user?.login), id: numericId(data.user?.id) };
}

/**
 * Revoca un token de la GitHub App. GitHub solo deja revocar, con las credenciales de la aplicación, los tokens emitidos a ella.
 */
async function githubRevoke(req: Request, env: Env, f: Fetch, cors: Record<string, string>): Promise<Response> {
  const id = env.GITHUB_CLIENT_ID; const secret = env.GITHUB_CLIENT_SECRET;
  if (!id || !secret) return json({ error: 'github_not_configured' }, 501, cors);
  const token = str((await readBody(req))?.token);
  if (!token || token.length > 2048 || /\s/.test(token)) return json({ error: 'invalid_request' }, 400, cors);
  let res: Response;
  try {
    res = await f(`https://api.github.com/applications/${encodeURIComponent(id)}/token`, {
      method: 'DELETE',
      headers: { Authorization: `Basic ${btoa(`${id}:${secret}`)}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', 'User-Agent': UA },
      body: JSON.stringify({ access_token: token }),
      signal: signal(),
    });
  } catch {
    return json({ error: 'provider_unreachable' }, 502, cors);
  }
  if (res.status === 404 || res.status === 422) return json({ error: 'invalid_token' }, 401, cors);
  if (res.status !== 204) return json({ error: 'provider_error' }, 502, cors);
  return json({ revoked: true }, 200, cors);
}

/** Anfitriones permitidos, como `host` o `host=client_id`. */
function hostClients(value: string | undefined): Map<string, string | undefined> {
  const m = new Map<string, string | undefined>();
  for (const e of list(value)) {
    const [h, id] = e.split('=');
    if (h && isHostname(normHost(h))) m.set(normHost(h), id?.trim() || undefined);
  }
  return m;
}
/** Gitea, Forgejo y Codeberg: con el identificador, solo se canjean códigos de esa aplicación. */
const giteaHosts = (env: Env): Map<string, string | undefined> => hostClients(env.GITEA_HOSTS);

const GITEA_FAMILY = new Set(['gitea', 'forgejo', 'codeberg']);
const AZURE_DEVOPS_RESOURCE = '499b84ac-1321-427f-aa17-267ca6975798';

/*
 * Gitea y Bitbucket no dicen a qué aplicación se emitió un token. Como el canje lo hace este servicio con la aplicación configurada,
 * firma ahí el token (HMAC) y /key exige esa firma: un token de otra aplicación, o personal, no obtiene ninguna clave. No guarda nada;
 * la clave de firma se deriva del secreto ACCOUNTS para este único uso.
 */
const b64url = (b: ArrayBuffer): string => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const hmacKey = async (secret: string): Promise<CryptoKey> => crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
/** Clave propia de las firmas, derivada de ACCOUNTS: el secreto no se usa directamente como clave. */
async function proofKey(env: Env): Promise<CryptoKey> {
  const derived = await crypto.subtle.sign('HMAC', await hmacKey(env.ACCOUNTS ?? ''), new TextEncoder().encode('git-wrapped/key-proof/v2'));
  return crypto.subtle.importKey('raw', derived, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}
async function mac(env: Env, app: string, token: string, exp: number): Promise<string> {
  const digest = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
  return b64url(await crypto.subtle.sign('HMAC', await proofKey(env), new TextEncoder().encode(`key-proof|${app}|${digest}|${exp}`)));
}
/** La aplicación que se exige para una plataforma, o `undefined` si no está fijada en la configuración del servicio. */
function pinnedApp(env: Env, provider: string, host: string): string | undefined {
  if (provider === 'bitbucket') return env.BITBUCKET_CLIENT_ID ? `bitbucket|${env.BITBUCKET_CLIENT_ID}` : undefined;
  const id = giteaHosts(env).get(host);
  return id ? `gitea|${host}|${id}` : undefined;
}
async function signProof(env: Env, app: string, token: string, seconds: number): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + seconds;
  return `${exp}.${await mac(env, app, token, exp)}`;
}
async function proofHolds(env: Env, app: string, token: string, proof: string): Promise<boolean> {
  const [e = '', sig = ''] = proof.split('.');
  const exp = Number(e);
  if (!Number.isInteger(exp) || exp * 1000 < Date.now()) return false;
  const want = await mac(env, app, token, exp);
  let diff = sig.length ^ want.length;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ (sig.charCodeAt(i) || 0);
  return diff === 0;
}

/** Contenido de un JWT (sin comprobar la firma): solo sirve para leer a qué aplicación se emitió después de que la propia API haya aceptado el token. */
function jwtPayload(token: string): Record<string, unknown> | null {
  const part = token.split('.')[1];
  if (!part) return null;
  try {
    const b = part.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b + '='.repeat((4 - (b.length % 4)) % 4));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))) as Record<string, unknown>;
  } catch { return null; }
}

/**
 * Canjea el código de Gitea (PKCE, sin secreto) o de Bitbucket Cloud (con el secreto del consumidor) por un token.
 * El navegador solo usa este servicio cuando la plataforma no permite CORS o exige secreto.
 */
async function oauthToken(req: Request, env: Env, f: Fetch, cors: Record<string, string>): Promise<Response> {
  const body = await readBody(req);
  const provider = str(body?.provider);
  const code = str(body?.code);
  const redirect = str(body?.redirect_uri);
  const verifier = str(body?.code_verifier);
  if (!provider || !code || !redirect || code.length > 2048 || (verifier && !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier))) return json({ error: 'invalid_request' }, 400, cors);
  let redirectOrigin: string;
  try { redirectOrigin = new URL(redirect).origin; } catch { return json({ error: 'invalid_redirect_uri' }, 400, cors); }
  if (!allowedOrigins(env).includes(redirectOrigin)) return json({ error: 'redirect_uri_not_allowed' }, 400, cors);
  let res: Response;
  try {
    if (provider === 'bitbucket') {
      if (!env.BITBUCKET_CLIENT_ID || !env.BITBUCKET_CLIENT_SECRET) return json({ error: 'bitbucket_not_configured' }, 501, cors);
      res = await f('https://bitbucket.org/site/oauth2/access_token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json', 'User-Agent': UA, Authorization: `Basic ${btoa(`${env.BITBUCKET_CLIENT_ID}:${env.BITBUCKET_CLIENT_SECRET}`)}` },
        body: new URLSearchParams({ grant_type: 'authorization_code', code }),
        signal: signal(),
      });
    } else if (provider === 'gitea') {
      const host = normHost(str(body?.host) ?? '');
      const clientId = str(body?.client_id);
      const hosts = giteaHosts(env);
      if (!host || !isHostname(host)) return json({ error: 'invalid_host' }, 400, cors);
      if (!hosts.has(host)) return json({ error: 'host_not_allowed' }, 400, cors);
      const only = hosts.get(host);
      if (!clientId || clientId.length > 200 || (only && only !== clientId)) return json({ error: 'client_not_allowed' }, 400, cors);
      if (!verifier) return json({ error: 'invalid_request' }, 400, cors);
      res = await f(`https://${host}/login/oauth/access_token`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': UA },
        body: JSON.stringify({ client_id: clientId, grant_type: 'authorization_code', code, redirect_uri: redirect, code_verifier: verifier }),
        signal: signal(),
      });
    } else {
      return json({ error: 'invalid_provider' }, 400, cors);
    }
  } catch {
    return json({ error: 'provider_unreachable' }, 502, cors);
  }
  let data: { access_token?: unknown; expires_in?: unknown; error?: unknown } = {};
  try { data = (await res.json()) as typeof data; } catch { return json({ error: 'provider_error' }, 502, cors); }
  const token = str(data.access_token);
  if (!res.ok || !token) {
    const err = typeof data.error === 'string' && /^[a-z_]{1,64}$/.test(data.error) ? data.error : 'exchange_failed';
    return json({ error: err }, res.status >= 500 ? 502 : 400, cors);
  }
  let user: { login: string; name?: string; id?: number } | undefined;
  if (provider === 'gitea') {
    // Quien canjea el código también lee el perfil: así el servidor de Gitea no necesita permitir CORS para este sitio.
    try {
      const me = await f(`https://${normHost(str(body?.host) ?? '')}/api/v1/user`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': UA }, signal: signal(), redirect: 'manual' });
      const u = me.ok ? ((await me.json()) as { login?: unknown; full_name?: unknown; id?: unknown }) : {};
      const login = str(u.login);
      if (login) user = { login, ...(str(u.full_name) ? { name: str(u.full_name) as string } : {}), ...(numericId(u.id) ? { id: u.id as number } : {}) };
    } catch { /* el navegador lo intentará por su cuenta */ }
  }
  const app = env.ACCOUNTS ? pinnedApp(env, provider, normHost(str(body?.host) ?? '')) : undefined;
  const life = Math.min(8 * 3600, typeof data.expires_in === 'number' ? data.expires_in : 8 * 3600);
  const proof = app ? await signProof(env, app, token, life) : undefined;
  return json({ access_token: token, ...(typeof data.expires_in === 'number' ? { expires_in: data.expires_in } : {}), ...(user ? { user } : {}), ...(proof ? { key_proof: proof } : {}) }, 200, cors);
}

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Comprueba que un token de Azure DevOps (Microsoft Entra) se emitió a la aplicación configurada, para Azure DevOps, en un inquilino
 * permitido y que no ha caducado. La firma la comprueba la propia API de Azure DevOps al aceptar el token en la consulta del perfil.
 * La persona se identifica solo por `tid` + `oid`, que no puede cambiar; nunca por el correo, `preferred_username` ni `upn`.
 */
async function azureLogin(token: string, env: Env, f: Fetch): Promise<{ key: string } | { status: number; error: string }> {
  const id = env.AZURE_CLIENT_ID;
  if (!id) return { status: 501, error: 'azure_not_configured' };
  const tenants = list(env.AZURE_TENANTS).map((t) => t.toLowerCase()).filter((t) => GUID.test(t));
  if (!tenants.length) return { status: 501, error: 'azure_tenants_not_configured' };
  const c = jwtPayload(token);
  if (!c) return { status: 401, error: 'invalid_token' };
  const app = String(c.appid ?? c.azp ?? '').toLowerCase();
  if (app !== id.toLowerCase() || String(c.aud ?? '').toLowerCase() !== AZURE_DEVOPS_RESOURCE) return { status: 401, error: 'invalid_token' };
  if (typeof c.exp !== 'number' || c.exp * 1000 < Date.now()) return { status: 401, error: 'invalid_token' };
  const tid = String(c.tid ?? '').toLowerCase();
  const oid = String(c.oid ?? '').toLowerCase();
  if (!tenants.includes(tid)) return { status: 401, error: 'tenant_not_allowed' };
  if (!GUID.test(oid)) return { status: 401, error: 'invalid_token' };
  let res: Response;
  try {
    res = await f('https://app.vssps.visualstudio.com/_apis/profile/profiles/me?api-version=7.1', { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': UA }, signal: signal(), redirect: 'manual' });
  } catch {
    return { status: 502, error: 'provider_unreachable' };
  }
  // Azure DevOps responde 203 con su página de inicio de sesión a un token que no acepta: solo vale un 200 con un perfil.
  if (res.status === 203 || (res.status >= 300 && res.status < 500)) return { status: 401, error: 'invalid_token' };
  if (res.status !== 200) return { status: 502, error: 'provider_error' };
  try { await res.json(); } catch { return { status: 401, error: 'invalid_token' }; }
  return { key: `azure-devops:${tid}:${oid}` };
}

/** Comprueba que el token de GitLab se emitió a la aplicación configurada. Un token personal no pertenece a ninguna y se rechaza. */
async function verifyGitlabToken(token: string, host: string, clientId: string, f: Fetch): Promise<{ status: number; error: string } | null> {
  let res: Response;
  try {
    res = await f(`https://${host}/oauth/token/info`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': UA }, signal: signal(), redirect: 'manual' });
  } catch {
    return { status: 502, error: 'provider_unreachable' };
  }
  if (res.status >= 500) return { status: 502, error: 'provider_error' };
  if (res.status !== 200) return { status: 401, error: 'invalid_token' };
  let info: { application?: { uid?: unknown } | null } = {};
  try { info = (await res.json()) as typeof info; } catch { return { status: 502, error: 'provider_error' }; }
  return info?.application?.uid === clientId ? null : { status: 401, error: 'invalid_token' };
}

/** Pregunta al proveedor quién es el dueño del token. Devuelve la clave de búsqueda de la cuenta o un estado de error. */
async function providerLogin(
  provider: string, host: string | undefined, token: string, env: Env, f: Fetch,
): Promise<{ key: string; id?: string } | { status: number; error: string }> {
  let url: string;
  let accountKey: (login: string) => string;
  let field: 'login' | 'username' | 'account_id' = 'username';
  if (provider === 'github') {
    // Antes de fiarse del token se comprueba que lo emitió esta aplicación: un token válido de otra aplicación no sirve.
    const checked = await verifyGithubToken(token, env, f);
    if ('error' in checked) return checked;
    if (checked.login && checked.id) return { key: `github:${checked.login.toLowerCase()}`, id: checked.id };
    url = 'https://api.github.com/user';
    accountKey = (l) => `github:${l}`;
    field = 'login';
  } else if (provider === 'gitlab') {
    const h = host ? normHost(host) : '';
    if (!h || !isHostname(h)) return { status: 400, error: 'invalid_host' };
    const hosts = hostClients(env.GITLAB_HOSTS);
    if (!hosts.has(h)) return { status: 400, error: 'host_not_allowed' };
    const clientId = hosts.get(h);
    if (!clientId) return { status: 501, error: 'gitlab_client_not_configured' };
    const refused = await verifyGitlabToken(token, h, clientId, f);
    if (refused) return refused;
    url = `https://${h}/api/v4/user`;
    accountKey = (l) => `gitlab:${h}:${l}`;
  } else if (GITEA_FAMILY.has(provider)) {
    // Gitea, Forgejo y Codeberg comparten clave («gitea:host:login»). Codeberg sin servidor es codeberg.org.
    const h = host ? normHost(host) : provider === 'codeberg' ? 'codeberg.org' : '';
    if (!h || !isHostname(h)) return { status: 400, error: 'invalid_host' };
    if (!giteaHosts(env).has(h)) return { status: 400, error: 'host_not_allowed' };
    url = `https://${h}/api/v1/user`;
    accountKey = (l) => `gitea:${h}:${l}`;
    field = 'login';
  } else if (provider === 'bitbucket') {
    if (!env.BITBUCKET_CLIENT_ID) return { status: 501, error: 'bitbucket_not_configured' };
    url = 'https://api.bitbucket.org/2.0/user';
    accountKey = (l) => `bitbucket:bitbucket.org:${l}`;
    // El apodo (`nickname`) lo elige cada persona y no es único: la identidad es `account_id`, sin alternativa.
    field = 'account_id';
  } else if (provider === 'azure-devops') {
    return azureLogin(token, env, f);
  } else {
    return { status: 400, error: 'invalid_provider' };
  }
  let res: Response;
  try {
    res = await f(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': UA }, signal: signal(), redirect: 'manual' });
  } catch {
    return { status: 502, error: 'provider_unreachable' };
  }
  if (res.status === 401 || res.status === 403) return { status: 401, error: 'invalid_token' };
  if (!res.ok) return { status: 502, error: 'provider_error' };
  let user: { login?: unknown; username?: unknown; account_id?: unknown; id?: unknown } = {};
  try { user = (await res.json()) as typeof user; } catch { return { status: 502, error: 'provider_error' }; }
  const login = str(user[field]);
  if (!login) return { status: 502, error: 'provider_error' };
  return { key: accountKey(login.toLowerCase()), id: numericId(user.id) };
}

/** GitHub, GitLab y la familia de Gitea: el nombre de usuario se puede reutilizar, así que además se exige el identificador numérico. */
const usesNumericId = (provider: string): boolean => provider === 'github' || provider === 'gitlab' || GITEA_FAMILY.has(provider);
async function key(req: Request, env: Env, f: Fetch, cors: Record<string, string>): Promise<Response> {
  const m = /^Bearer\s+(\S{1,2048})$/i.exec(req.headers.get('Authorization') ?? '');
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
  if (provider === 'bitbucket' || GITEA_FAMILY.has(provider)) {
    const host = str(body?.host) ? normHost(str(body?.host) as string) : provider === 'codeberg' ? 'codeberg.org' : '';
    const app = pinnedApp(env, provider === 'bitbucket' ? 'bitbucket' : 'gitea', host);
    if (!app || !(await proofHolds(env, app, m[1] as string, str(body?.proof) ?? ''))) return json({ error: 'invalid_token' }, 401, cors);
  }
  const who = await providerLogin(provider, str(body?.host), m[1] as string, env, f);
  if ('error' in who) return json({ error: who.error }, who.status, cors);
  const found = Object.hasOwn(accounts, who.key) ? accounts[who.key] : undefined;
  // Sin identificador, o con otro, la cuenta que hay ahora con ese nombre no es la del sitio.
  const entry = found && (!usesNumericId(provider) || (typeof found.id === 'string' && found.id === who.id)) ? found : undefined;
  if (entry && entry.admin === true && entry.file === undefined && entry.key === undefined) return json({ admin: true }, 200, cors);
  if (!entry || typeof entry.file !== 'string' || typeof entry.key !== 'string') return json({ error: 'not_found' }, 404, cors);
  return json({ file: entry.file, key: entry.key, admin: entry.admin === true }, 200, cors);
}

const limiters = new Map<number, RateLimiter>();
/** Un limitador por cada valor de RATE_LIMIT_PER_MINUTE, compartido entre peticiones del mismo proceso. */
function defaultLimiter(env: Env): RateLimiter {
  const n = env.RATE_LIMIT_PER_MINUTE === undefined || env.RATE_LIMIT_PER_MINUTE === '' ? 30 : Math.max(0, Math.floor(Number(env.RATE_LIMIT_PER_MINUTE)) || 0);
  let l = limiters.get(n);
  if (!l) { l = new RateLimiter(n); limiters.set(n, l); }
  return l;
}

export async function handle(req: Request, env: Env, opts: HandleOptions | Fetch = {}): Promise<Response> {
  const o: HandleOptions = typeof opts === 'function' ? { fetch: opts } : opts;
  const f = o.fetch ?? fetch;
  const url = new URL(req.url);
  const origin = req.headers.get('Origin');
  const cors = corsHeaders(origin, env);
  const originOk = 'Access-Control-Allow-Origin' in cors;
  const path = trimSlashes(url.pathname) || '/';

  if (req.method === 'OPTIONS') {
    return originOk ? new Response(null, { status: 204, headers: { ...SECURITY_HEADERS, ...cors } }) : json({ error: 'origin_not_allowed' }, 403, cors);
  }
  if (path === '/health' && req.method === 'GET') return json({ ok: true }, 200, cors);

  // Todo lo demás exige un origen permitido: los navegadores siempre envían Origin en las peticiones POST entre sitios.
  if (!originOk) return json({ error: 'origin_not_allowed' }, 403, cors);

  if (path !== '/github/token' && path !== '/github/revoke' && path !== '/key' && path !== '/oauth/token') return json({ error: 'not_found' }, 404, cors);
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, cors, { Allow: 'POST, OPTIONS' });
  const wait = (o.limiter ?? defaultLimiter(env)).check(o.ip ?? 'unknown', o.now);
  if (wait) return json({ error: 'rate_limited' }, 429, cors, { 'Retry-After': String(wait) });
  const route = path === '/key' ? key : path === '/oauth/token' ? oauthToken : path === '/github/revoke' ? githubRevoke : githubToken;
  return route(req, env, f, cors);
}

export default {
  fetch: (req: Request, env: Env): Promise<Response> => handle(req, env, { ip: req.headers.get('CF-Connecting-IP') ?? undefined }),
};
