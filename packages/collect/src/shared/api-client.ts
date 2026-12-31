import { isLoopbackHost, trimSlashes } from '@git-wrapped/core';
import { request, waiting, type Fetch } from './http';
import type { RequestOptions } from './http.types';
import type { ClientOptions } from './common.types';

/** Checks that an absolute address coming from an answer (pagination) has the same origin as the API. */
export function sameOrigin(base: string, candidate: string): boolean {
  try {
    return new URL(candidate, base).origin === new URL(base).origin;
  } catch {
    return false;
  }
}

/** `http` address on local servers only: no token travels unencrypted over a network. */
export function assertSecureBase(base: string): void {
  const u = new URL(base);
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && isLoopbackHost(u.host)))
    throw new Error(`Only https is accepted (http on localhost only): ${u.origin}`);
}

/** Client of a JSON API with retries, redirects to the same origin only and pagination that does not leave the API. */
export class ApiClient {
  private f: Fetch;
  private ro: RequestOptions;
  readonly base: string;
  constructor(private o: ClientOptions) {
    assertSecureBase(o.base);
    this.base = trimSlashes(o.base);
    this.f = o.fetch ?? ((input, init) => fetch(input, init));
    this.ro = waiting(o);
  }
  /** Absolute address of an API path. A full address only counts if it is of the same origin. */
  url(path: string): string {
    if (/^https?:\/\//i.test(path)) {
      if (!sameOrigin(this.base, path))
        throw new Error(`The API returned an address of another server (${new URL(path).origin}); it is not followed.`);
      return path;
    }
    return `${this.base}${path.startsWith('/') ? '' : '/'}${path}`;
  }
  headers(extra: Record<string, string> = {}): Record<string, string> {
    return { 'User-Agent': 'git-wrapped', ...this.o.headers, ...extra };
  }
  async fetch(path: string, init: RequestInit = {}): Promise<Response> {
    return request(
      this.f,
      this.url(path),
      { ...init, headers: this.headers(init.headers as Record<string, string> | undefined) },
      3,
      this.ro,
    );
  }
  async json<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await this.fetch(path, init);
    try {
      return (await res.json()) as T;
    } catch {
      throw new Error(
        `Invalid answer (not JSON) from ${new URL(this.url(path)).origin}${new URL(this.url(path)).pathname}`,
      );
    }
  }
  post<T>(path: string, body: unknown): Promise<T> {
    return this.json<T>(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }
}

/** `rel="next"` address of a `Link` header, or `null`. */
export function nextLink(res: Response): string | null {
  const h = res.headers.get('link');
  if (!h) return null;
  for (const part of h.split(',')) {
    const m = /<([^>]+)>\s*;\s*rel="?next"?/.exec(part);
    if (m) return m[1] as string;
  }
  return null;
}

/** Value of the `Authorization: Basic` header (UTF-8, without Buffer: it works in Node and in the browser). */
export function basicAuth(user: string, secret: string): string {
  let bin = '';
  for (const b of new TextEncoder().encode(`${user}:${secret}`)) bin += String.fromCharCode(b);
  return `Basic ${btoa(bin)}`;
}
