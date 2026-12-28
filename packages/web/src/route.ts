export type AdminTab = 'overview' | 'data' | 'studio' | 'signin' | 'sync';
export const ADMIN_TABS: readonly AdminTab[] = ['overview', 'data', 'studio', 'signin', 'sync'];

export type Route =
  | { name: 'root' }
  | { name: 'login' }
  | { name: 'home' }
  | { name: 'journey' }
  | { name: 'wrapped'; year: string | null; start: number }
  | { name: 'admin'; tab: AdminTab }
  | { name: 'demo'; role: 'person' | 'admin'; to?: string }
  | { name: 'link'; file: string; key: string };

const dec = (s: string): string | null => { try { return decodeURIComponent(s); } catch { return null; } };

/** Reads a location hash into a route. Anything unknown goes back to the root. */
export function parseRoute(hash: string): Route {
  const link = /^#u=([^&]+)&k=(.+)$/.exec(hash);
  if (link) {
    const file = dec(link[1] as string); const key = dec(link[2] as string);
    return file && key ? { name: 'link', file, key } : { name: 'login' };
  }
  const [path, query = ''] = hash.replace(/^#/, '').split('?');
  const seg = (path ?? '').split('/').filter(Boolean);
  switch (seg[0]) {
    case 'login': return { name: 'login' };
    case 'home': return { name: 'home' };
    case 'journey': return { name: 'journey' };
    case 'wrapped': {
      const year = seg[1] ? dec(seg[1]) : null;
      const s = Number(new URLSearchParams(query).get('s') ?? 0);
      return { name: 'wrapped', year: year && /^[\w. -]{1,40}$/.test(year) ? year : null, start: Number.isInteger(s) && s > 0 && s < 100 ? s : 0 };
    }
    case 'admin': {
      const tab = (ADMIN_TABS as readonly string[]).includes(seg[1] ?? '') ? (seg[1] as AdminTab) : 'overview';
      return { name: 'admin', tab };
    }
    case 'demo': {
      if (seg[1] !== 'person' && seg[1] !== 'admin') return { name: 'login' };
      // #/demo/admin/sync signs in as the demo administrator and goes straight to a screen (also used by the tests).
      const rest = seg.slice(2).join('/');
      return { name: 'demo', role: seg[1], ...(rest ? { to: `#/${seg[1] === 'admin' ? 'admin/' : ''}${rest}` } : {}) };
    }
    default: return { name: 'root' };
  }
}

export const hrefs = {
  login: '#/login',
  home: '#/home',
  journey: '#/journey',
  wrapped: (year: string, start = 0): string => `#/wrapped/${encodeURIComponent(year)}${start ? `?s=${start}` : ''}`,
  admin: (tab: AdminTab = 'overview'): string => `#/admin/${tab}`,
} as const;

export const needsSession = (r: Route): boolean => r.name === 'home' || r.name === 'journey' || r.name === 'wrapped' || r.name === 'admin';

/** Finds a personal link (#u=…&k=…) in whatever the visitor pasted: the whole address or only its end. */
export function extractLinkHash(input: string): string | null {
  const m = /#?(u=[\w%.~-]+&k=[\w%.~-]+)/.exec(input.trim());
  return m ? `#${m[1]}` : null;
}
