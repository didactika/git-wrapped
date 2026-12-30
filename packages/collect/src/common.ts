import { LANGUAGE_BY_EXT, accountKey, emptyEvents, isLoopbackHost, trimSlashes, type PersonEvents } from '@git-wrapped/core';
import { HttpError, request, waiting, type Fetch, type RequestOptions } from './http';
import { mergeEvents } from './merge';

export type Progress = (msg: string) => void;

/** Something that could not be read without preventing publication: summed up at the end of the collection. */
export interface Notice {
  /** The source, for example “GitHub acme”. */
  source: string;
  /** The repository or project, when the notice is about one. */
  repo?: string;
  /** What was being read: “commits”, “issues”… */
  step: string;
  reason: string;
  /** Leaves no figure out: an empty repository, a disabled feature, a name or an alias. */
  harmless?: boolean;
}
export type Warn = (n: Notice) => void;

/** A failure that stops the collection: it names the repository and what was being read. */
export class CollectError extends Error {}

/** Answers that mean “this repository has none or does not allow it” (feature disabled or no permission). */
export const UNAVAILABLE = [403, 404, 410, 451, 501];

export interface Step { source: string; repo?: string; step: string; warn?: Warn }

/**
 * Reads a resource. Without `fallback` it is essential: any failure stops the collection. With it, the answers in
 * `statuses` (never a rate limit or a server or network error) leave a notice and return `fallback`.
 */
export async function attempt<T>(at: Step, run: () => Promise<T>): Promise<T>;
export async function attempt<T, F>(at: Step, run: () => Promise<T>, fallback: F, statuses?: number[], denied?: () => void): Promise<T | F>;
export async function attempt<T, F>(at: Step, run: () => Promise<T>, fallback?: F, statuses: number[] = UNAVAILABLE, denied?: () => void): Promise<T | F> {
  try { return await run(); } catch (e) {
    if (e instanceof CollectError) throw e;
    if (fallback !== undefined && e instanceof HttpError && !e.limited && statuses.includes(e.status)) {
      at.warn?.({ source: at.source, ...(at.repo ? { repo: at.repo } : {}), step: at.step, reason: `empty, disabled or no permission (HTTP ${e.status})`, ...(e.status === 409 || e.status === 410 ? { harmless: true } : {}) });
      if (e.status === 401 || e.status === 403) denied?.();
      return fallback;
    }
    throw new CollectError(`Could not read “${at.step}” of ${at.repo ? `${at.repo} (${at.source})` : at.source}: ${(e as Error).message}. An incomplete Wrapped is not published.`, { cause: e });
  }
}

/** If no repository lets its commits be read, it is not a matter of one repository but of the credential. */
export function assertReadable(source: string, denied: number, total: number): void {
  if (total && denied >= total) throw new CollectError(`${source}: the credential cannot read the commits of any of the ${total} repositories. Check the permissions of the credential.`);
}

/** Notice that a limit of our own has left data unread. */
export const limitNotice = (at: Step, what: string): (() => void) => () =>
  at.warn?.({ source: at.source, ...(at.repo ? { repo: at.repo } : {}), step: at.step, reason: `the limit of ${what} was reached: what goes beyond it is not read` });

/** Most repositories per source when no other number is given. */
export const MAX_REPOS = 5000;
/** Repositories read at once. */
export const CONCURRENCY = 4;

/** Cuts the list of repositories to the maximum and names any left over. */
export function capRepos<T>(repos: T[], max: number, name: (r: T) => string, at: Step): T[] {
  if (repos.length > max) {
    const left = repos.slice(max).map(name);
    at.warn?.({ source: at.source, step: 'repositories', reason: `only ${max} are read; left out ${left.length}: ${left.slice(0, 10).join(', ')}${left.length > 10 ? '…' : ''}` });
  }
  return repos.slice(0, max);
}

/** Fixed order, with original repositories before their forks: a repeated commit counts in the original. */
export function upstreamFirst<T>(repos: T[], isFork: (r: T) => boolean, name: (r: T) => string): T[] {
  return [...repos].sort((a, b) => Number(isFork(a)) - Number(isFork(b)) || (name(a) < name(b) ? -1 : name(a) > name(b) ? 1 : 0));
}

