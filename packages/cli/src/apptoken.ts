import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { HttpError, request, type AccessToken } from '@git-wrapped/collect';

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
  const file = env.GITHUB_APP_PRIVATE_KEY_FILE;
  const raw = file ? readFileSync(file, 'utf8') : env.GITHUB_APP_PRIVATE_KEY;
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
