import { redact } from '@git-wrapped/core';

export type Fetch = typeof fetch;

export class HttpError extends Error {
  /** `limited` tells a rate limit (which says nothing about the requested resource) from a “no permission”. */
  constructor(public status: number, public url: string, body: string, public limited = false) {
    super(redact(`HTTP ${status} at ${withoutQuery(url)}${limited ? ' (API rate limit)' : ''}: ${body.slice(0, 200)}`));
  }
}

/** The address without query or fragment (no regular expression with '.*' over external text). */
const withoutQuery = (u: string): string => { const i = u.search(/[?#]/); return i < 0 ? u : u.slice(0, i); };
const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const MAX_REDIRECTS = 3;
/** Longest wait between two attempts, even if the server asks for more (seconds). */
export const MAX_WAIT_SECONDS = 120;
/** Longest each attempt may take, in milliseconds. */
const TIMEOUT_MS = 120_000;
const inBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';

export interface RequestOptions {
  /** Pause between retries (tests replace it). */
  sleep?: (ms: number) => Promise<void>;
  /**
   * Longest wait on a rate limit, in seconds. Above MAX_WAIT_SECONDS, the waits the server asks for to
   * reset the limit do not use up the retries of passing failures (they have their own cap).
   */
  maxWaitSeconds?: number;
  /** Called before one of those long waits, with the time of the retry. */
  onWait?: (until: Date) => void;
  /** Clock in milliseconds (tests replace it). */
  now?: () => number;
}

/** Only the wait options of an object that has others too, to pass them to another client. */
export const waiting = ({ sleep, maxWaitSeconds, onWait, now }: RequestOptions): RequestOptions => ({ sleep, maxWaitSeconds, onWait, now });

/** Long waits one request takes before giving up. */
export const MAX_LONG_WAITS = 5;

/**
 * Seconds the server asks to wait: `Retry-After` (seconds or HTTP date) or else `X-RateLimit-Reset` (epoch in seconds).
 * The reset time only counts if the quota is used up: GitHub sends it in every answer. `exhausted` is asserted by
 * whoever knows it from the body of the answer.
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

/** GitHub asks for at least a minute on a secondary limit that does not say how long to wait. */
const SECONDARY = /secondary rate limit/i;

/** What is known of a passing failure when deciding how long to wait. */
export interface Failure { headers?: Headers; limited?: boolean; secondary?: boolean; exhausted?: boolean }

/**
 * The retry count of a request: waits what is due and returns `false` when it must not be retried any more.
 * Without `headers` it is a network failure.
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
 * fetch with retries on rate limits, server errors and network failures.
 * In Node redirects are followed by hand and only within the same origin: a token (which may go in a header
 * of its own, such as PRIVATE-TOKEN) is never forwarded to another server. In the browser the standard already drops credentials across origins.
 * Retries respect `Retry-After` (up to MAX_WAIT_SECONDS, or up to `maxWaitSeconds` for a rate limit).
 */
export async function request(f: Fetch, url: string, init: RequestInit, retries = 3, opts: RequestOptions = {}): Promise<Response> {
  const retry = retrier(retries, opts);
  for (;;) {
    let target = url;
    const signal = init.signal ?? (typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(TIMEOUT_MS) : undefined);
    const own: RequestInit = { ...init, ...(signal ? { signal } : {}) };
    /** One network attempt. A connection failure returns `null` if, after waiting, it can be retried. */
    const send = async (to: string): Promise<Response | null> => {
      try { return await f(to, inBrowser ? own : { ...own, redirect: 'manual' }); } catch (e) {
        if (!init.signal?.aborted && await retry()) return null;
        throw new Error(redact(`Network error requesting ${withoutQuery(to)}: ${(e as Error).message}`));
      }
    };
    let res = await send(target);
    for (let hop = 0; res && !inBrowser && res.status >= 300 && res.status < 400 && res.headers.get('location'); hop++) {
      const next = new URL(res.headers.get('location') as string, target);
      if (next.origin !== new URL(target).origin) throw new Error(`Redirect to another server blocked (${next.origin}): credentials are not sent outside ${new URL(target).origin}.`);
      if (hop >= MAX_REDIRECTS) throw new Error('Too many redirects.');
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
