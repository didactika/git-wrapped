import { AUTH_TYPES, PLATFORMS } from '@git-wrapped/core';
import type { Draft } from '../../auth/draft.types';
import { HOSTED } from '../../auth/providers';
import { isAdmin } from '../../auth/roles';
import type { Session } from '../../auth/session.types';
import { hostName as host } from '../../../utils/text';

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** The sign-in providers of an `auth` section as written in the configuration file (snake case, with the older short forms), hidden ones included. */
export function draftsFromRaw(auth: unknown): Draft[] {
  if (!auth || typeof auth !== 'object') return [];
  const a = auth as Record<string, unknown>;
  const out: { d: Draft; order: number; i: number }[] = [];
  const push = (d: Draft, order: number | undefined) => out.push({ d, order: order ?? out.length, i: out.length });
  const gh = a.github as Record<string, unknown> | undefined;
  if (gh && typeof gh === 'object')
    push(
      { type: 'github', label: '', host: '', clientId: str(gh.client_id), proxy: str(gh.proxy), visible: true },
      undefined,
    );
  if (Array.isArray(a.gitlab))
    for (const g of a.gitlab as Record<string, unknown>[])
      push(
        { type: 'gitlab', label: '', host: host(str(g?.host)), clientId: str(g?.client_id), proxy: '', visible: true },
        undefined,
      );
  if (Array.isArray(a.providers)) {
    for (const p of a.providers as Record<string, unknown>[]) {
      const type = (AUTH_TYPES as readonly string[]).includes(str(p?.type)) ? (str(p.type) as Draft['type']) : 'github';
      const fallback = PLATFORMS[type].defaultHost ?? '';
      const hosted = (HOSTED as readonly string[]).includes(type);
      push(
        {
          type,
          label: str(p?.label),
          host: hosted ? host(str(p?.host) || fallback) : '',
          clientId: str(p?.client_id),
          proxy: PLATFORMS[type].oauth?.proxy === 'none' ? '' : str(p?.proxy),
          visible: p?.visible !== false,
          ...(str(p?.tenant) ? { tenant: str(p.tenant) } : {}),
        },
        typeof p?.order === 'number' ? p.order : undefined,
      );
    }
  }
  return out.sort((x, y) => x.order - y.order || x.i - y.i).map((x) => x.d);
}

/** The address of the sign-in service kept by the configuration, if any. */
export const keyProxyOf = (auth: unknown): string | undefined => {
  const v = auth && typeof auth === 'object' ? (auth as Record<string, unknown>).key_proxy : undefined;
  return typeof v === 'string' && v ? v : undefined;
};

const GITHUB_LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
// The user part also takes the «:» of a Bitbucket account_id and the «@» of an Azure DevOps sign-in name.
const GITLAB_ADMIN = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?\/[A-Za-z0-9_][A-Za-z0-9_.:@+-]{0,199}$/i;
/** An administrator is written as `login` (GitHub) or `host/login` (any other platform). */
export const validAdmin = (s: string): boolean => GITHUB_LOGIN.test(s) || GITLAB_ADMIN.test(s);
export const sameAdmin = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();
/** Whether an entry of `admins` is the signed-in account: a bare name is a github.com account, any other platform is `host/login`. */
export const isSelf = (entry: string, s: Pick<Session, 'provider' | 'host' | 'login'>): boolean => isAdmin([entry], s);
