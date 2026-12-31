/*
 * What the administration needs to know about a platform, read from the catalogue of the core: names, icons, accounts and the
 * servers the configuration already uses. No form keeps a list of platforms of its own.
 */
import {
  HOSTNAME,
  PLATFORMS,
  PLATFORM_LIST,
  defaultHostOf,
  isPlatformId,
  normalizeHost,
  type Localized,
  type PlatformId,
  type PlatformInfo,
} from '@git-wrapped/core';
import type { IndexAccount } from '../../../data/site.types';

export const localized = (l: Localized, locale: string): string => (locale.startsWith('es') ? l.es : l.en);
export const platformName = (id: string): string => (isPlatformId(id) ? PLATFORMS[id].name : id);
/** The name of a platform where accounts are meant («Git (e-mail address)»). */
export const accountPlatformName = (id: string, locale: string): string => {
  const n = isPlatformId(id) ? PLATFORMS[id].account?.name : undefined;
  return n ? localized(n, locale) : platformName(id);
};

/** The platforms that have accounts of their own. */
export const ACCOUNT_PLATFORM_LIST: PlatformInfo[] = PLATFORM_LIST.filter((p) => p.account);
/** The platforms a browser sign-in can be configured with. */
export const SIGNIN_PLATFORM_LIST: PlatformInfo[] = PLATFORM_LIST.filter((p) => p.oauth);

type Entry = Record<string, unknown>;
const list = (v: unknown): Entry[] => (Array.isArray(v) ? (v as Entry[]) : []);

/** The server of an account: what it says, or the one the platform has by default. */
export const hostOfAccount = (a: Pick<IndexAccount, 'platform' | 'host'>): string =>
  normalizeHost(a.host ?? '') || defaultHostOf(a.platform);

/** The segments of a path, encoded one by one; nothing that would climb or stay in place. */
const segments = (path: string): string =>
  path
    .split('/')
    .filter((x) => x && x !== '.' && x !== '..')
    .map(encodeURIComponent)
    .join('/');

/**
 * The page of the profile of an account on its platform and server, or null when the platform has no such page that can be
 * built from what is published (Bitbucket Cloud identifies people by `account_id`; Azure DevOps, Gerrit and plain git have
 * no public profiles). Always `https`. `config` gives the path of a Bitbucket Server that is not at the root of its server.
 */
export function profileUrl(
  a: Pick<IndexAccount, 'platform' | 'host' | 'login'>,
  config: Record<string, unknown> = {},
): string | null {
  const host = hostOfAccount(a);
  if (!isPlatformId(a.platform) || !HOSTNAME.test(host)) return null;
  const login = a.login.trim();
  // eslint-disable-next-line no-control-regex
  if (!login || login === '.' || login === '..' || /[\u0000-\u001f\u007f]/.test(login)) return null;
  let path: string;
  switch (a.platform) {
    case 'github':
    case 'gitlab':
    case 'gitea':
    case 'forgejo':
    case 'codeberg':
      path = encodeURIComponent(login);
      break;
    case 'sourcehut':
      path = encodeURIComponent(login.startsWith('~') ? login : `~${login}`);
      break;
    case 'bitbucket-server': {
      const source = list(config.sources).find(
        (s) => s?.type === 'bitbucket-server' && normalizeHost(String(s.host ?? '')) === host,
      );
      path = [segments(String(source?.context_path ?? '')), 'users', encodeURIComponent(login)]
        .filter(Boolean)
        .join('/');
      break;
    }
    default:
      return null;
  }
  return `https://${host}/${path}`;
}

const familyOf = (id: unknown): string => (isPlatformId(String(id)) ? PLATFORMS[id as PlatformId].family : String(id));

/** The servers the configuration (sources, people, sign-in) and the published data already name for the family of a platform. */
export function knownHosts(platform: string, config: Entry, accounts: readonly IndexAccount[] = []): string[] {
  const family = familyOf(platform);
  const auth = (config.auth ?? {}) as Entry;
  const entries: [unknown, unknown][] = [
    ...list(config.sources).map((s): [unknown, unknown] => [s?.type, s?.host]),
    ...list(config.people)
      .flatMap((p) => list(p?.accounts))
      .map((a): [unknown, unknown] => [a?.platform, a?.host]),
    ...accounts.map((a): [unknown, unknown] => [a.platform, a.host]),
    ...list(auth.providers).map((p): [unknown, unknown] => [p?.type, p?.host]),
    ...list(auth.gitlab).map((p): [unknown, unknown] => ['gitlab', p?.host]),
  ];
  const hosts = entries
    .filter(([t, h]) => familyOf(t) === family && typeof h === 'string' && h)
    .map(([, h]) => normalizeHost(h as string));
  return [...new Set(hosts)].filter(Boolean).sort();
}

/**
 * The profile of an entry of `admins`: a bare name is a github.com account and any other is `host/login`, of the platform of the
 * sign-in provider of that server (GitLab when none says). An address is not an account.
 */
export function adminProfile(
  entry: string,
  providers: readonly { type: string; host?: string }[] = [],
): { url: string; platform: string } | null {
  const cut = entry.indexOf('/');
  if (cut < 0 && entry.includes('@')) return null;
  const host = cut < 0 ? '' : normalizeHost(entry.slice(0, cut));
  const platform =
    cut < 0
      ? 'github'
      : (providers.find((p) => normalizeHost(p.host || defaultHostOf(p.type)) === host)?.type ??
        (host === 'codeberg.org' ? 'codeberg' : 'gitlab'));
  const url = profileUrl({ platform, host, login: entry.slice(cut + 1) });
  return url ? { url, platform: platformName(platform) } : null;
}
