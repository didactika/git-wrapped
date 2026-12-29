/**
 * Identificador numérico de las cuentas con las que se inicia sesión. El nombre de usuario se puede cambiar y lo puede registrar otra
 * persona: lo que se publica para el servicio de claves y para la web lleva el identificador, que no cambia.
 */
import { accountKey, defaultHostOf, maskEmails, normalizeHost, usesNumericId, PLATFORMS, isPlatformId, type Account, type WrappedConfig } from '@git-wrapped/core';
import { appCredentials, installationToken } from './apptoken';

export interface Identity {
  id?: string;
  /** `changed`: el nombre de usuario tiene ahora otro identificador que el fijado. `unresolved`: no se ha podido saber. */
  problem?: 'changed' | 'unresolved';
}
export type Identify = (a: Account) => Identity;

/** Sin consultar a nadie: solo vale el identificador fijado en la configuración. */
export const pinnedOnly: Identify = (a) => (a.id ? { id: a.id } : { problem: 'unresolved' });

const family = (platform: string): string => (isPlatformId(platform) ? PLATFORMS[platform].family : platform);
const hostOf = (a: { platform: string; host?: string }): string => normalizeHost(a.host ?? '') || defaultHostOf(a.platform) || (a.platform === 'gitlab' ? 'gitlab.com' : 'github.com');

/** El token con el que ya se lee ese servidor, si la configuración tiene una fuente en él. Nunca se envía a otro servidor. */
async function tokenFor(a: Account, cfg: WrappedConfig, env: Record<string, string | undefined>, f: typeof fetch): Promise<string | undefined> {
  for (const s of cfg.sources) {
    const src = s as { type: string; host?: string; org?: string; token_env?: string };
    if (family(src.type) !== family(a.platform) || hostOf({ platform: src.type, host: src.host }) !== hostOf(a)) continue;
    const token = src.token_env ? env[src.token_env] : undefined;
    if (token) return token;
    // La GitHub App es de github.com: nunca se usa con un GitHub Enterprise Server.
    const app = src.type === 'github' && !src.host && src.org ? appCredentials(env) : null;
    if (app) { try { return await installationToken(app, src.org as string, { fetch: f }); } catch { /* sin token: consulta anónima */ } }
  }
  return undefined;
}

/** Una petición por cuenta a la API pública de usuarios. `undefined` si el proveedor no la confirma. */
async function lookUp(a: Account, token: string | undefined, f: typeof fetch): Promise<string | undefined> {
  const host = hostOf(a);
  const fam = family(a.platform);
  const login = encodeURIComponent(a.login);
  const url = fam === 'github' ? `${host === 'github.com' ? 'https://api.github.com' : `https://${host}/api/v3`}/users/${login}`
    : fam === 'gitlab' ? `https://${host}/api/v4/users?username=${login}`
      : `https://${host}/api/v1/users/${login}`;
  const headers: Record<string, string> = { Accept: 'application/json', 'User-Agent': 'git-wrapped', ...(token ? { Authorization: `${fam === 'gitea' ? 'token' : 'Bearer'} ${token}` } : {}) };
  try {
    const res = await f(url, { headers, redirect: 'error', signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return undefined;
    const body = (await res.json()) as unknown;
    const user = (Array.isArray(body) ? body.find((u: { username?: unknown }) => String(u?.username).toLowerCase() === a.login.toLowerCase()) : body) as { id?: unknown } | undefined;
    return typeof user?.id === 'number' && Number.isSafeInteger(user.id) && user.id > 0 ? String(user.id) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Identidad de cada cuenta de `accounts`. El identificador fijado manda: si el proveedor da otro, la cuenta queda como `changed` y no se
 * adopta el nuevo; si el proveedor no responde, vale el fijado, porque el servicio de claves exigirá ese mismo.
 */
export async function identify(
  accounts: Account[],
  cfg: WrappedConfig,
  o: { env: Record<string, string | undefined>; log: (m: string) => void; fetch?: typeof fetch },
): Promise<Identify> {
  const f = o.fetch ?? fetch;
  const wanted = new Map<string, Account>();
  for (const a of accounts) {
    if (!usesNumericId(a.platform)) continue;
    const k = accountKey(a.platform, a.login, a.host);
    if (!wanted.get(k)?.id) wanted.set(k, a);
  }
  const known = new Map<string, Identity>();
  let unpinned = 0;
  for (const [k, a] of wanted) {
    const found = await lookUp(a, await tokenFor(a, cfg, o.env, f), f);
    const who = `«${maskEmails(a.login)}» (${a.platform}, ${hostOf(a)})`;
    if (a.id && found && found !== a.id) {
      known.set(k, { id: a.id, problem: 'changed' });
      o.log(`aviso: la cuenta ${who} tiene ahora otro identificador que el fijado en «id»: puede ser de otra persona. No se le entrega ninguna clave ni se la reconoce; comprueba la cuenta y corrige «login» o «id».`);
    } else if (a.id) known.set(k, { id: a.id });
    else if (found) { known.set(k, { id: found }); unpinned += 1; }
    else {
      known.set(k, { problem: 'unresolved' });
      o.log(`aviso: no se ha podido saber el identificador de la cuenta ${who}: no podrá obtener una clave al iniciar sesión. Comprueba el nombre y el token de esa plataforma, o fija «id» en la cuenta.`);
    }
  }
  if (unpinned) o.log(`aviso: ${unpinned} cuentas sin «id» fijado: cada compilación toma el de quien tiene en ese momento el nombre de usuario. Fíjalo en «people» para que un nombre reutilizado no cambie de persona.`);
  return (a) => (usesNumericId(a.platform) ? known.get(accountKey(a.platform, a.login, a.host)) ?? { problem: 'unresolved' } : {});
}
