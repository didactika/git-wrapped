/**
 * git-wrapped sign-in service.
 *
 * It only uses web APIs (fetch, Request, Response, URL): the same logic runs as a Cloudflare Worker (`index.ts`)
 * and as a Node server in a container (`server.ts`). It keeps nothing of its own and logs no tokens. Its tasks:
 *   POST /github/token  exchanges the OAuth code of the GitHub App (needs its client secret).
 *   POST /oauth/token   exchanges the code of Gitea, Forgejo, Codeberg (PKCE) or Bitbucket Cloud (with a secret).
 *   POST /github/revoke revokes a GitHub App token when signing out.
 *   POST /key           hands the personal key of an encrypted instance to whoever proves who they are.
 *   /admin/*            saves the settings of the administration in their store, if one is configured (see `admin.ts`): the
 *                       repository of `SETTINGS_REPOSITORY` or, in the container, the one `server.ts` passes.
 *   GET /health/settings  says whether that store can be read, and nothing of what it holds.
 */

import { ADMIN_ROUTES, adminRoute, bodyLimit, type Caller } from './admin';
import { RateLimiter } from './ratelimit';
import { StoreError, githubStore, type SettingsStore, type StoreStep } from './store';

export interface Env {
  /** Allowed site origins, separated by commas (for example `https://wrapped.example.org`). */
  ALLOWED_ORIGINS: string;
  /** Client ID of the GitHub App (or OAuth App) used to sign in. */
  GITHUB_CLIENT_ID?: string;
  /** Client secret of that application (secret). */
  GITHUB_CLIENT_SECRET?: string;
  /**
   * Allowed GitLab instances, separated by commas, as `host=client_id` (for example `gitlab.example.com=abc123`). Without the client id
   * of the application, /key hands out no keys of that instance.
   */
  GITLAB_HOSTS?: string;
  /** Allowed Gitea, Forgejo and Codeberg servers, separated by commas: `host` or `host=client_id`. */
  GITEA_HOSTS?: string;
  /** Client ID of the Bitbucket Cloud OAuth consumer and its secret (secret). */
  BITBUCKET_CLIENT_ID?: string;
  BITBUCKET_CLIENT_SECRET?: string;
  /** Client ID of the Microsoft Entra application for Azure DevOps and the allowed tenants (`tid`, GUID), separated by commas. Without tenants no keys are handed out. */
  AZURE_CLIENT_ID?: string;
  AZURE_TENANTS?: string;
  /** JSON `{ "github:<login>": {file,key,admin,id}, "gitlab:<host>:<login>": {...} }` (secret). */
  ACCOUNTS?: string;
  /**
   * The same map split into `ACCOUNTS_1` … `ACCOUNTS_<n>`, for a team that does not fit in one secret (a Cloudflare one holds 5 KB).
   * When it is set only those parts are read, all of them or none; `ACCOUNTS` is then ignored.
   */
  ACCOUNTS_PARTS?: string;
  [part: `ACCOUNTS_${number}`]: string | undefined;
  /**
   * Where the administration saves: a private repository (`owner/name`) and the GitHub App with “Contents: write” installed only
   * on it, with its private key (secret). Without the three, nothing can be saved from the site.
   */
  SETTINGS_REPOSITORY?: string;
  SETTINGS_APP_ID?: string;
  SETTINGS_APP_KEY?: string;
  /**
   * Public key of `git-wrapped credentials keys`: with it, an administrator can save credentials of the sources, sealed for the
   * build. The private key is never given to this service.
   */
  CREDENTIALS_PUBLIC_KEY?: string;
  /** POST requests per minute and IP address. 0 turns the limit off. 30 by default. */
  RATE_LIMIT_PER_MINUTE?: string;
}

type Fetch = typeof fetch;

/** Without `file` or `key`: an administrator without a Wrapped; receives the role only. `id`: the numeric identifier the provider must give. */
interface AccountEntry { file?: string; key?: string; admin?: boolean; id?: string }

/** Numeric identifier as the provider gives it. */
const numericId = (v: unknown): string | undefined => (typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? String(v) : undefined);

