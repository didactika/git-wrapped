import type { Draft } from '../auth/draft';

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const host = (h: string) => h.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '');

/** The sign-in providers of an `auth` section as written in the configuration file (snake case, with the older short forms), hidden ones included. */
export function draftsFromRaw(auth: unknown): Draft[] {
  if (!auth || typeof auth !== 'object') return [];
  const a = auth as Record<string, unknown>;
  const out: { d: Draft; order: number; i: number }[] = [];
  const push = (d: Draft, order: number | undefined) => out.push({ d, order: order ?? out.length, i: out.length });
  const gh = a.github as Record<string, unknown> | undefined;
  if (gh && typeof gh === 'object') push({ type: 'github', label: '', host: '', clientId: str(gh.client_id), proxy: str(gh.proxy), visible: true }, undefined);
  if (Array.isArray(a.gitlab)) for (const g of a.gitlab as Record<string, unknown>[]) push({ type: 'gitlab', label: '', host: host(str(g?.host)), clientId: str(g?.client_id), proxy: '', visible: true }, undefined);
  if (Array.isArray(a.providers)) {
    for (const p of a.providers as Record<string, unknown>[]) {
      const type = p?.type === 'gitlab' ? 'gitlab' : 'github';
      push({ type, label: str(p?.label), host: type === 'gitlab' ? host(str(p?.host) || 'gitlab.com') : '', clientId: str(p?.client_id), proxy: type === 'github' ? str(p?.proxy) : '', visible: p?.visible !== false }, typeof p?.order === 'number' ? p.order : undefined);
    }
  }
  return out.sort((x, y) => x.order - y.order || x.i - y.i).map((x) => x.d);
}

/** The address of the sign-in service kept by the configuration, if any. */
export const keyProxyOf = (auth: unknown): string | undefined => { const v = auth && typeof auth === 'object' ? (auth as Record<string, unknown>).key_proxy : undefined; return typeof v === 'string' && v ? v : undefined; };

const GITHUB_LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const GITLAB_ADMIN = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?\/[A-Za-z0-9_][A-Za-z0-9_.-]{0,199}$/i;
/** An administrator is written as `login` (GitHub) or `host/login` (GitLab). */
export const validAdmin = (s: string): boolean => GITHUB_LOGIN.test(s) || GITLAB_ADMIN.test(s);
export const sameAdmin = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();
