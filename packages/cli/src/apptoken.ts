import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';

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

/** Token de instalación de una GitHub App (caduca en una hora) para leer la organización `owner`. */
export async function installationToken(c: AppCredentials, owner: string, o: { apiUrl?: string; fetch?: Fetch; now?: number } = {}): Promise<string> {
  const api = o.apiUrl ?? 'https://api.github.com';
  const f = o.fetch ?? fetch;
  const jwt = appJwt(c.appId, c.privateKey, o.now);
  const headers = { Authorization: `Bearer ${jwt}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'git-wrapped' };
  const call = async <T>(url: string, init?: RequestInit): Promise<T> => {
    const res = await f(url, { ...init, headers, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`GitHub respondió ${res.status} al pedir el token de la App (${new URL(url).pathname}). Compruebe que la App está instalada en «${owner}».`);
    return (await res.json()) as T;
  };
  let id = c.installationId;
  if (!id) {
    try { id = String((await call<{ id: number }>(`${api}/orgs/${owner}/installation`)).id); }
    catch { id = String((await call<{ id: number }>(`${api}/users/${owner}/installation`)).id); }
  }
  const t = await call<{ token?: string }>(`${api}/app/installations/${id}/access_tokens`, { method: 'POST' });
  if (!t.token) throw new Error('GitHub no devolvió un token de instalación.');
  return t.token;
}
