/**
 * What the service worker may keep. Pure functions, no browser objects, so the rules are tested one by one and the
 * worker (sw.ts) and the sign-out cleanup (purge.ts) read the same ones.
 *
 * The principle: only the static shell of the site (page, scripts, styles, fonts, icons) and its public configuration
 * are ever stored. Personal data, encrypted files, keys and anything sent with an Authorization header never are.
 */

export const CACHE_PREFIX = 'gw-';
export const CONFIG_PATH = 'data/config.json';
export const SHELL_PAGE = 'index.html';
export const OFFLINE_PAGE = 'offline.html';

/** How the worker answers a request. `bypass` means it does not touch it: the browser goes to the network as if there were no worker. */
export type Strategy = 'bypass' | 'navigate' | 'shell' | 'config';

export interface RequestFacts {
  method: string;
  /** Request mode: `navigate` for page loads. */
  mode?: string;
  url: string;
  /** The request carries an Authorization header. */
  authorization?: boolean;
}

/** The path of `url` relative to the worker's scope, or null when it is another origin or outside the scope. Query and hash are dropped. */
export function relativePath(url: string, scope: string): string | null {
  let u: URL; let s: URL;
  try { u = new URL(url); s = new URL(scope); } catch { return null; }
  if (u.origin !== s.origin) return null;
  const base = s.pathname.endsWith('/') ? s.pathname : `${s.pathname}/`;
  if (!u.pathname.startsWith(base)) return null;
  let rel: string;
  try { rel = decodeURIComponent(u.pathname.slice(base.length)); } catch { return null; }
  return rel === '' ? './' : rel;
}

/**
 * Anything that is not the public configuration or a static file of the shell is private: the people files (`data/people/*`),
 * the index and the summary, every encrypted file, and every call to a sign-in or key service. The check is deliberately wide:
 * a path that looks like one of these is never stored, even if it is also precached by mistake.
 */
export function isPrivatePath(rel: string): boolean {
  const p = rel.toLowerCase();
  if (p === CONFIG_PATH) return false;
  if (p.startsWith('data/') || p.includes('/data/')) return true;
  if (/\.(?:enc|json|ndjson|csv)$/.test(p)) return true;
  // Static files of the shell (hashed scripts, styles, fonts, images) are never private, whatever their name says.
  if (p.startsWith('assets/') || /\.(?:js|css|woff2?|png|svg|webp|ico|html|webmanifest)$/.test(p)) return false;
  // Anything else that looks like a sign-in or key endpoint.
  return /(?:^|[/_.-])(?:auth|oauth|token|tokens|key|keys|login|callback|session|api)(?:[/_.-]|$)/.test(p);
}

/** True when the URL's query holds something a sign-in leaves behind (`code`, `state`, `token`, `key`): such a URL is never stored. */
export function hasSecretQuery(url: string): boolean {
  try { return [...new URL(url).searchParams.keys()].some((k) => /^(?:code|state|token|access_token|id_token|key|k|u|session|password|secret)$/i.test(k)); } catch { return true; }
}

/** Decides what the worker does with a request. `precache` is the set of shell paths of this build, relative to the scope. */
export function strategyFor(req: RequestFacts, scope: string, precache: ReadonlySet<string>): Strategy {
  if (req.method.toUpperCase() !== 'GET') return 'bypass';
  if (req.authorization) return 'bypass';
  const rel = relativePath(req.url, scope);
  if (rel === null) return 'bypass';
  if (isPrivatePath(rel)) return 'bypass';
  if (rel === CONFIG_PATH) return 'config';
  if (req.mode === 'navigate') return 'navigate';
  if (precache.has(rel)) return 'shell';
  return 'bypass';
}

/** What a response must look like to be stored: a complete, successful, same-origin answer that did not ask not to be kept. */
export interface ResponseFacts { status: number; type: string; cacheControl?: string | null; vary?: string | null; setCookie?: boolean }
export function isStorable(res: ResponseFacts): boolean {
  if (res.status !== 200) return false; // no partial (206) or redirected-away answers, no errors
  if (res.type !== 'basic' && res.type !== 'default') return false; // no opaque or cross-origin responses
  if (res.setCookie) return false;
  if (/\b(?:no-store|private)\b/i.test(res.cacheControl ?? '')) return false;
  if ((res.vary ?? '').trim() === '*') return false;
  return true;
}

/** Short, stable identifier of a scope (FNV-1a of its path). Several sites can share one origin (a second site may live under /sub/), and each keeps its own caches. */
export function scopeId(scope: string): string {
  let path = '/';
  try { path = new URL(scope).pathname; } catch { /* keep the root */ }
  let h = 0x811c9dc5;
  for (let i = 0; i < path.length; i++) { h ^= path.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}
/** Name of the cache of one build of the site at one scope. */
export const cacheName = (version: string, scope: string): string => `${CACHE_PREFIX}${scopeId(scope)}-${version}`;
/** A cache of this site, at this scope, that belongs to another build: to be deleted when a new worker takes over. Other scopes are never touched. */
export const isStaleCache = (name: string, version: string, scope: string): boolean => name.startsWith(`${CACHE_PREFIX}${scopeId(scope)}-`) && name !== cacheName(version, scope);

/** The build description that the CLI writes into sw.js. */
export interface Build { version: string; files: string[] }
/** A defensive reading of the build: anything private in the list is dropped, so a bad build can never precache personal data. */
export function sanitizeBuild(b: unknown): Build {
  const o = (b && typeof b === 'object' ? b : {}) as Record<string, unknown>;
  const version = typeof o.version === 'string' && /^[\w.-]{1,64}$/.test(o.version) ? o.version : 'dev';
  const files = (Array.isArray(o.files) ? o.files : []).filter((f): f is string => typeof f === 'string' && !!f && !f.startsWith('/') && !f.includes('..') && !isPrivatePath(f));
  return { version, files };
}

/** Builds the key under which a navigation is answered: always the shell page, never the URL that was asked for. */
export const shellKey = (): string => SHELL_PAGE;

/** How a stored shell file is kept fresh once it has been served. */
export type Revalidation =
  | 'none' // hashed files never change under the same name
  | 'worker' // the page itself: a new version arrives as a new worker (so page and files always belong to one build)
  | 'refetch'; // icons, manifest, offline page: fetched again in the background and replaced
export function revalidation(rel: string): Revalidation {
  if (rel.startsWith('assets/')) return 'none';
  if (rel === SHELL_PAGE || rel === './') return 'worker';
  return 'refetch';
}

/**
 * A file must come from where it was asked, or from the folder when `index.html` is answered with a redirect to it. A redirect to anything
 * else (a sign-in page of the host, say) would put a page that is not the site's under the name of one of its files.
 */
export function landedWhereAsked(asked: string, final: string): boolean {
  if (!final || final === asked) return true;
  try {
    const a = new URL(asked); const f = new URL(final);
    return f.origin === a.origin && (f.pathname === a.pathname || (a.pathname.endsWith('/index.html') && f.pathname === a.pathname.slice(0, -'index.html'.length)));
  } catch { return false; }
}
