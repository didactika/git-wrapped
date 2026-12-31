import { describe, expect, it } from 'vitest';
import {
  cacheName,
  hasSecretQuery,
  isPrivatePath,
  isStaleCache,
  isStorable,
  landedWhereAsked,
  relativePath,
  revalidation,
  sanitizeBuild,
  scopeId,
  strategyFor,
} from '../../src/pwa/pwa';
import type { RequestFacts } from '../../src/pwa/pwa.types';

const SCOPE = 'https://wrapped.example.org/';
const SHELL = new Set([
  'index.html',
  'offline.html',
  'manifest.webmanifest',
  'icon-192.png',
  'assets/index-AbC123.js',
  'assets/index-AbC123.css',
  'assets/inter-latin-Xy.woff2',
]);
const get = (url: string, extra: Partial<RequestFacts> = {}): RequestFacts => ({ method: 'GET', url, ...extra });
const s = (url: string, extra: Partial<RequestFacts> = {}, scope = SCOPE) => strategyFor(get(url, extra), scope, SHELL);

describe('paths relative to the scope', () => {
  it('resolves within the scope and discards other origins and paths', () => {
    expect(relativePath('https://wrapped.example.org/assets/a.js?x=1#h', SCOPE)).toBe('assets/a.js');
    expect(relativePath('https://wrapped.example.org/', SCOPE)).toBe('./');
    expect(relativePath('https://evil.example.com/assets/a.js', SCOPE)).toBeNull();
    expect(relativePath('http://wrapped.example.org/assets/a.js', SCOPE)).toBeNull();
    expect(relativePath('https://wrapped.example.org:8443/a.js', SCOPE)).toBeNull();
    expect(relativePath('https://wrapped.example.org/sub/a.js', 'https://wrapped.example.org/other/')).toBeNull();
    expect(relativePath('not a url', SCOPE)).toBeNull();
    expect(relativePath('https://wrapped.example.org/sub/data/config.json', 'https://wrapped.example.org/sub/')).toBe(
      'data/config.json',
    );
    expect(relativePath('https://wrapped.example.org/subx/a.js', 'https://wrapped.example.org/sub/')).toBeNull();
  });
});

describe('what is private', () => {
  it('personal, encrypted and sign-in data are never stored', () => {
    for (const p of [
      'data/people/demo.json',
      'data/people/ab12cd.enc',
      'data/index.json',
      'data/summary.json',
      'x/data/people/a.json',
      'keys.json',
      'a.enc',
      'DATA/People/X.JSON',
      'auth/token',
      'api/keys',
      'oauth/callback',
      'login',
      'session-data',
    ])
      expect(isPrivatePath(p), p).toBe(true);
  });
  it('the static shell and the public configuration are stored', () => {
    for (const p of [
      'index.html',
      'offline.html',
      'offline.js',
      'manifest.webmanifest',
      'icon-192.png',
      'favicon.svg',
      'assets/index-AbC123.js',
      'assets/api-Q1w2.js',
      'assets/auth-Q1w2.js',
      'assets/inter-latin-Xy.woff2',
      'data/config.json',
    ])
      expect(isPrivatePath(p), p).toBe(false);
  });
  it('an address with leftovers of a sign-in cannot be stored', () => {
    expect(hasSecretQuery('https://x.org/?code=abc&state=def')).toBe(true);
    expect(hasSecretQuery('https://x.org/?access_token=abc')).toBe(true);
    expect(hasSecretQuery('https://x.org/?u=file&k=key')).toBe(true);
    expect(hasSecretQuery('https://x.org/assets/a.js?v=3')).toBe(false);
    expect(hasSecretQuery('nope')).toBe(true);
  });
});

describe('strategy per request', () => {
  it('the shell is served from the cache and the configuration goes to the network first', () => {
    expect(s('https://wrapped.example.org/assets/index-AbC123.js')).toBe('shell');
    expect(s('https://wrapped.example.org/assets/inter-latin-Xy.woff2')).toBe('shell');
    expect(s('https://wrapped.example.org/icon-192.png')).toBe('shell');
    expect(s('https://wrapped.example.org/data/config.json')).toBe('config');
    expect(s('https://wrapped.example.org/data/config.json?t=1')).toBe('config');
  });
  it('pages are answered with the shell, also when they carry the return address of a sign-in', () => {
    expect(s('https://wrapped.example.org/', { mode: 'navigate' })).toBe('navigate');
    expect(s('https://wrapped.example.org/?code=abc&state=def', { mode: 'navigate' })).toBe('navigate');
    expect(s('https://wrapped.example.org/#/home', { mode: 'navigate' })).toBe('navigate');
  });
  it('does not touch personal or encrypted data', () => {
    for (const p of ['data/people/demo.json', 'data/people/ab12cd.enc', 'data/index.json', 'data/summary.json']) {
      expect(s(`https://wrapped.example.org/${p}`), p).toBe('bypass');
      expect(s(`https://wrapped.example.org/${p}`, { mode: 'navigate' }), p).toBe('bypass');
    }
  });
  it('does not touch other origins, other methods, requests with Authorization or what is not of the shell', () => {
    expect(s('https://api.github.com/user')).toBe('bypass');
    expect(s('https://keys.example.org/access')).toBe('bypass');
    expect(s('https://wrapped.example.org/assets/index-AbC123.js', { method: 'POST' })).toBe('bypass');
    expect(s('https://wrapped.example.org/assets/index-AbC123.js', { authorization: true })).toBe('bypass');
    expect(s('https://wrapped.example.org/otra-cosa.png')).toBe('bypass');
    expect(s('https://wrapped.example.org/sw.js')).toBe('bypass');
  });
  it('works under a path (a site at /sub/)', () => {
    const scope = 'https://wrapped.example.org/sub/';
    expect(s('https://wrapped.example.org/sub/assets/index-AbC123.js', {}, scope)).toBe('shell');
    expect(s('https://wrapped.example.org/sub/data/config.json', {}, scope)).toBe('config');
    expect(s('https://wrapped.example.org/sub/data/people/demo.json', {}, scope)).toBe('bypass');
    expect(s('https://wrapped.example.org/assets/index-AbC123.js', {}, scope)).toBe('bypass');
    expect(s('https://wrapped.example.org/sub/', { mode: 'navigate' }, scope)).toBe('navigate');
  });
});

