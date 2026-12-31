import { PLATFORMS, defaultHostOf, isPlatformId, publicLogin } from '@git-wrapped/core';
import type { IndexRow, PublicConfig } from '../../data/site.types';
import type { Role, Session } from './session.types';
import type { LinkRead } from './roles.types';

const same = (a: string | undefined, b: string | undefined) => (a ?? '').toLowerCase() === (b ?? '').toLowerCase();
/** Forgejo and Codeberg accounts are Gitea accounts: the same person under any of the three names. */
const family = (p: string): string => (isPlatformId(p) ? PLATFORMS[p].family : p);
const defaultHost = (p: string) => defaultHostOf(p) || (p === 'gitlab' ? 'gitlab.com' : 'github.com');

/** A sign-in name that is an e-mail address: the data only has its local part, which other domains share. */
const isAddress = (login: string): boolean => publicLogin(login) !== login;

/**
 * `login` names a github.com account; `host/login` names an account of another platform on that host (gitlab.com/ana, codeberg.org/ana).
 * When the site publishes the ids of an entry, only those ids administer, whatever the account is called.
 */
export function isAdmin(
  admins: readonly string[] | undefined,
  s: Pick<Session, 'provider' | 'host' | 'login' | 'uid'>,
  ids?: Record<string, string[]>,
): boolean {
  if (!admins?.length) return false;
  return admins.some((a) => {
    const slash = a.lastIndexOf('/');
    const there =
      slash < 0
        ? s.provider === 'github' && (!s.host || same(s.host, 'github.com'))
        : s.provider !== 'github' && s.provider !== 'demo' && s.provider !== 'link' && same(a.slice(0, slash), s.host);
    if (!there) return false;
    const known = ids && Object.hasOwn(ids, a) ? ids[a] : undefined;
    if (known?.length) return !!s.uid && known.includes(s.uid);
    return !isAddress(s.login) && same(a.slice(slash + 1), s.login);
  });
}

/**
 * The roles a session may enter with. Demo visitors get exactly the role they chose; the person role is open to every other member.
 * `proof` is what has been read and decrypted in this page, never what the browser stores: `opened`, the administrator's entry
 * of an encrypted instance, without which there is no administration to draw there; `link`, the personal file says that its
 * link administers.
 */
export function resolveRoles(
  cfg: Pick<PublicConfig, 'admins'> & Partial<Pick<PublicConfig, 'adminIds' | 'demoId' | 'encrypted'>>,
  s: Session,
  proof: { opened?: boolean; link?: boolean } = {},
): Role[] {
  // The demo administrator is like an owner who also has a Wrapped: both sides, as long as the demo has a person to show.
  if (s.provider === 'demo')
    return s.role === 'admin' ? (cfg.demoId ? ['person', 'admin'] : ['admin']) : s.role ? [s.role] : [];
  if (s.provider === 'link') return cfg.encrypted && proof.link && proof.opened ? ['person', 'admin'] : ['person'];
  const roles: Role[] = [];
  if (!s.denied) roles.push('person');
  // An encrypted instance names nobody: only the key service makes an administrator there.
  if (cfg.encrypted ? s.access?.admin && proof.opened : s.access?.admin || isAdmin(cfg.admins, s, cfg.adminIds))
    roles.push('admin');
  return roles;
}

export const linkAdministers = (s: Pick<Session, 'provider' | 'access'> | null, read: LinkRead | null): boolean =>
  s?.provider === 'link' && !!read?.admin && read.file === s.access?.file;

/**
 * Whether a personal link may still turn out to administer: its file has not been read in this page. Once it has been, the answer
 * is known, even while the Wrapped itself is still loading.
 */
export const linkRoleUnknown = (
  cfg: Pick<PublicConfig, 'encrypted'> | null,
  s: Pick<Session, 'provider' | 'access'> | null,
  read: LinkRead | null,
  loading: boolean,
): boolean => !!cfg?.encrypted && s?.provider === 'link' && loading && (!read || read.file !== s.access?.file);

/** The index row that belongs to the signed-in account. The list is only used to find the file; it is never shown. */
export function findRow(
  rows: readonly IndexRow[],
  s: Pick<Session, 'provider' | 'host' | 'login' | 'uid'>,
): IndexRow | null {
  if (s.provider === 'demo' || s.provider === 'link') return null;
  const fam = family(s.provider);
  const host = s.host ?? defaultHost(s.provider);
  const hasAccounts = rows.some((r) => r.accounts?.length);
  // A published id decides, so a name taken over by somebody else finds nothing and a renamed account is still found.
  // An e-mail address (Azure DevOps) is never matched by its local part, which is all the data has of it: only its id matches.
  const address = isAddress(s.login);
  const found = rows.filter((r) =>
    r.accounts?.some(
      (a) =>
        family(a.platform) === fam &&
        same(a.host ?? defaultHost(a.platform), host) &&
        (a.uid ? a.uid === s.uid : !address && same(a.login, s.login)),
    ),
  );
  if (found.length) return found.length === 1 || !address ? (found[0] as IndexRow) : null;
  // Data built before the accounts field existed: match the first login (GitHub only, to avoid mixing platforms).
  if (!hasAccounts && s.provider === 'github') return rows.find((r) => same(r.login, s.login)) ?? null;
  return null;
}

export function demoSession(role: Role, now = Date.now(), ttl = 8 * 3600_000): Session {
  return {
    provider: 'demo',
    login: role === 'admin' ? 'demo-admin' : 'demo-user',
    name: role === 'admin' ? 'Demo' : 'Demo Persona',
    token: '',
    expiresAt: now + ttl,
    role,
  };
}