export interface HandleOptions {
  /** Address of the client, for the rate limit. */
  ip?: string;
  fetch?: Fetch;
  limiter?: RateLimiter;
  now?: number;
  /** A store other than the repository of GitHub (container service only). */
  store?: SettingsStore;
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

/** Cloudflare takes 64 variables and secrets per Worker. */
const MAX_PARTS = 64;

const objectOf = (text: string | undefined): Record<string, unknown> | null => {
  try {
    const v: unknown = JSON.parse(text ?? '');
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
};

/**
 * The accounts map and the text of its secrets, or `null` when it is missing or broken. With parts it fails closed: a partial
 * list would tell the people left out that they have no Wrapped.
 */
function accountsOf(env: Env): { accounts: Record<string, AccountEntry>; secret: string } | null {
  if (!env.ACCOUNTS_PARTS) {
    const accounts = objectOf(env.ACCOUNTS);
    return accounts && { accounts: accounts as Record<string, AccountEntry>, secret: env.ACCOUNTS as string };
  }
  const count = /^[1-9]\d?$/.test(env.ACCOUNTS_PARTS) ? Number(env.ACCOUNTS_PARTS) : 0;
  if (!count || count > MAX_PARTS) return null;
  const entries: [string, AccountEntry][] = [];
  let secret = '';
  for (let i = 1; i <= count; i++) {
    const text = env[`ACCOUNTS_${i}`];
    const part = objectOf(text);
    if (!part) return null;
    entries.push(...(Object.entries(part) as [string, AccountEntry][]));
    secret += text;
  }
  const accounts = Object.fromEntries(entries);
  // The same account in two parts means they are not of one build.
  return Object.keys(accounts).length === entries.length ? { accounts, secret } : null;
}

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
    h['Access-Control-Allow-Headers'] = 'Authorization, Content-Type, X-Provider, X-Host, X-Signin-Proof';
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

async function readBody(req: Request, max = MAX_BODY): Promise<Record<string, unknown> | null> {
  try {
    const text = await req.text();
    if (text.length > max) return null;
    const v: unknown = JSON.parse(text);
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const str = (v: unknown): string | undefined => (typeof v === 'string' && v.length > 0 ? v : undefined);
const signal = (): AbortSignal => AbortSignal.timeout(TIMEOUT_MS);

async function githubToken(req: Request, env: Env, f: Fetch, cors: Record<string, string>, saves: boolean): Promise<Response> {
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
  // Where settings are saved, changing who sees what asks for a recent sign-in: the moment of this one is signed here.
  const proof = saves ? await signinProof(env, token, Math.floor(Date.now() / 1000)) : undefined;
  return json({ access_token: token, scope: typeof data.scope === 'string' ? data.scope : '', ...(proof ? { signin_proof: proof } : {}) }, 200, cors);
}

/**
 * Checks that the GitHub token was issued to the configured application (the GitHub App of the sign-in) and not to another
 * OAuth application of the same person. It uses `POST /applications/{client_id}/token`, authenticated with the client id and its secret:
 * GitHub answers 404 if the token is not valid or belongs to another application. The answer must also name the configured application:
 * without it, it is not accepted. Returns the login and identifier of the owner if given.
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
  // 404: token that does not exist, expired or of another application. 422: a format GitHub does not recognise as a token.
  if (res.status === 404 || res.status === 422) return { status: 401, error: 'invalid_token' };
  // 401 or 403: GitHub rejects the application's own credentials (or the rate limit): a failure of the deployment, not of the person.
  if (!res.ok) return { status: 502, error: 'provider_error' };
  let data: { app?: { client_id?: unknown }; user?: { login?: unknown; id?: unknown } } = {};
  try { data = (await res.json()) as typeof data; } catch { return { status: 502, error: 'provider_error' }; }
  const appId = data?.app?.client_id;
  if (typeof appId !== 'string' || appId.toLowerCase() !== id.toLowerCase()) return { status: 401, error: 'invalid_token' };
  return { login: str(data.user?.login), id: numericId(data.user?.id) };
}

/**
 * Revokes a GitHub App token. With the application's credentials GitHub only lets the tokens issued to it be revoked.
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

/** Allowed hosts, as `host` or `host=client_id`. */
function hostClients(value: string | undefined): Map<string, string | undefined> {
  const m = new Map<string, string | undefined>();
  for (const e of list(value)) {
    const [h, id] = e.split('=');
    if (h && isHostname(normHost(h))) m.set(normHost(h), id?.trim() || undefined);
  }
  return m;
}
/** Gitea, Forgejo and Codeberg: with the identifier, only codes of that application are exchanged. */
const giteaHosts = (env: Env): Map<string, string | undefined> => hostClients(env.GITEA_HOSTS);

const GITEA_FAMILY = new Set(['gitea', 'forgejo', 'codeberg']);
const AZURE_DEVOPS_RESOURCE = '499b84ac-1321-427f-aa17-267ca6975798';

/*
 * Gitea and Bitbucket do not say which application a token was issued to. As this service does the exchange with the configured application,
 * it signs the token there (HMAC) and /key demands that signature: a token of another application, or a personal one, gets no key. It stores nothing;
 * the signing key is derived from the accounts secrets for this single use.
 */
const b64url = (b: ArrayBuffer): string => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const hmacKey = async (secret: string): Promise<CryptoKey> => crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
/** Own key of the signatures, derived from the accounts: the secret is not used directly as a key. */
async function proofKey(env: Env): Promise<CryptoKey> {
  const derived = await crypto.subtle.sign('HMAC', await hmacKey(accountsOf(env)?.secret ?? ''), new TextEncoder().encode('git-wrapped/key-proof/v2'));
  return crypto.subtle.importKey('raw', derived, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}
async function mac(env: Env, app: string, token: string, exp: number): Promise<string> {
  const digest = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
  return b64url(await crypto.subtle.sign('HMAC', await proofKey(env), new TextEncoder().encode(`key-proof|${app}|${digest}|${exp}`)));
}
/** The application required for a platform, or `undefined` if the service configuration does not fix it. */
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

const storeConfigured = (env: Env): boolean => !!(env.SETTINGS_REPOSITORY && env.SETTINGS_APP_ID && env.SETTINGS_APP_KEY);
const repositoryStore = (env: Env, f: Fetch): SettingsStore =>
  githubStore({ repository: env.SETTINGS_REPOSITORY as string, appId: env.SETTINGS_APP_ID as string, privateKey: env.SETTINGS_APP_KEY as string, fetch: f });

/** `<seconds>.<signature>`: that this token came out of a sign-in of that moment. The key is derived from the client secret. */
async function signinProof(env: Env, token: string, at: number): Promise<string> {
  const derived = await crypto.subtle.sign('HMAC', await hmacKey(env.GITHUB_CLIENT_SECRET ?? ''), new TextEncoder().encode('git-wrapped/signin-proof/v1'));
  const key = await crypto.subtle.importKey('raw', derived, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const digest = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
  return `${at}.${b64url(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`signin|${digest}|${at}`)))}`;
}
/** The moment of the sign-in a proof names, if the signature is of this service and of this token. */
async function signedInAt(env: Env, token: string, proof: string): Promise<number | undefined> {
  const at = Number(proof.split('.')[0]);
  if (!Number.isSafeInteger(at) || at <= 0) return undefined;
  const want = await signinProof(env, token, at);
  let diff = proof.length ^ want.length;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ (proof.charCodeAt(i) || 0);
  return diff === 0 ? at : undefined;
}

/** Content of a JWT (signature not checked): only used to read which application it was issued to after the API itself accepted the token. */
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
 * Exchanges the code of Gitea (PKCE, no secret) or Bitbucket Cloud (with the consumer secret) for a token.
 * The browser only uses this service when the platform does not allow CORS or demands a secret.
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
    // Whoever exchanges the code also reads the profile: so the Gitea server need not allow CORS for this site.
    try {
      const me = await f(`https://${normHost(str(body?.host) ?? '')}/api/v1/user`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': UA }, signal: signal(), redirect: 'manual' });
      const u = me.ok ? ((await me.json()) as { login?: unknown; full_name?: unknown; id?: unknown }) : {};
      const login = str(u.login);
      if (login) user = { login, ...(str(u.full_name) ? { name: str(u.full_name) as string } : {}), ...(numericId(u.id) ? { id: u.id as number } : {}) };
    } catch { /* the browser will try on its own */ }
  }
  const app = accountsOf(env) ? pinnedApp(env, provider, normHost(str(body?.host) ?? '')) : undefined;
  const life = Math.min(8 * 3600, typeof data.expires_in === 'number' ? data.expires_in : 8 * 3600);
  const proof = app ? await signProof(env, app, token, life) : undefined;
  return json({ access_token: token, ...(typeof data.expires_in === 'number' ? { expires_in: data.expires_in } : {}), ...(user ? { user } : {}), ...(proof ? { key_proof: proof } : {}) }, 200, cors);
}

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Checks that an Azure DevOps (Microsoft Entra) token was issued to the configured application, for Azure DevOps, in an
 * allowed tenant, and has not expired. The Azure DevOps API itself checks the signature when it accepts the token in the profile request.
 * The person is identified only by `tid` + `oid`, which cannot change; never by the e-mail, `preferred_username` or `upn`.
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
  // Azure DevOps answers 203 with its sign-in page to a token it does not accept: only a 200 with a profile counts.
  if (res.status === 203 || (res.status >= 300 && res.status < 500)) return { status: 401, error: 'invalid_token' };
  if (res.status !== 200) return { status: 502, error: 'provider_error' };
  try { await res.json(); } catch { return { status: 401, error: 'invalid_token' }; }
  return { key: `azure-devops:${tid}:${oid}` };
}

/**
 * Checks that the GitLab token was issued to the configured application. A personal token belongs to none and is rejected.
 * Gives the moment the token was issued: the site asks for one at each sign-in and renews none.
 */
async function verifyGitlabToken(token: string, host: string, clientId: string, f: Fetch): Promise<{ status: number; error: string } | { createdAt?: number }> {
  let res: Response;
  try {
    res = await f(`https://${host}/oauth/token/info`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': UA }, signal: signal(), redirect: 'manual' });
  } catch {
    return { status: 502, error: 'provider_unreachable' };
  }
  if (res.status >= 500) return { status: 502, error: 'provider_error' };
  if (res.status !== 200) return { status: 401, error: 'invalid_token' };
  let info: { application?: { uid?: unknown } | null; created_at?: unknown } = {};
  try { info = (await res.json()) as typeof info; } catch { return { status: 502, error: 'provider_error' }; }
  if (info?.application?.uid !== clientId) return { status: 401, error: 'invalid_token' };
  return { createdAt: typeof info.created_at === 'number' ? info.created_at : undefined };
}

/** Asks the provider who owns the token. Returns the lookup key of the account or an error status. */
async function providerLogin(
  provider: string, host: string | undefined, token: string, env: Env, f: Fetch,
): Promise<{ key: string; id?: string; issuedAt?: number } | { status: number; error: string }> {
  let url: string;
  let issuedAt: number | undefined;
  let accountKey: (login: string) => string;
  let field: 'login' | 'username' | 'account_id' = 'username';
  if (provider === 'github') {
    // Before trusting the token, check that this application issued it: a valid token of another application does not serve.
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
    const checked = await verifyGitlabToken(token, h, clientId, f);
    if ('error' in checked) return checked;
    issuedAt = checked.createdAt;
    url = `https://${h}/api/v4/user`;
    accountKey = (l) => `gitlab:${h}:${l}`;
  } else if (GITEA_FAMILY.has(provider)) {
    // Gitea, Forgejo and Codeberg share the key (“gitea:host:login”). Codeberg without a server is codeberg.org.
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
    // Each person chooses the `nickname` and it is not unique: the identity is `account_id`, with no alternative.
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
  return { key: accountKey(login.toLowerCase()), id: numericId(user.id), issuedAt };
}

/** GitHub, GitLab and the Gitea family: the username can be reused, so the numeric identifier is demanded too. */
const usesNumericId = (provider: string): boolean => provider === 'github' || provider === 'gitlab' || GITEA_FAMILY.has(provider);
/** Without an identifier, or with another, the account now under that name is not that of the site. */
function entryOf(accounts: Record<string, AccountEntry>, provider: string, who: { key: string; id?: string }): AccountEntry | undefined {
  const found = Object.hasOwn(accounts, who.key) ? accounts[who.key] : undefined;
  return found && (!usesNumericId(provider) || (typeof found.id === 'string' && found.id === who.id)) ? found : undefined;
}
async function key(req: Request, env: Env, f: Fetch, cors: Record<string, string>): Promise<Response> {
  const m = /^Bearer\s+(\S{1,2048})$/i.exec(req.headers.get('Authorization') ?? '');
  if (!m) return json({ error: 'missing_token' }, 401, cors);
  const body = await readBody(req);
  const provider = str(body?.provider);
  if (!provider) return json({ error: 'invalid_request' }, 400, cors);
  const accounts = accountsOf(env)?.accounts;
  if (!accounts) return json({ error: 'accounts_not_configured' }, 501, cors);
  if (provider === 'bitbucket' || GITEA_FAMILY.has(provider)) {
    const host = str(body?.host) ? normHost(str(body?.host) as string) : provider === 'codeberg' ? 'codeberg.org' : '';
    const app = pinnedApp(env, provider === 'bitbucket' ? 'bitbucket' : 'gitea', host);
    if (!app || !(await proofHolds(env, app, m[1] as string, str(body?.proof) ?? ''))) return json({ error: 'invalid_token' }, 401, cors);
  }
  const who = await providerLogin(provider, str(body?.host), m[1] as string, env, f);
  if ('error' in who) return json({ error: who.error }, who.status, cors);
  const entry = entryOf(accounts, provider, who);
  if (entry && entry.admin === true && entry.file === undefined && entry.key === undefined) return json({ admin: true }, 200, cors);
  if (!entry || typeof entry.file !== 'string' || typeof entry.key !== 'string') return json({ error: 'not_found' }, 404, cors);
  return json({ file: entry.file, key: entry.key, admin: entry.admin === true }, 200, cors);
}

/** Who is asking to read or save settings. Only GitHub and GitLab: their tokens can be tied to the application of the site. */
async function caller(req: Request, env: Env, f: Fetch, accounts: Record<string, AccountEntry>): Promise<Caller | { status: number; error: string }> {
  const m = /^Bearer\s+(\S{1,2048})$/i.exec(req.headers.get('Authorization') ?? '');
  if (!m) return { status: 401, error: 'missing_token' };
  const token = m[1] as string;
  const provider = req.headers.get('X-Provider') ?? '';
  if (provider !== 'github' && provider !== 'gitlab') return { status: 403, error: 'provider_not_supported' };
  const who = await providerLogin(provider, req.headers.get('X-Host') ?? undefined, token, env, f);
  if ('error' in who) return who;
  const entry = entryOf(accounts, provider, who);
  if (!entry) return { status: 403, error: 'not_of_this_site' };
  const at = provider === 'gitlab' ? who.issuedAt : await signedInAt(env, token, req.headers.get('X-Signin-Proof') ?? '');
  return { account: who.key, admin: entry.admin === true, signedInAt: at };
}

async function settingsRoute(path: string, req: Request, env: Env, f: Fetch, cors: Record<string, string>, now: number, given?: SettingsStore): Promise<Response> {
  const accounts = accountsOf(env)?.accounts;
  if (!given && !storeConfigured(env)) return json({ error: 'settings_not_configured' }, 501, cors);
  if (!accounts) return json({ error: 'accounts_not_configured' }, 501, cors);
  try {
    return await adminRoute(path, {
      store: given ?? repositoryStore(env, f),
      accounts, now,
      publicKey: env.CREDENTIALS_PUBLIC_KEY,
      identify: () => caller(req, env, f, accounts),
      body: () => readBody(req, bodyLimit(path)),
      reply: (data, status = 200) => json(data, status, cors),
    });
  } catch (e) {
    if (!(e instanceof StoreError)) throw e;
    // Which step failed and with what status: never what was sent or answered.
    console.error(e.message);
    return json({ error: 'store_unavailable', step: e.step }, 502, cors);
  }
}

type Health = { settings: 'ok' } | { settings: 'unavailable'; step: StoreStep };
/** What the last check of each store found, or that one is under way. It is kept here, per process. */
const checks = new Map<string | SettingsStore, { until: number; found?: Health }>();
export const forgetHealth = (): void => checks.clear();
const CHECK_KEPT_MS = 60_000;
/** A check that never ends (its request was cancelled) is given up after this long. */
const CHECK_UNDER_WAY_MS = 30_000;

/**
 * Whether the saved settings can really be read, for whoever deploys the service. Anyone may ask, so it only reads, says nothing
 * of what it read and asks the store once a minute at most, not to spend the quota of GitHub.
 */
async function settingsHealth(env: Env, f: Fetch, cors: Record<string, string>, now: number, given?: SettingsStore): Promise<Response> {
  if (!given && !storeConfigured(env)) return json({ error: 'settings_not_configured' }, 501, cors);
  const of = given ?? `${env.SETTINGS_REPOSITORY}|${env.SETTINGS_APP_ID}`;
  let check = checks.get(of);
  if (!check || check.until <= now) {
    check = { until: now + CHECK_UNDER_WAY_MS };
    checks.set(of, check);
    try {
      await (given ?? repositoryStore(env, f)).read();
      check.found = { settings: 'ok' };
    } catch (e) {
      if (!(e instanceof StoreError)) { checks.delete(of); throw e; }
      console.error(e.message);
      check.found = { settings: 'unavailable', step: e.step };
    }
    check.until = now + CHECK_KEPT_MS;
  }
  // No promise is shared between requests (Workers do not allow it): whoever arrives during a check asks again.
  if (!check.found) return json({ error: 'rate_limited' }, 429, cors, { 'Retry-After': '5' });
  return json(check.found, check.found.settings === 'ok' ? 200 : 503, cors);
}

const limiters = new Map<number, RateLimiter>();
/** One limiter per value of RATE_LIMIT_PER_MINUTE, shared among requests of the same process. */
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
  const limited = (): Response | undefined => {
    const wait = (o.limiter ?? defaultLimiter(env)).check(o.ip ?? 'unknown', o.now);
    return wait ? json({ error: 'rate_limited' }, 429, cors, { 'Retry-After': String(wait) }) : undefined;
  };
  // Before the origin is asked for: it is whoever deploys that asks, not a browser.
  if (path === '/health/settings' && req.method === 'GET') return limited() ?? settingsHealth(env, f, cors, o.now ?? Date.now(), o.store);

  // Everything else requires an allowed origin: browsers always send Origin on cross-site POST requests.
  if (!originOk) return json({ error: 'origin_not_allowed' }, 403, cors);

  const settings = ADMIN_ROUTES.includes(path);
  if (!settings && path !== '/github/token' && path !== '/github/revoke' && path !== '/key' && path !== '/oauth/token') return json({ error: 'not_found' }, 404, cors);
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, cors, { Allow: 'POST, OPTIONS' });
  const tooMany = limited();
  if (tooMany) return tooMany;
  if (settings) return settingsRoute(path, req, env, f, cors, o.now ?? Date.now(), o.store);
  if (path === '/github/token') return githubToken(req, env, f, cors, !!o.store || storeConfigured(env));
  const route = path === '/key' ? key : path === '/oauth/token' ? oauthToken : githubRevoke;
  return route(req, env, f, cors);
}

export default {
  fetch: (req: Request, env: Env): Promise<Response> => handle(req, env, { ip: req.headers.get('CF-Connecting-IP') ?? undefined }),
};
