/**
 * Service worker of the site. Built on its own (build/build-sw.ts) as a plain script, and completed by the CLI, which replaces the
 * placeholder below with the files of the build and a version derived from their content.
 *
 *  - It stores the static shell only (page, scripts, styles, fonts, icons, offline page) and the public configuration.
 *  - It never answers or stores personal data, encrypted files, key or sign-in calls, other origins or requests with an Authorization header
 *    (see rules.ts: those requests are left to the browser as if there were no worker).
 *  - A new version waits until the visitor accepts it; nothing reloads by itself.
 */
import {
  CONFIG_PATH,
  OFFLINE_PAGE,
  SHELL_PAGE,
  cacheName,
  isStaleCache,
  isStorable,
  landedWhereAsked,
  relativePath,
  revalidation,
  sanitizeBuild,
  strategyFor,
  type Build,
  type ResponseFacts,
} from '@git-wrapped/core/pwa';

interface Ext extends Event {
  waitUntil(p: Promise<unknown>): void;
}
interface FetchEvt extends Ext {
  request: Request;
  respondWith(r: Promise<Response> | Response): void;
}
interface MsgEvt extends Ext {
  data: unknown;
}
interface Worker {
  registration: { scope: string; update(): Promise<unknown> };
  clients: { claim(): Promise<void> };
  skipWaiting(): Promise<void>;
  addEventListener(type: 'install' | 'activate', f: (e: Ext) => void): void;
  addEventListener(type: 'fetch', f: (e: FetchEvt) => void): void;
  addEventListener(type: 'message', f: (e: MsgEvt) => void): void;
}
const sw = self as unknown as Worker;

/** Replaced by the CLI with the JSON of the build. Left as is (development), the worker has nothing to keep. */
const RAW = '__GW_BUILD__';
function readBuild(): Build {
  try {
    return sanitizeBuild(JSON.parse(RAW));
  } catch {
    return { version: 'dev', files: [] };
  }
}
const BUILD = readBuild();
const NAME = cacheName(BUILD.version, sw.registration.scope);
const SCOPE = sw.registration.scope;
const FILES = new Set(BUILD.files);
const abs = (rel: string): string => new URL(rel === './' ? SHELL_PAGE : rel, SCOPE).href;
/** Time the network has before the stored copy of the configuration is used instead. */
const CONFIG_WAIT_MS = 4000;

const facts = (r: Response): ResponseFacts => ({
  status: r.status,
  type: r.type,
  cacheControl: r.headers.get('cache-control'),
  vary: r.headers.get('vary'),
  setCookie: r.headers.has('set-cookie'),
});

/** A response that went through a redirect cannot answer a navigation: it is rebuilt without the flag. */
async function plain(r: Response): Promise<Response> {
  if (!r.redirected) return r;
  return new Response(await r.blob(), { status: r.status, statusText: r.statusText, headers: r.headers });
}

async function precache(): Promise<void> {
  const cache = await caches.open(NAME);
  // All or nothing: if one file fails, this version is not installed and the previous one keeps working.
  await Promise.all(
    BUILD.files.map(async (rel) => {
      const res = await fetch(abs(rel), { cache: 'reload' });
      if (!isStorable(facts(res)) || !landedWhereAsked(abs(rel), res.url))
        throw new Error(`no se puede guardar ${rel}`);
      await cache.put(abs(rel), await plain(res));
    }),
  );
}

async function clean(): Promise<void> {
  const names = await caches.keys();
  await Promise.all(names.filter((n) => isStaleCache(n, BUILD.version, SCOPE)).map((n) => caches.delete(n)));
}

const offlinePage = async (cache: Cache): Promise<Response> =>
  (await cache.match(abs(OFFLINE_PAGE))) ??
  new Response('Offline', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });

/** Page loads: always the stored shell (the route lives in the hash), the stored copy first. The address that was asked for is never stored. */
async function navigate(e: FetchEvt): Promise<Response> {
  const cache = await caches.open(NAME);
  const hit = await cache.match(abs(SHELL_PAGE));
  if (hit) {
    e.waitUntil(sw.registration.update().catch(() => undefined));
    return hit;
  }
  try {
    const res = await fetch(abs(SHELL_PAGE), { cache: 'no-cache' });
    if (res.ok && landedWhereAsked(abs(SHELL_PAGE), res.url)) return await plain(res);
  } catch {
    /* offline */
  }
  return offlinePage(cache);
}

/** Stored first, and the network refreshes it for next time. */
async function shell(e: FetchEvt, rel: string): Promise<Response> {
  const cache = await caches.open(NAME);
  const hit = await cache.match(abs(rel));
  const mode = revalidation(rel);
  const refresh = async (): Promise<Response | null> => {
    try {
      const res = await fetch(abs(rel), { cache: 'no-cache' });
      if (!isStorable(facts(res)) || !landedWhereAsked(abs(rel), res.url)) return null;
      await cache.put(abs(rel), res.clone());
      return res;
    } catch {
      return null;
    }
  };
  if (hit) {
    if (mode === 'refetch') e.waitUntil(refresh());
    return hit;
  }
  return (await refresh()) ?? Response.error();
}

/** Network first, the stored copy when there is no network (or it is too slow). The configuration is public. */
async function config(e: FetchEvt): Promise<Response> {
  const cache = await caches.open(NAME);
  const key = abs(CONFIG_PATH);
  const fromNetwork = fetch(e.request).then(async (res) => {
    if (isStorable(facts(res)) && landedWhereAsked(key, res.url)) await cache.put(key, res.clone());
    return res;
  });
  const saved = await cache.match(key);
  if (!saved) return fromNetwork;
  const late = new Promise<Response>((resolve) => setTimeout(() => resolve(saved), CONFIG_WAIT_MS));
  try {
    const res = await Promise.race([fromNetwork, late]);
    return res.ok ? res : saved;
  } catch {
    return saved;
  }
}

sw.addEventListener('install', (e) => e.waitUntil(precache()));
sw.addEventListener('activate', (e) => e.waitUntil(clean().then(() => sw.clients.claim())));
sw.addEventListener('message', (e) => {
  const d = e.data as { type?: unknown } | null;
  if (d && d.type === 'SKIP_WAITING') e.waitUntil(sw.skipWaiting());
});
sw.addEventListener('fetch', (e) => {
  const r = e.request;
  const s = strategyFor(
    { method: r.method, mode: r.mode, url: r.url, authorization: r.headers.has('authorization') },
    SCOPE,
    FILES,
  );
  if (s === 'bypass') return;
  if (s === 'navigate') e.respondWith(navigate(e));
  else if (s === 'config') e.respondWith(config(e));
  else {
    const rel = relativePath(r.url, SCOPE);
    if (rel === null) return;
    e.respondWith(shell(e, rel));
  }
});
