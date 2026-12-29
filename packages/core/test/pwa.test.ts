import { describe, expect, it } from 'vitest';
import { cacheName, hasSecretQuery, isPrivatePath, isStaleCache, isStorable, landedWhereAsked, relativePath, revalidation, sanitizeBuild, scopeId, strategyFor, type RequestFacts } from '../src/pwa';

const SCOPE = 'https://wrapped.example.org/';
const SHELL = new Set(['index.html', 'offline.html', 'manifest.webmanifest', 'icon-192.png', 'assets/index-AbC123.js', 'assets/index-AbC123.css', 'assets/inter-latin-Xy.woff2']);
const get = (url: string, extra: Partial<RequestFacts> = {}): RequestFacts => ({ method: 'GET', url, ...extra });
const s = (url: string, extra: Partial<RequestFacts> = {}, scope = SCOPE) => strategyFor(get(url, extra), scope, SHELL);

describe('rutas relativas al alcance', () => {
  it('resuelve dentro del alcance y descarta otros orígenes y otras rutas', () => {
    expect(relativePath('https://wrapped.example.org/assets/a.js?x=1#h', SCOPE)).toBe('assets/a.js');
    expect(relativePath('https://wrapped.example.org/', SCOPE)).toBe('./');
    expect(relativePath('https://evil.example.com/assets/a.js', SCOPE)).toBeNull();
    expect(relativePath('http://wrapped.example.org/assets/a.js', SCOPE)).toBeNull();
    expect(relativePath('https://wrapped.example.org:8443/a.js', SCOPE)).toBeNull();
    expect(relativePath('https://wrapped.example.org/team/a.js', 'https://wrapped.example.org/other/')).toBeNull();
    expect(relativePath('not a url', SCOPE)).toBeNull();
    expect(relativePath('https://wrapped.example.org/team/data/config.json', 'https://wrapped.example.org/team/')).toBe('data/config.json');
    expect(relativePath('https://wrapped.example.org/teamx/a.js', 'https://wrapped.example.org/team/')).toBeNull();
  });
});

describe('qué es privado', () => {
  it('los datos personales, los cifrados y los de acceso nunca se guardan', () => {
    for (const p of ['data/people/demo.json', 'data/people/ab12cd.enc', 'data/index.json', 'data/summary.json', 'x/data/people/a.json', 'keys.json', 'a.enc', 'DATA/People/X.JSON', 'auth/token', 'api/keys', 'oauth/callback', 'login', 'session-data'])
      expect(isPrivatePath(p), p).toBe(true);
  });
  it('el esqueleto estático y la configuración pública sí se guardan', () => {
    for (const p of ['index.html', 'offline.html', 'offline.js', 'manifest.webmanifest', 'icon-192.png', 'favicon.svg', 'assets/index-AbC123.js', 'assets/api-Q1w2.js', 'assets/auth-Q1w2.js', 'assets/inter-latin-Xy.woff2', 'data/config.json'])
      expect(isPrivatePath(p), p).toBe(false);
  });
  it('una dirección con restos de un inicio de sesión no es guardable', () => {
    expect(hasSecretQuery('https://x.org/?code=abc&state=def')).toBe(true);
    expect(hasSecretQuery('https://x.org/?access_token=abc')).toBe(true);
    expect(hasSecretQuery('https://x.org/?u=file&k=key')).toBe(true);
    expect(hasSecretQuery('https://x.org/assets/a.js?v=3')).toBe(false);
    expect(hasSecretQuery('nope')).toBe(true);
  });
});

