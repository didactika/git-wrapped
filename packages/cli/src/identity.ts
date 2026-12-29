/**
 * Identificador numérico de las cuentas con las que se inicia sesión. El nombre de usuario se puede cambiar y lo puede registrar otra
 * persona: lo que se publica para el servicio de claves y para la web lleva el identificador, que no cambia.
 */
import { accountKey, defaultHostOf, maskEmails, normalizeHost, usesNumericId, PLATFORMS, isPlatformId, type Account, type WrappedConfig } from '@git-wrapped/core';
import { CONCURRENCY, HttpError, mapLimit, request, type RequestOptions } from '@git-wrapped/collect';
import type { AppTokens } from './apptoken';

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
async function tokenFor(a: Account, cfg: WrappedConfig, env: Record<string, string | undefined>, tokens: AppTokens): Promise<string | undefined> {
  for (const s of cfg.sources) {
    const src = s as { type: string; host?: string; org?: string; token_env?: string };
    if (family(src.type) !== family(a.platform) || hostOf({ platform: src.type, host: src.host }) !== hostOf(a)) continue;
    const token = src.token_env ? env[src.token_env] : undefined;
    if (token) return token;
    // La GitHub App es de github.com: nunca se usa con un GitHub Enterprise Server.
    const app = src.type === 'github' && !src.host && src.org ? await tokens.current(src.org) : undefined;
    if (app) return app;
  }
  return undefined;
}

/** El identificador que da un proveedor, como cadena; `undefined` si no es un entero positivo. */
export const numericId = (id: unknown): string | undefined => (typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? String(id) : undefined);

/** `missing`: el proveedor responde que no existe. `failed`: no ha respondido como se esperaba, tras los reintentos. */
type Answer = { id: string } | { missing: true } | { failed: string };

/** Una petición por cuenta a la API pública de usuarios, con los reintentos y las esperas de la recolección. */
async function lookUp(a: Account, token: () => Promise<string | undefined>, f: typeof fetch, wait: RequestOptions): Promise<Answer> {
  const host = hostOf(a);
  const fam = family(a.platform);
  const login = encodeURIComponent(a.login);
  const url = fam === 'github' ? `${host === 'github.com' ? 'https://api.github.com' : `https://${host}/api/v3`}/users/${login}`
    : fam === 'gitlab' ? `https://${host}/api/v4/users?username=${login}`
      : `https://${host}/api/v1/users/${login}`;
  try {
    const secret = await token();
    const headers: Record<string, string> = { Accept: 'application/json', 'User-Agent': 'git-wrapped', ...(secret ? { Authorization: `${fam === 'gitea' ? 'token' : 'Bearer'} ${secret}` } : {}) };
    // «request» no sigue una redirección a otro servidor: el token no sale del suyo.
    const body = (await (await request(f, url, { headers }, 3, wait)).json()) as unknown;
    const user = (Array.isArray(body) ? body.find((u: { username?: unknown }) => String(u?.username).toLowerCase() === a.login.toLowerCase()) : body) as { id?: unknown } | undefined;
    if (Array.isArray(body) && !user) return { missing: true };
    const id = numericId(user?.id);
    return id ? { id } : { failed: 'la respuesta no trae un identificador' };
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) return { missing: true };
    return { failed: maskEmails((e as Error).message).slice(0, 160) };
  }
}

export interface IdentifyOptions {
  env: Record<string, string | undefined>;
  log: (m: string) => void;
  tokens: AppTokens;
  fetch?: typeof fetch;
  /** Identificadores ya leídos en esta compilación, por cuenta: no se vuelven a pedir. */
  seen?: ReadonlyMap<string, string>;
  /** Espera de cada servidor ante un límite de uso; las pruebas sustituyen la pausa. */
  wait?: (source: string) => RequestOptions;
  /** Si el proveedor falla y la cuenta no tiene «id» fijado, se detiene en vez de dejarla fuera; a un servidor que ha fallado no se le pregunta más. */
  strict?: boolean;
  /** Ningún servicio lee el archivo de cuentas: los fallos del proveedor se cuentan en un solo aviso y no se insiste. */
  unused?: boolean;
}

