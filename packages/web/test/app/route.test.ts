import { describe, expect, it } from 'vitest';
import { extractLinkHash, hrefs, parseRoute, routeAccess } from '../../src/app/route';

describe('deep links', () => {
  it('reads the routes of the app', () => {
    expect(parseRoute('')).toEqual({ name: 'root' });
    expect(parseRoute('#/')).toEqual({ name: 'root' });
    expect(parseRoute('#/home')).toEqual({ name: 'home' });
    expect(parseRoute('#/wrapped/2025')).toEqual({ name: 'wrapped', year: '2025', start: 0 });
    expect(parseRoute('#/wrapped/2025?s=4')).toEqual({ name: 'wrapped', year: '2025', start: 4 });
    expect(parseRoute('#/demo/person')).toEqual({ name: 'demo', role: 'person' });
    expect(parseRoute('#/demo/x')).toEqual({ name: 'login' });
  });
  it('reads the pages of the administration area', () => {
    expect(parseRoute('#/admin')).toEqual({ name: 'admin', page: 'dashboard', sub: null });
    expect(parseRoute('#/admin/sync')).toEqual({ name: 'admin', page: 'sync', sub: null });
    expect(parseRoute('#/admin/people/new')).toEqual({ name: 'admin', page: 'people', sub: 'new' });
    expect(parseRoute('#/admin/studio/badge%3Anight')).toEqual({ name: 'admin', page: 'studio', sub: 'badge:night' });
    expect(parseRoute('#/admin/overview')).toEqual({ name: 'admin', page: 'dashboard', sub: null });
    expect(parseRoute('#/admin/nope')).toEqual({ name: 'admin', page: 'dashboard', sub: null });
    expect(parseRoute('#/admin/people/<script>')).toEqual({ name: 'admin', page: 'people', sub: null });
  });
  it('keeps the old personal link', () =>
    expect(parseRoute('#u=abc_1&k=Key-2')).toEqual({ name: 'link', file: 'abc_1', key: 'Key-2' }));
  it('refuses odd years and builds addresses back', () => {
    expect(parseRoute('#/wrapped/<script>')).toMatchObject({ year: null });
    expect(parseRoute(hrefs.wrapped('2024', 3))).toEqual({ name: 'wrapped', year: '2024', start: 3 });
    expect(parseRoute(hrefs.admin('signin'))).toEqual({ name: 'admin', page: 'signin', sub: null });
    expect(parseRoute(hrefs.admin('people', 'ana-1'))).toEqual({ name: 'admin', page: 'people', sub: 'ana-1' });
    expect(hrefs.admin()).toBe('#/admin');
  });
  it('finds a personal link inside a pasted address', () => {
    expect(extractLinkHash('https://x.test/wrapped/#u=abc&k=def')).toBe('#u=abc&k=def');
    expect(extractLinkHash('u=abc&k=def')).toBe('#u=abc&k=def');
    expect(extractLinkHash('hello')).toBeNull();
  });
});

describe('demo deep links', () => {
  it('can go straight to a screen', () => {
    expect(parseRoute('#/demo/admin/sync')).toEqual({ name: 'demo', role: 'admin', to: '#/admin/sync' });
    expect(parseRoute('#/demo/person/wrapped/2025')).toEqual({ name: 'demo', role: 'person', to: '#/wrapped/2025' });
  });
});

describe('who may open what', () => {
  const adminPages = [
    '#/admin',
    '#/admin/people',
    '#/admin/people/new',
    '#/admin/data',
    '#/admin/settings',
    '#/admin/studio',
    '#/admin/signin',
    '#/admin/sync',
    '#/admin/changes',
    '#/admin/overview',
  ];
  it('a person never reaches any page of the administration', () => {
    for (const h of adminPages)
      expect(routeAccess(parseRoute(h), ['person']), h).toEqual({ ok: false, to: hrefs.home });
    for (const h of adminPages) expect(routeAccess(parseRoute(h), []), h).toEqual({ ok: false, to: hrefs.login });
  });
  it('an administrator without a Wrapped is sent to the dashboard from the personal screens', () => {
    for (const h of ['#/home', '#/journey', '#/wrapped/2025'])
      expect(routeAccess(parseRoute(h), ['admin']), h).toEqual({ ok: false, to: '#/admin' });
  });
  it('an administrator with a Wrapped may open both sides', () => {
    for (const h of [...adminPages, '#/home', '#/journey', '#/wrapped/2025'])
      expect(routeAccess(parseRoute(h), ['person', 'admin']), h).toEqual({ ok: true });
  });
});