describe('estrategia por petición', () => {
  it('el esqueleto se sirve de la caché y la configuración va primero a la red', () => {
    expect(s('https://wrapped.example.org/assets/index-AbC123.js')).toBe('shell');
    expect(s('https://wrapped.example.org/assets/inter-latin-Xy.woff2')).toBe('shell');
    expect(s('https://wrapped.example.org/icon-192.png')).toBe('shell');
    expect(s('https://wrapped.example.org/data/config.json')).toBe('config');
    expect(s('https://wrapped.example.org/data/config.json?t=1')).toBe('config');
  });
  it('las páginas se responden con el esqueleto, también si traen la dirección de vuelta de un inicio de sesión', () => {
    expect(s('https://wrapped.example.org/', { mode: 'navigate' })).toBe('navigate');
    expect(s('https://wrapped.example.org/?code=abc&state=def', { mode: 'navigate' })).toBe('navigate');
    expect(s('https://wrapped.example.org/#/home', { mode: 'navigate' })).toBe('navigate');
  });
  it('no toca los datos personales ni los cifrados', () => {
    for (const p of ['data/people/demo.json', 'data/people/ab12cd.enc', 'data/index.json', 'data/summary.json']) {
      expect(s(`https://wrapped.example.org/${p}`), p).toBe('bypass');
      expect(s(`https://wrapped.example.org/${p}`, { mode: 'navigate' }), p).toBe('bypass');
    }
  });
  it('no toca otros orígenes, otros métodos, peticiones con Authorization ni lo que no es del esqueleto', () => {
    expect(s('https://api.github.com/user')).toBe('bypass');
    expect(s('https://keys.example.org/access')).toBe('bypass');
    expect(s('https://wrapped.example.org/assets/index-AbC123.js', { method: 'POST' })).toBe('bypass');
    expect(s('https://wrapped.example.org/assets/index-AbC123.js', { authorization: true })).toBe('bypass');
    expect(s('https://wrapped.example.org/otra-cosa.png')).toBe('bypass');
    expect(s('https://wrapped.example.org/sw.js')).toBe('bypass');
  });
  it('funciona bajo una ruta (la demostración Team vive en /team/)', () => {
    const scope = 'https://wrapped.example.org/team/';
    expect(s('https://wrapped.example.org/team/assets/index-AbC123.js', {}, scope)).toBe('shell');
    expect(s('https://wrapped.example.org/team/data/config.json', {}, scope)).toBe('config');
    expect(s('https://wrapped.example.org/team/data/people/demo.json', {}, scope)).toBe('bypass');
    expect(s('https://wrapped.example.org/assets/index-AbC123.js', {}, scope)).toBe('bypass');
    expect(s('https://wrapped.example.org/team/', { mode: 'navigate' }, scope)).toBe('navigate');
  });
});

describe('respuestas que se pueden guardar', () => {
  it('solo las completas, del mismo origen y que no piden lo contrario', () => {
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

describe('versiones de la caché', () => {
  it('cada versión tiene su caché y las de otras versiones se limpian, sin tocar las de otro sitio del mismo origen', () => {
    const root = 'https://wrapped.example.org/'; const team = 'https://wrapped.example.org/team/';
    const a = cacheName('abc', root); const t = cacheName('abc', team);
    expect(a).toMatch(/^gw-[0-9a-z]+-abc$/);
    expect(a).not.toBe(t);
    expect(cacheName('abc', root)).toBe(a);
    expect(isStaleCache(cacheName('old', root), 'abc', root)).toBe(true);
    expect(isStaleCache(a, 'abc', root)).toBe(false);
    expect(isStaleCache(cacheName('old', team), 'abc', root)).toBe(false);
    expect(isStaleCache(cacheName('abc', team), 'abc', root)).toBe(false);
    expect(isStaleCache('otra-aplicacion', 'abc', root)).toBe(false);
    expect(scopeId(root)).toBe(scopeId('https://otro.example.org/'));
    expect(scopeId(team)).not.toBe(scopeId(root));
  });
  it('la descripción de la versión se lee con cuidado: lo privado, lo absoluto y lo que sale del sitio se descartan', () => {
    const b = sanitizeBuild({ version: 'a1b2c3', files: ['index.html', 'data/people/x.json', 'a.enc', '/etc/passwd', '../x.js', 'assets/a.js', 7] });
    expect(b).toEqual({ version: 'a1b2c3', files: ['index.html', 'assets/a.js'] });
    expect(sanitizeBuild(null)).toEqual({ version: 'dev', files: [] });
    expect(sanitizeBuild({ version: 'no válida!', files: 'x' })).toEqual({ version: 'dev', files: [] });
  });
  it('los archivos con nombre con hash no se vuelven a pedir; la página cambia con un worker nuevo', () => {
    expect(revalidation('assets/index-AbC123.js')).toBe('none');
    expect(revalidation('index.html')).toBe('worker');
    expect(revalidation('icon-192.png')).toBe('refetch');
    expect(revalidation('manifest.webmanifest')).toBe('refetch');
  });
});

describe('adónde llega lo que se pide', () => {
  it('un archivo debe llegar de donde se pidió; index.html puede redirigir a su carpeta y nada más', () => {
    const a = 'https://wrapped.example.org/assets/a.js';
    expect(landedWhereAsked(a, a)).toBe(true);
    expect(landedWhereAsked(a, '')).toBe(true);
    expect(landedWhereAsked(a, 'https://sso.example.org/login?next=x')).toBe(false);
    expect(landedWhereAsked(a, 'https://wrapped.example.org/login')).toBe(false);
    expect(landedWhereAsked('https://wrapped.example.org/team/index.html', 'https://wrapped.example.org/team/')).toBe(true);
    expect(landedWhereAsked('https://wrapped.example.org/team/index.html', 'https://wrapped.example.org/login')).toBe(false);
    expect(landedWhereAsked('nope', 'also nope')).toBe(false);
  });
});