/**
 * Identidad de cada cuenta de `accounts`. El identificador fijado manda: si el proveedor da otro, la cuenta queda como `changed` y no se
 * adopta el nuevo; si el proveedor no responde, vale el fijado, porque el servicio de claves exigirá ese mismo.
 */
export async function identify(accounts: Account[], cfg: WrappedConfig, o: IdentifyOptions): Promise<Identify> {
  const f = o.fetch ?? fetch;
  const wanted = new Map<string, Account>();
  for (const a of accounts) {
    if (!usesNumericId(a.platform)) continue;
    const k = accountKey(a.platform, a.login, a.host);
    if (!wanted.get(k)?.id) wanted.set(k, a);
  }
  const waits = new Map<string, RequestOptions>();
  const sourceOf = (a: Account): string => `${family(a.platform)} ${hostOf(a)}`;
  const waitFor = (a: Account): RequestOptions => {
    const source = sourceOf(a);
    let w = waits.get(source);
    if (!w) waits.set(source, (w = o.wait?.(source) ?? {}));
    return w;
  };
  // Servidores que han fallado tras los reintentos: no se gasta más tiempo en ellos si la compilación se va a detener o nadie usa el dato.
  const down = new Map<string, string>();
  const ask = async (a: Account): Promise<Answer> => {
    const source = sourceOf(a);
    const before = o.strict || o.unused ? down.get(source) : undefined;
    if (before) return { failed: before };
    const answer = await lookUp(a, () => tokenFor(a, cfg, o.env, o.tokens), f, waitFor(a));
    if ('failed' in answer) down.set(source, answer.failed);
    return answer;
  };
  const answers = await mapLimit([...wanted], CONCURRENCY, async ([k, a]) => {
    const seen = o.seen?.get(k);
    return [k, a, seen ? { id: seen } : await ask(a)] as const;
  });
  const known = new Map<string, Identity>();
  const failed: string[] = [];
  let unpinned = 0;
  for (const [k, a, answer] of answers) {
    const found = 'id' in answer ? answer.id : undefined;
    const who = `«${maskEmails(a.login)}» (${a.platform}, ${hostOf(a)})`;
    if (a.id && found && found !== a.id) {
      known.set(k, { id: a.id, problem: 'changed' });
      o.log(`aviso: la cuenta ${who} tiene ahora otro identificador que el fijado en «id»: puede ser de otra persona. No se le entrega ninguna clave ni se la reconoce; comprueba la cuenta y corrige «login» o «id».`);
    } else if (a.id) known.set(k, { id: a.id });
    else if (found) { known.set(k, { id: found }); unpinned += 1; }
    else {
      known.set(k, { problem: 'unresolved' });
      if ((o.strict || o.unused) && 'failed' in answer) failed.push(`${who}: ${answer.failed}`);
      else o.log(`aviso: no se ha podido saber el identificador de la cuenta ${who}${'failed' in answer ? ` (${answer.failed})` : ' porque el proveedor no la encuentra'}: no podrá obtener una clave al iniciar sesión. Comprueba el nombre y el token de esa plataforma, o fija «id» en la cuenta.`);
    }
  }
  if (failed.length && !o.strict) {
    o.log(`aviso: no se ha podido saber el identificador de ${failed.length} cuentas. Sin «auth.key_proxy» ningún servicio usa el archivo de cuentas: se sigue sin ellas.\n${failed.slice(0, 5).map((l) => `  - ${l}`).join('\n')}`);
  } else if (failed.length) {
    throw new Error(`No se ha podido preguntar el identificador de ${failed.length} cuentas sin «id» fijado, y publicar el archivo de cuentas sin ellas las dejaría sin clave. No se compila: vuelve a intentarlo, comprueba el token de la plataforma o fija «id» en esas cuentas.\n${failed.slice(0, 5).map((l) => `  - ${l}`).join('\n')}`);
  }
  if (unpinned) o.log(`aviso: ${unpinned} cuentas sin «id» fijado: cada compilación toma el de quien tiene en ese momento el nombre de usuario. Fíjalo en «people» para que un nombre reutilizado no cambie de persona.`);
  return (a) => (usesNumericId(a.platform) ? known.get(accountKey(a.platform, a.login, a.host)) ?? { problem: 'unresolved' } : {});
}
