import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { credentialValue } from '@git-wrapped/core';
import { HttpError, RENEW_BEFORE_MS, request, type AccessToken, type TokenProvider } from '@git-wrapped/collect';

type Fetch = typeof fetch;
const b64url = (b: Buffer | string) => Buffer.from(b).toString('base64url');

/** JWT RS256 de una GitHub App (válido 9 minutos). */
export function appJwt(appId: string, privateKeyPem: string, now = Date.now()): string {
  const iat = Math.floor(now / 1000) - 30;
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const body = b64url(JSON.stringify({ iat, exp: iat + 540, iss: appId }));
  const sig = createSign('RSA-SHA256').update(`${head}.${body}`).sign(privateKeyPem);
  return `${head}.${body}.${b64url(sig)}`;
}

export interface AppCredentials { appId: string; privateKey: string; installationId?: string }

/** Lee las credenciales de la App desde el entorno. La clave puede venir en `GITHUB_APP_PRIVATE_KEY` o en el archivo `GITHUB_APP_PRIVATE_KEY_FILE`. */
export function appCredentials(env: Record<string, string | undefined>): AppCredentials | null {
  const appId = env.GITHUB_APP_ID?.trim();
  if (!appId) return null;
  const raw = credentialValue(env, 'GITHUB_APP_PRIVATE_KEY', (f) => readFileSync(f, 'utf8'));
  if (!raw) throw new Error('Con GITHUB_APP_ID hace falta GITHUB_APP_PRIVATE_KEY o GITHUB_APP_PRIVATE_KEY_FILE.');
  return { appId, privateKey: raw.replace(/\\n/g, '\n'), installationId: env.GITHUB_APP_INSTALLATION_ID?.trim() || undefined };
}

interface AppRequest { apiUrl?: string; fetch?: Fetch; now?: number; sleep?: (ms: number) => Promise<void> }

/** Lo único que usa la recolección, siempre en lectura. Sin `contents` no hay nada que leer; sin los demás, se sigue. */
const PERMISSIONS = ['contents', 'pull_requests', 'issues', 'metadata'] as const;
const OPTIONAL = ['pull_requests', 'issues'] as const;

export interface InstallationAccess extends AccessToken {
  /** Permisos de lectura que la App no tiene y que no impiden recolectar. */
  missing: string[];
}

/** Un token de instalación de una GitHub App para leer la organización `owner`, con el momento en que caduca (una hora). */
export async function installationAccess(c: AppCredentials, owner: string, o: AppRequest = {}): Promise<InstallationAccess> {
  const api = o.apiUrl ?? 'https://api.github.com';
  const f = o.fetch ?? fetch;
  const jwt = appJwt(c.appId, c.privateKey, o.now);
  const headers = { Authorization: `Bearer ${jwt}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'git-wrapped' };
  // Con los reintentos de cualquier petición: un fallo pasajero al renovar no puede tirar una compilación de horas.
  const call = async <T>(url: string, init?: RequestInit): Promise<T> => {
    try { return (await (await request(f, url, { ...init, headers }, 3, { sleep: o.sleep })).json()) as T; } catch (e) {
      if (!(e instanceof HttpError)) throw e;
      throw new Error(`GitHub respondió ${e.status} al pedir el token de la App (${new URL(url).pathname}). Comprueba que la App está instalada en «${owner}».`, { cause: e });
    }
  };
  type Installation = { id?: number; permissions?: Record<string, string> };
  let installation: Installation;
  if (c.installationId) installation = await call<Installation>(`${api}/app/installations/${c.installationId}`);
  else {
    try { installation = await call<Installation>(`${api}/orgs/${owner}/installation`); }
    catch { installation = await call<Installation>(`${api}/users/${owner}/installation`); }
  }
  // Se pide la intersección con lo que la App tiene: pedir de más hace que GitHub rechace la petición entera (422).
  const granted = installation.permissions ?? {};
  if (!granted.contents) throw new Error(`A la GitHub App instalada en «${owner}» le falta el permiso de repositorio «Contents». Dáselo en modo de solo lectura («Read-only») y acepta el cambio en la instalación.`);
  const permissions = Object.fromEntries(PERMISSIONS.filter((p) => granted[p]).map((p) => [p, 'read']));
  const t = await call<{ token?: string; expires_at?: string }>(`${api}/app/installations/${c.installationId ?? installation.id}/access_tokens`, { method: 'POST', body: JSON.stringify({ permissions }) });
  if (!t.token) throw new Error('GitHub no devolvió un token de instalación.');
  const expires = Date.parse(t.expires_at ?? '');
  return { token: t.token, expiresAt: Number.isNaN(expires) ? (o.now ?? Date.now()) + 3_600_000 : expires, missing: OPTIONAL.filter((p) => !granted[p]) };
}

/** Solo el token, para quien lo usa una vez. */
export async function installationToken(c: AppCredentials, owner: string, o: AppRequest = {}): Promise<string> {
  return (await installationAccess(c, owner, o)).token;
}

/** El acceso de la GitHub App durante una compilación: la recolección renueva el token y el resto usa el que haya vigente. */
export interface AppTokens {
  /** Todos los tokens pedidos: ninguno puede aparecer en el sitio. */
  minted: Set<string>;
  /** Para un cliente que renueva: cada llamada pide un token nuevo. `null` si no hay credenciales de App. */
  provider(owner: string): TokenProvider | null;
  /** El token vigente de la organización; solo se pide otro si no lo hay o está por caducar. */
  current(owner: string): Promise<string | undefined>;
}

export function appTokens(env: Record<string, string | undefined>, o: { fetch?: Fetch; sleep?: (ms: number) => Promise<void>; now?: () => number; minted?: Set<string>; log: (m: string) => void }): AppTokens {
  const minted = o.minted ?? new Set<string>();
  const now = o.now ?? Date.now;
  const latest = new Map<string, AccessToken>();
  const pending = new Map<string, Promise<AccessToken>>();
  const provider = (owner: string): TokenProvider | null => {
    const app = appCredentials(env);
    if (!app) return null;
    // La clave privada se queda aquí: el cliente solo recibe cómo pedir otro token.
    return async () => {
      const k = owner.toLowerCase();
      const first = !latest.has(k);
      const got = await installationAccess(app, owner, { fetch: o.fetch, sleep: o.sleep, now: o.now?.() });
      minted.add(got.token);
      latest.set(k, got);
      if (first && got.missing.length) o.log(`aviso: a la GitHub App de «${owner}» le falta el permiso de lectura de ${got.missing.map((p) => `«${p}»`).join(' y ')}: esos datos pueden quedar sin leer`);
      o.log(`token de instalación de la GitHub App ${first ? 'obtenido' : 'renovado'}`);
      return got;
    };
  };
  return {
    minted,
    provider,
    async current(owner) {
      const k = owner.toLowerCase();
      const have = latest.get(k);
      if (have && have.expiresAt - now() >= RENEW_BEFORE_MS) return have.token;
      let asked = pending.get(k);
      if (!asked) {
        const ask = provider(owner);
        if (!ask) return undefined;
        asked = ask().finally(() => pending.delete(k));
        pending.set(k, asked);
      }
      return (await asked).token;
    },
  };
}
