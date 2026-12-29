import type { CollectContext } from '../src/common';

export interface Call { url: string; method: string; headers: Record<string, string>; body?: string }
type Handler = Response | ((c: Call, n: number) => Response | Promise<Response>);

/** Respuesta JSON como la darían las plataformas. */
export const json = (body: unknown, init: { status?: number; headers?: Record<string, string> } = {}): Response =>
  new Response(JSON.stringify(body), { status: init.status ?? 200, headers: { 'content-type': 'application/json', ...init.headers } });

/**
 * Servidor simulado: cada ruta es una expresión regular sobre «MÉTODO url» y una respuesta (o una función de las llamadas ya hechas a esa ruta).
 * Guarda todas las peticiones para comprobar qué se pidió y con qué cabeceras.
 */
export function mockServer(routes: [RegExp, Handler][]): { fetch: typeof fetch; calls: Call[]; count: (re: RegExp) => number } {
  const calls: Call[] = [];
  const hits = new Map<RegExp, number>();
  const f = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const headers: Record<string, string> = {};
    new Headers(init?.headers as HeadersInit).forEach((v, k) => { headers[k.toLowerCase()] = v; });
    const call: Call = { url, method: init?.method ?? 'GET', headers, body: typeof init?.body === 'string' ? init.body : undefined };
    calls.push(call);
    for (const [re, h] of routes) {
      if (!re.test(`${call.method} ${url}`)) continue;
      const n = (hits.get(re) ?? 0) + 1;
      hits.set(re, n);
      return typeof h === 'function' ? h(call, n) : h.clone();
    }
    return new Response(`sin ruta simulada: ${call.method} ${url}`, { status: 599 });
  }) as unknown as typeof fetch;
  return { fetch: f, calls, count: (re) => calls.filter((c) => re.test(`${c.method} ${c.url}`)).length };
}

/** Contexto de recolección sin esperas reales. */
export function ctx(over: Partial<CollectContext> = {}): CollectContext & { logs: string[]; slept: number[] } {
  const logs: string[] = []; const slept: number[] = [];
  return { visibility: 'all', env: {}, onProgress: (m) => logs.push(m), sleep: async (ms) => { slept.push(ms); }, logs, slept, ...over };
}