/** Like `Promise.all` over `items`, `limit` at a time and the result in input order. On a failure it starts no more. */
export async function mapLimit<T, R>(items: readonly T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  let failed: { error: unknown } | undefined;
  const worker = async (): Promise<void> => {
    while (!failed && next < items.length) {
      const i = next++;
      try { out[i] = await fn(items[i] as T, i); } catch (error) { failed ??= { error }; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  if (failed) throw failed.error;
  return out;
}

/** What every collector receives from the general configuration. */
export interface CollectContext extends RequestOptions {
  visibility: 'public' | 'all';
  /** Only events from this ISO date (when `history: period`). */
  since?: string;
  /** E-mail or name in lower case → user, from `people` (platforms whose commits carry no user). */
  aliases?: Map<string, string>;
  env: Record<string, string | undefined>;
  onProgress?: Progress;
  maxRepos?: number;
  /** Receives what could not be read. */
  warn?: Warn;
  fetch?: Fetch;
}

/** Normalised result of a source: events by account key, visible names and authors without an account. */
export interface CollectResult {
  events: Map<string, PersonEvents>;
  names: Map<string, string>;
  unmatched: Map<string, number>;
}

export const emptyResult = (): CollectResult => ({ events: new Map(), names: new Map(), unmatched: new Map() });

/** Splits the events by account of a platform. */
export class Sink {
  readonly events = new Map<string, PersonEvents>();
  readonly names = new Map<string, string>();
  readonly unmatched = new Map<string, number>();
  constructor(private platform: string, private host: string | undefined, private estimated: boolean) {}
  key(login: string): string { return accountKey(this.platform, login, this.host); }
  get(login: string): PersonEvents {
    const k = this.key(login);
    let p = this.events.get(k);
    if (!p) { p = emptyEvents(); if (this.estimated) p.langsEstimated = true; this.events.set(k, p); }
    return p;
  }
  name(login: string, display?: string | null): void {
    const d = display?.trim();
    if (d && d !== login) this.names.set(this.key(login), d);
  }
  miss(who: string): void { this.unmatched.set(who, (this.unmatched.get(who) ?? 0) + 1); }
  /** Adds what was read in a repository; a commit already there (same account and sha) is not repeated. */
  absorb(part: Sink): void {
    for (const [k, v] of part.events) this.events.set(k, mergeEvents(this.events.get(k) ?? emptyEvents(), v));
    for (const [k, v] of part.names) this.names.set(k, v);
    for (const [k, n] of part.unmatched) this.unmatched.set(k, (this.unmatched.get(k) ?? 0) + n);
  }
  part(): Sink { return new Sink(this.platform, this.host, this.estimated); }
  result(): CollectResult { return { events: this.events, names: this.names, unmatched: this.unmatched }; }
}

/** Bytes per language turned into shares that add up to 1. */
export function shareOf(langs: Record<string, number>): Record<string, number> {
  const total = Object.values(langs).reduce((t, v) => t + v, 0);
  const out: Record<string, number> = {};
  if (!total) return out;
  for (const [k, v] of Object.entries(langs)) out[k] = v / total;
  return out;
}

/** Language of a file from its extension, or `undefined`. */
export function languageOfPath(path: string): string | undefined {
  const base = path.split('/').pop() ?? path;
  const ext = base.includes('.') ? (base.split('.').pop() ?? '').toLowerCase() : '';
  return LANGUAGE_BY_EXT[ext];
}

/** Lines added per language, exact, from the lines added to each file. */
export function langsFromFiles(files: { path: string; additions: number }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const f of files) {
    const lang = languageOfPath(f.path);
    if (lang && f.additions > 0) out[lang] = (out[lang] ?? 0) + f.additions;
  }
  return out;
}

/** Splits the lines added by a commit among the languages of its files (an estimate when there are no lines per file). */
export function langsFromPaths(paths: string[], additions: number): Record<string, number> {
  const langs = paths.map(languageOfPath).filter((l): l is string => !!l);
  const out: Record<string, number> = {};
  if (!langs.length || !additions) return out;
  const each = additions / langs.length;
  for (const l of langs) out[l] = (out[l] ?? 0) + each;
  for (const k of Object.keys(out)) out[k] = Math.round(out[k] as number);
  return out;
}

/** Lines added and deleted of a unified diff, per file. */
export function parseUnifiedDiff(diff: string): { path: string; additions: number; deletions: number }[] {
  const out: { path: string; additions: number; deletions: number }[] = [];
  let cur: { path: string; additions: number; deletions: number } | null = null;
  let inHunk = false;
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git ')) {
      const at = line.indexOf(' b/', 11);
      cur = { path: at < 0 ? line.slice(11) : line.slice(at + 3), additions: 0, deletions: 0 };
      out.push(cur);
      inHunk = false;
    } else if (line.startsWith('@@')) inHunk = true;
    else if (cur && inHunk) {
      if (line.startsWith('+')) cur.additions++;
      else if (line.startsWith('-')) cur.deletions++;
    }
  }
  return out;
}

