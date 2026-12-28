import { redact } from '@git-wrapped/core';

export type Fetch = typeof fetch;

export class HttpError extends Error {
  constructor(public status: number, public url: string, body: string) {
    super(redact(`HTTP ${status} en ${withoutQuery(url)}: ${body.slice(0, 200)}`));
  }
}

/** La dirección sin consulta ni fragmento (no se usa una expresión regular con '.*' sobre texto externo). */
const withoutQuery = (u: string): string => { const i = u.search(/[?#]/); return i < 0 ? u : u.slice(0, i); };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const MAX_REDIRECTS = 3;
const inBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';

/**
 * fetch con reintentos ante límites de uso y errores transitorios.
 * En Node las redirecciones se siguen a mano y solo dentro del mismo origen: nunca se reenvía un token (que puede ir en una
 * cabecera propia, como PRIVATE-TOKEN) a otro servidor. En el navegador el estándar ya quita las credenciales entre orígenes.
 */
export async function request(f: Fetch, url: string, init: RequestInit, retries = 3): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    let target = url;
    let res = await f(target, inBrowser ? init : { ...init, redirect: 'manual' });
    for (let hop = 0; !inBrowser && res.status >= 300 && res.status < 400 && res.headers.get('location'); hop++) {
      const next = new URL(res.headers.get('location') as string, target);
      if (next.origin !== new URL(target).origin) throw new Error(`Redirección a otro servidor bloqueada (${next.origin}): no se envían credenciales fuera de ${new URL(target).origin}.`);
      if (hop >= MAX_REDIRECTS) throw new Error('Demasiadas redirecciones.');
      target = next.href;
      res = await f(target, { ...init, redirect: 'manual' });
    }
    if (res.ok) return res;
    const body = await res.text();
    const limited = res.status === 429 || (res.status === 403 && /rate limit|abuse/i.test(body));
    if ((limited || res.status >= 500) && attempt < retries) {
      const reset = Number(res.headers.get('retry-after')) || 2 ** attempt * 2;
      await sleep(Math.min(reset, 30) * 1000);
      continue;
    }
    throw new HttpError(res.status, target, body);
  }
}
