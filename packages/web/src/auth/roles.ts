import { PLATFORMS, defaultHostOf, isPlatformId, publicLogin } from '@git-wrapped/core';
import type { IndexRow, PublicConfig } from '../types';
import type { Role, Session } from './session';

const same = (a: string | undefined, b: string | undefined) => (a ?? '').toLowerCase() === (b ?? '').toLowerCase();
/** Forgejo and Codeberg accounts are Gitea accounts: the same person under any of the three names. */
const family = (p: string): string => (isPlatformId(p) ? PLATFORMS[p].family : p);
const defaultHost = (p: string) => defaultHostOf(p) || (p === 'gitlab' ? 'gitlab.com' : 'github.com');

/** `login` names a github.com account; `host/login` names an account of another platform on that host (gitlab.com/ana, codeberg.org/ana). */
export function isAdmin(admins: readonly string[] | undefined, s: Pick<Session, 'provider' | 'host' | 'login'>): boolean {
  if (!admins?.length) return false;
  return admins.some((a) => {
    const slash = a.lastIndexOf('/');
    if (slash < 0) return s.provider === 'github' && (!s.host || same(s.host, 'github.com')) && same(a, s.login);
    return s.provider !== 'github' && s.provider !== 'demo' && s.provider !== 'link' && same(a.slice(0, slash), s.host) && same(publicLogin(a.slice(slash + 1)), publicLogin(s.login));
  });
}

/** The roles a session may enter with. Demo visitors get exactly the role they chose; the person role is open to every other member. */
export function resolveRoles(cfg: Pick<PublicConfig, 'admins'> & Partial<Pick<PublicConfig, 'demoId' | 'encrypted'>>, s: Session): Role[] {
  // The demo administrator is like an owner who also has a Wrapped: both sides, as long as the demo has a person to show.
  if (s.provider === 'demo') return s.role === 'admin' ? (cfg.demoId ? ['person', 'admin'] : ['admin']) : s.role ? [s.role] : [];
  if (s.provider === 'link') return ['person'];
  const roles: Role[] = [];
  if (!s.denied) roles.push('person');
  // Azure DevOps sign-in names can be edited by their owner: on an encrypted instance only the key service (tid + oid) makes an administrator.
  if (s.access?.admin || (!(cfg.encrypted && s.provider === 'azure-devops') && isAdmin(cfg.admins, s))) roles.push('admin');
  return roles;
}

/** The index row that belongs to the signed-in account. The list is only used to find the file; it is never shown. */
export function findRow(rows: readonly IndexRow[], s: Pick<Session, 'provider' | 'host' | 'login'>): IndexRow | null {
  if (s.provider === 'demo' || s.provider === 'link') return null;
  const fam = family(s.provider);
  const host = s.host ?? defaultHost(s.provider);
  const hasAccounts = rows.some((r) => r.accounts?.length);
  // The data publishes no e-mail addresses: an account that is one (Azure DevOps) is listed by its local part.
  const mine = publicLogin(s.login);
  const found = rows.filter((r) => r.accounts?.some((a) => family(a.platform) === fam && same(publicLogin(a.login), mine) && same(a.host ?? defaultHost(a.platform), host)));
  // Two addresses with the same local part cannot be told apart: neither is shown.
  if (found.length) return found.length === 1 || mine === s.login ? (found[0] as IndexRow) : null;
  // Data built before the accounts field existed: match the first login (GitHub only, to avoid mixing platforms).
  if (!hasAccounts && s.provider === 'github') return rows.find((r) => same(r.login, s.login)) ?? null;
  return null;
}

export function demoSession(role: Role, now = Date.now(), ttl = 8 * 3600_000): Session {
  return { provider: 'demo', login: role === 'admin' ? 'demo-admin' : 'demo-user', name: role === 'admin' ? 'Demo' : 'Demo Persona', token: '', expiresAt: now + ttl, role };
}