export interface ClientOptions extends RequestOptions {
  /** Base address of the API, for example `https://git.example.com/api/v1`. */
  base: string;
  headers: Record<string, string>;
  fetch?: Fetch;
}

/** Checks that an absolute address coming from an answer (pagination) has the same origin as the API. */
export function sameOrigin(base: string, candidate: string): boolean {
  try { return new URL(candidate, base).origin === new URL(base).origin; } catch { return false; }
}

/** `http` address on local servers only: no token travels unencrypted over a network. */
export function assertSecureBase(base: string): void {
  const u = new URL(base);
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && isLoopbackHost(u.host))) throw new Error(`Only https is accepted (http on localhost only): ${u.origin}`);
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
      if (!sameOrigin(this.base, path)) throw new Error(`The API returned an address of another server (${new URL(path).origin}); it is not followed.`);
      return path;
    }
    return `${this.base}${path.startsWith('/') ? '' : '/'}${path}`;
  }
  headers(extra: Record<string, string> = {}): Record<string, string> { return { 'User-Agent': 'git-wrapped', ...this.o.headers, ...extra }; }
  async fetch(path: string, init: RequestInit = {}): Promise<Response> {
    return request(this.f, this.url(path), { ...init, headers: this.headers(init.headers as Record<string, string> | undefined) }, 3, this.ro);
  }
  async json<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await this.fetch(path, init);
    try { return (await res.json()) as T; } catch { throw new Error(`Invalid answer (not JSON) from ${new URL(this.url(path)).origin}${new URL(this.url(path)).pathname}`); }
  }
  post<T>(path: string, body: unknown): Promise<T> {
    return this.json<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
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

/**
 * Removes duplicates from a paginated list: if something changes while paging by date or page number, it may come in
 * two pages. The last read wins and the order of the first is kept. Without a key, an item is not compared.
 */
export function unique<T>(items: readonly T[], key: (item: T) => string | number | undefined): T[] {
  const seen = new Map<unknown, T>();
  for (const item of items) seen.set(key(item) ?? item, item);
  return [...seen.values()];
}

/** ISO 8601 to milliseconds to compare dates with and without a time zone. */
export const ms = (iso: string | null | undefined): number => (iso ? Date.parse(iso) : NaN);

/** True if the date falls before the `since` limit. */
export const before = (date: string | null | undefined, since?: string): boolean => !!since && !!date && ms(date) < ms(since);

export const iso = (v: string | number | Date | null | undefined): string => (v === null || v === undefined ? '' : new Date(v).toISOString());

/** Value of the `Authorization: Basic` header (UTF-8, without Buffer: it works in Node and in the browser). */
export function basicAuth(user: string, secret: string): string {
  let bin = '';
  for (const b of new TextEncoder().encode(`${user}:${secret}`)) bin += String.fromCharCode(b);
  return `Basic ${btoa(bin)}`;
}
