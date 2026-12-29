import { redact } from '@git-wrapped/core';

export type Fetch = typeof fetch;

export class HttpError extends Error {
  /** `limited` distingue un límite de uso (que no dice nada del recurso pedido) de un «sin permiso». */
  constructor(public status: number, public url: string, body: string, public limited = false) {
    super(redact(`HTTP ${status} en ${withoutQuery(url)}${limited ? ' (límite de uso de la API)' : ''}: ${body.slice(0, 200)}`));
  }
}

/** La dirección sin consulta ni fragmento (no se usa una expresión regular con '.*' sobre texto externo). */
const withoutQuery = (u: string): string => { const i = u.search(/[?#]/); return i < 0 ? u : u.slice(0, i); };
const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const MAX_REDIRECTS = 3;
/** Espera máxima entre dos intentos, aunque el servidor pida más (segundos). */
export const MAX_WAIT_SECONDS = 120;
/** Tiempo máximo de cada intento, en milisegundos. */
const TIMEOUT_MS = 120_000;
const inBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';

export interface RequestOptions {
  /** Pausa entre reintentos (las pruebas la sustituyen). */
  sleep?: (ms: number) => Promise<void>;
}

/** Segundos que el servidor pide esperar: `Retry-After` (segundos o fecha HTTP) o, si no, `X-RateLimit-Reset` (época en segundos). */
export function waitSeconds(h: Headers, attempt: number, now = Date.now()): number {
  const ra = h.get('retry-after');
  if (ra) {
    const n = Number(ra);
    if (Number.isFinite(n) && n >= 0) return n;
    const d = Date.parse(ra);
    if (!Number.isNaN(d)) return Math.max(0, (d - now) / 1000);
  }
  const reset = Number(h.get('x-ratelimit-reset') ?? h.get('ratelimit-reset'));
  if (Number.isFinite(reset) && reset > 0) {
    const secs = reset > 1e9 ? reset - now / 1000 : reset;
    if (secs >= 0) return secs + 1;
  }
  return 2 ** attempt * 2;
}

/** GitHub pide al menos un minuto ante un límite secundario que no dice cuánto esperar. */
const SECONDARY = /secondary rate limit/i;

/**
 * fetch con reintentos ante límites de uso, errores del servidor y fallos de red.
 * En Node las redirecciones se siguen a mano y solo dentro del mismo origen: nunca se reenvía un token (que puede ir en una
 * cabecera propia, como PRIVATE-TOKEN) a otro servidor. En el navegador el estándar ya quita las credenciales entre orígenes.
 * Los reintentos respetan `Retry-After` (hasta MAX_WAIT_SECONDS).
 */
export async function request(f: Fetch, url: string, init: RequestInit, retries = 3, opts: RequestOptions = {}): Promise<Response> {
  const sleep = opts.sleep ?? defaultSleep;
  for (let attempt = 0; ; attempt++) {
    let target = url;
    const signal = init.signal ?? (typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(TIMEOUT_MS) : undefined);
    const own: RequestInit = { ...init, ...(signal ? { signal } : {}) };
    /** Un intento de red. Un fallo de conexión devuelve `null` mientras queden reintentos. */
    const send = async (to: string): Promise<Response | null> => {
      try { return await f(to, inBrowser ? own : { ...own, redirect: 'manual' }); } catch (e) {
        if (attempt < retries && !init.signal?.aborted) return null;
        throw new Error(redact(`Error de red al pedir ${withoutQuery(to)}: ${(e as Error).message}`));
      }
    };
    let res = await send(target);
    for (let hop = 0; res && !inBrowser && res.status >= 300 && res.status < 400 && res.headers.get('location'); hop++) {
      const next = new URL(res.headers.get('location') as string, target);
      if (next.origin !== new URL(target).origin) throw new Error(`Redirección a otro servidor bloqueada (${next.origin}): no se envían credenciales fuera de ${new URL(target).origin}.`);
      if (hop >= MAX_REDIRECTS) throw new Error('Demasiadas redirecciones.');
      target = next.href;
      res = await send(target);
    }
    if (!res) { await sleep(2 ** attempt * 2000); continue; }
    if (res.ok) return res;
    const body = await res.text();
    const limited = res.status === 429 || (res.status === 403 && (/rate limit|abuse|too many/i.test(body) || res.headers.has('retry-after') || res.headers.get('x-ratelimit-remaining') === '0'));
    if ((limited || (res.status >= 500 && res.status !== 501)) && attempt < retries) {
      let wait = waitSeconds(res.headers, attempt);
      if (limited && SECONDARY.test(body) && !res.headers.has('retry-after')) wait = Math.max(wait, 60);
      await sleep(Math.min(wait, MAX_WAIT_SECONDS) * 1000);
      continue;
    }
    throw new HttpError(res.status, target, body, limited);
  }
}
