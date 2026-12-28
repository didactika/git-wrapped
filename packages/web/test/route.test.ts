import { describe, expect, it } from 'vitest';
import { extractLinkHash, hrefs, parseRoute } from '../src/route';

describe('deep links', () => {
  it('reads the routes of the app', () => {
    expect(parseRoute('')).toEqual({ name: 'root' }); expect(parseRoute('#/')).toEqual({ name: 'root' });
    expect(parseRoute('#/home')).toEqual({ name: 'home' });
    expect(parseRoute('#/wrapped/2025')).toEqual({ name: 'wrapped', year: '2025', start: 0 });
    expect(parseRoute('#/wrapped/2025?s=4')).toEqual({ name: 'wrapped', year: '2025', start: 4 });
    expect(parseRoute('#/admin/sync')).toEqual({ name: 'admin', tab: 'sync' });
    expect(parseRoute('#/admin/nope')).toEqual({ name: 'admin', tab: 'overview' });
    expect(parseRoute('#/demo/person')).toEqual({ name: 'demo', role: 'person' }); expect(parseRoute('#/demo/x')).toEqual({ name: 'login' });
  });
  it('keeps the old personal link', () => expect(parseRoute('#u=abc_1&k=Key-2')).toEqual({ name: 'link', file: 'abc_1', key: 'Key-2' }));
  it('refuses odd years and builds addresses back', () => {
    expect(parseRoute('#/wrapped/<script>')).toMatchObject({ year: null });
    expect(parseRoute(hrefs.wrapped('2024', 3))).toEqual({ name: 'wrapped', year: '2024', start: 3 });
    expect(parseRoute(hrefs.admin('signin'))).toEqual({ name: 'admin', tab: 'signin' });
  });
  it('finds a personal link inside a pasted address', () => {
    expect(extractLinkHash('https://x.test/wrapped/#u=abc&k=def')).toBe('#u=abc&k=def');
    expect(extractLinkHash('u=abc&k=def')).toBe('#u=abc&k=def'); expect(extractLinkHash('hello')).toBeNull();
  });
});

describe('demo deep links', () => {
  it('can go straight to a screen', async () => {
    const { parseRoute } = await import('../src/route');
    expect(parseRoute('#/demo/admin/sync')).toEqual({ name: 'demo', role: 'admin', to: '#/admin/sync' });
    expect(parseRoute('#/demo/person/wrapped/2025')).toEqual({ name: 'demo', role: 'person', to: '#/wrapped/2025' });
  });
});
