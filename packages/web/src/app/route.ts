/** The pages of the administration area. Each one has its own address: #/admin/<page>. */
export const ADMIN_PAGES = [
  'dashboard',
  'people',
  'data',
  'years',
  'settings',
  'studio',
  'signin',
  'sync',
  'changes',
] as const;
export type AdminPage = (typeof ADMIN_PAGES)[number];
/** Kept so that the older screens that import the name keep compiling. */
export type AdminTab = AdminPage;

export type Route =
  | { name: 'root' }
  | { name: 'login' }
  | { name: 'home' }
  | { name: 'journey' }
  | { name: 'wrapped'; year: string | null; start: number }
  | { name: 'admin'; page: AdminPage; sub: string | null }
  | { name: 'demo'; role: 'person' | 'admin'; to?: string }
  | { name: 'link'; file: string; key: string };

const dec = (s: string): string | null => {
  try {
    return decodeURIComponent(s);
  } catch {
    return null;
  }
};
/** Addresses of the administration area from before the pages were separated. */
const LEGACY: Record<string, AdminPage> = { overview: 'dashboard' };

/** Reads a location hash into a route. Anything unknown goes back to the root. */
export function parseRoute(hash: string): Route {
  const link = /^#u=([^&]+)&k=(.+)$/.exec(hash);
  if (link) {
    const file = dec(link[1] as string);
    const key = dec(link[2] as string);
    return file && key ? { name: 'link', file, key } : { name: 'login' };
  }
  const [path, query = ''] = hash.replace(/^#/, '').split('?');
  const seg = (path ?? '').split('/').filter(Boolean);
  switch (seg[0]) {
    case 'login':
      return { name: 'login' };
    case 'home':
      return { name: 'home' };
    case 'journey':
      return { name: 'journey' };
    case 'wrapped': {
      const year = seg[1] ? dec(seg[1]) : null;
      const s = Number(new URLSearchParams(query).get('s') ?? 0);
      return {
        name: 'wrapped',
        year: year && /^[\w. -]{1,40}$/.test(year) ? year : null,
        start: Number.isInteger(s) && s > 0 && s < 100 ? s : 0,
      };
    }
    case 'admin': {
      const first = seg[1] ?? '';
      const page: AdminPage = (ADMIN_PAGES as readonly string[]).includes(first)
        ? (first as AdminPage)
        : (LEGACY[first] ?? 'dashboard');
      const sub = seg[2] ? dec(seg.slice(2).join('/')) : null;
      return { name: 'admin', page, sub: sub && /^[\w. :@/-]{1,120}$/.test(sub) ? sub : null };
    }
    case 'demo': {
      if (seg[1] !== 'person' && seg[1] !== 'admin') return { name: 'login' };
      // #/demo/admin/sync signs in as the demo administrator and goes straight to a screen (also used by the tests).
      const rest = seg.slice(2).join('/');
      return { name: 'demo', role: seg[1], ...(rest ? { to: `#/${seg[1] === 'admin' ? 'admin/' : ''}${rest}` } : {}) };
    }
    default:
      return { name: 'root' };
  }
}

export const hrefs = {
  login: '#/login',
  home: '#/home',
  journey: '#/journey',
  wrapped: (year: string, start = 0): string => `#/wrapped/${encodeURIComponent(year)}${start ? `?s=${start}` : ''}`,
  admin: (page: AdminPage = 'dashboard', sub?: string | null): string =>
    `#/admin${page === 'dashboard' && !sub ? '' : `/${page}`}${sub ? `/${encodeURIComponent(sub)}` : ''}`,
} as const;

export const needsSession = (r: Route): boolean =>
  r.name === 'home' || r.name === 'journey' || r.name === 'wrapped' || r.name === 'admin';

export type Access = { ok: true } | { ok: false; to: string };
/**
 * What a signed-in visitor may open. Administration is only for administrators and the personal screens only for people
 * who have a Wrapped; whoever asks for something else is sent to the screen their roles allow, never shown the other one.
 */
export function routeAccess(r: Route, roles: readonly ('person' | 'admin')[]): Access {
  const person = roles.includes('person');
  const admin = roles.includes('admin');
  if (r.name === 'admin') return admin ? { ok: true } : { ok: false, to: person ? hrefs.home : hrefs.login };
  if (r.name === 'home' || r.name === 'journey' || r.name === 'wrapped')
    return person ? { ok: true } : { ok: false, to: admin ? hrefs.admin() : hrefs.login };
  return { ok: true };
}

/** Finds a personal link (#u=…&k=…) in whatever the visitor pasted: the whole address or only its end. */
export function extractLinkHash(input: string): string | null {
  const m = /#?(u=[\w%.~-]+&k=[\w%.~-]+)/.exec(input.trim());
  return m ? `#${m[1]}` : null;
}