describe('answers that can be stored', () => {
  it('only complete ones, of the same origin and that do not ask otherwise', () => {
    expect(isStorable({ status: 200, type: 'basic' })).toBe(true);
    expect(isStorable({ status: 200, type: 'basic', cacheControl: 'max-age=3600, public' })).toBe(true);
    expect(isStorable({ status: 206, type: 'basic' })).toBe(false);
    expect(isStorable({ status: 404, type: 'basic' })).toBe(false);
    expect(isStorable({ status: 200, type: 'opaque' })).toBe(false);
    expect(isStorable({ status: 200, type: 'cors' })).toBe(false);
    expect(isStorable({ status: 200, type: 'basic', cacheControl: 'no-store' })).toBe(false);
    expect(isStorable({ status: 200, type: 'basic', cacheControl: 'private, max-age=0' })).toBe(false);
    expect(isStorable({ status: 200, type: 'basic', setCookie: true })).toBe(false);
    expect(isStorable({ status: 200, type: 'basic', vary: '*' })).toBe(false);
  });
});

describe('cache versions', () => {
  it('every version has its cache and those of other versions are cleared, without touching those of another site of the same origin', () => {
    const root = 'https://wrapped.example.org/';
    const sub = 'https://wrapped.example.org/sub/';
    const a = cacheName('abc', root);
    const t = cacheName('abc', sub);
    expect(a).toMatch(/^gw-[0-9a-z]+-abc$/);
    expect(a).not.toBe(t);
    expect(cacheName('abc', root)).toBe(a);
    expect(isStaleCache(cacheName('old', root), 'abc', root)).toBe(true);
    expect(isStaleCache(a, 'abc', root)).toBe(false);
    expect(isStaleCache(cacheName('old', sub), 'abc', root)).toBe(false);
    expect(isStaleCache(cacheName('abc', sub), 'abc', root)).toBe(false);
    expect(isStaleCache('otra-aplicacion', 'abc', root)).toBe(false);
    expect(scopeId(root)).toBe(scopeId('https://otro.example.org/'));
    expect(scopeId(sub)).not.toBe(scopeId(root));
  });
  it('the version description is read with care: what is private, absolute or leaves the site is dropped', () => {
    const b = sanitizeBuild({
      version: 'a1b2c3',
      files: ['index.html', 'data/people/x.json', 'a.enc', '/etc/passwd', '../x.js', 'assets/a.js', 7],
    });
    expect(b).toEqual({ version: 'a1b2c3', files: ['index.html', 'assets/a.js'] });
    expect(sanitizeBuild(null)).toEqual({ version: 'dev', files: [] });
    expect(sanitizeBuild({ version: 'not valid!', files: 'x' })).toEqual({ version: 'dev', files: [] });
  });
  it('files with a hashed name are not asked for again; the page changes with a new worker', () => {
    expect(revalidation('assets/index-AbC123.js')).toBe('none');
    expect(revalidation('index.html')).toBe('worker');
    expect(revalidation('icon-192.png')).toBe('refetch');
    expect(revalidation('manifest.webmanifest')).toBe('refetch');
  });
});

describe('where what is asked for arrives from', () => {
  it('a file must arrive from where it was asked; index.html may redirect to its folder and nothing else', () => {
    const a = 'https://wrapped.example.org/assets/a.js';
    expect(landedWhereAsked(a, a)).toBe(true);
    expect(landedWhereAsked(a, '')).toBe(true);
    expect(landedWhereAsked(a, 'https://sso.example.org/login?next=x')).toBe(false);
    expect(landedWhereAsked(a, 'https://wrapped.example.org/login')).toBe(false);
    expect(landedWhereAsked('https://wrapped.example.org/sub/index.html', 'https://wrapped.example.org/sub/')).toBe(
      true,
    );
    expect(landedWhereAsked('https://wrapped.example.org/sub/index.html', 'https://wrapped.example.org/login')).toBe(
      false,
    );
    expect(landedWhereAsked('nope', 'also nope')).toBe(false);
  });
});
