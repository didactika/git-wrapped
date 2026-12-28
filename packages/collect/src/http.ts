export type Fetch = typeof fetch;

export class HttpError extends Error {
  constructor(public status: number, public url: string, body: string) {
    super(`HTTP ${status} en ${url.replace(/\?.*$/, '')}: ${body.slice(0, 200)}`);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** fetch con reintentos ante límites de uso y errores transitorios. */
export async function request(f: Fetch, url: string, init: RequestInit, retries = 3): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await f(url, init);
    if (res.ok) return res;
    const body = await res.text();
    const limited = res.status === 429 || (res.status === 403 && /rate limit|abuse/i.test(body));
    if ((limited || res.status >= 500) && attempt < retries) {
      const reset = Number(res.headers.get('retry-after')) || 2 ** attempt * 2;
      await sleep(Math.min(reset, 30) * 1000);
      continue;
    }
    throw new HttpError(res.status, url, body);
  }
}
