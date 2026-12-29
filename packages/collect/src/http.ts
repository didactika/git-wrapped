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
  /**
   * Espera máxima ante un límite de uso, en segundos. Por encima de MAX_WAIT_SECONDS, las esperas que el servidor pide para
   * reponer el límite no gastan los reintentos de fallos pasajeros (tienen su propio tope).
   */
  maxWaitSeconds?: number;
  /** Se llama antes de una de esas esperas largas, con la hora a la que se reintentará. */
  onWait?: (until: Date) => void;
  /** Reloj en milisegundos (las pruebas lo sustituyen). */
  now?: () => number;
}

/** Solo las opciones de espera de un objeto que además tiene otras, para pasarlas a otro cliente. */
export const waiting = ({ sleep, maxWaitSeconds, onWait, now }: RequestOptions): RequestOptions => ({ sleep, maxWaitSeconds, onWait, now });

/** Esperas largas que admite una misma petición antes de darse por vencida. */
export const MAX_LONG_WAITS = 5;

/**
 * Segundos que el servidor pide esperar: `Retry-After` (segundos o fecha HTTP) o, si no, `X-RateLimit-Reset` (época en segundos).
 * La hora de reposición solo cuenta si el cupo está agotado: GitHub la envía en todas las respuestas. `exhausted` lo afirma
 * quien lo sabe por el cuerpo de la respuesta.
 */
export function waitSeconds(h: Headers, attempt: number, now = Date.now(), exhausted = false): number {
  const ra = h.get('retry-after');
  if (ra) {
    const n = Number(ra);
    if (Number.isFinite(n) && n >= 0) return n;
    const d = Date.parse(ra);
    if (!Number.isNaN(d)) return Math.max(0, (d - now) / 1000);
  }
  const reset = Number(h.get('x-ratelimit-reset') ?? h.get('ratelimit-reset'));
  const left = Number(h.get('x-ratelimit-remaining') ?? h.get('ratelimit-remaining') ?? 0);
  if (Number.isFinite(reset) && reset > 0 && (exhausted || !(left > 0))) {
    const secs = reset > 1e9 ? reset - now / 1000 : reset;
    if (secs >= 0) return secs + 1;
  }
  return 2 ** attempt * 2;
}

/** GitHub pide al menos un minuto ante un límite secundario que no dice cuánto esperar. */
const SECONDARY = /secondary rate limit/i;

/** Lo que se sabe de un fallo pasajero a la hora de decidir cuánto esperar. */
export interface Failure { headers?: Headers; limited?: boolean; secondary?: boolean; exhausted?: boolean }

/**
 * La cuenta de reintentos de una petición: espera lo que toca y devuelve `false` cuando ya no se debe reintentar.
 * Sin `headers` es un fallo de red.
 */
export function retrier(retries: number, opts: RequestOptions = {}): (failure?: Failure) => Promise<boolean> {
  const sleep = opts.sleep ?? defaultSleep;
  const now = opts.now ?? Date.now;
  const max = opts.maxWaitSeconds ?? MAX_WAIT_SECONDS;
  let attempt = 0;
  let longWaits = 0;
  return async ({ headers, limited, secondary, exhausted }: Failure = {}) => {
    let wait = headers ? waitSeconds(headers, attempt, now(), exhausted) : 2 ** attempt * 2;
    if (secondary && !headers?.has('retry-after')) wait = Math.max(wait, 60);
    if (limited && max > MAX_WAIT_SECONDS && wait > MAX_WAIT_SECONDS) {
      if (longWaits >= MAX_LONG_WAITS) return false;
      longWaits++;
      const ms = Math.min(wait, max) * 1000;
      opts.onWait?.(new Date(now() + ms));
      await sleep(ms);
      return true;
    }
    if (attempt >= retries) return false;
    attempt++;
    await sleep(Math.min(wait, max, MAX_WAIT_SECONDS) * 1000);
    return true;
  };
}

/**
 * fetch con reintentos ante límites de uso, errores del servidor y fallos de red.
 * En Node las redirecciones se siguen a mano y solo dentro del mismo origen: nunca se reenvía un token (que puede ir en una
 * cabecera propia, como PRIVATE-TOKEN) a otro servidor. En el navegador el estándar ya quita las credenciales entre orígenes.
 * Los reintentos respetan `Retry-After` (hasta MAX_WAIT_SECONDS, o hasta `maxWaitSeconds` si es un límite de uso).
 */
export async function request(f: Fetch, url: string, init: RequestInit, retries = 3, opts: RequestOptions = {}): Promise<Response> {
  const retry = retrier(retries, opts);
  for (;;) {
    let target = url;
    const signal = init.signal ?? (typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(TIMEOUT_MS) : undefined);
    const own: RequestInit = { ...init, ...(signal ? { signal } : {}) };
    /** Un intento de red. Un fallo de conexión devuelve `null` si, tras esperar, se puede reintentar. */
    const send = async (to: string): Promise<Response | null> => {
      try { return await f(to, inBrowser ? own : { ...own, redirect: 'manual' }); } catch (e) {
        if (!init.signal?.aborted && await retry()) return null;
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
    if (!res) continue;
    if (res.ok) return res;
    const body = await res.text();
    const limited = res.status === 429 || (res.status === 403 && (/rate limit|abuse|too many/i.test(body) || res.headers.has('retry-after') || res.headers.get('x-ratelimit-remaining') === '0'));
    if ((limited || (res.status >= 500 && res.status !== 501)) && await retry({ headers: res.headers, limited, secondary: limited && SECONDARY.test(body) })) continue;
    throw new HttpError(res.status, target, body, limited);
  }
}
