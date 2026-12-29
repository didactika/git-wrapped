/*
 * What the administration needs to know about a platform, read from the catalogue of the core: names, icons, accounts and the
 * servers the configuration already uses. No form keeps a list of platforms of its own.
 */
import { PLATFORMS, PLATFORM_LIST, defaultHostOf, isPlatformId, normalizeHost, type Localized, type PlatformId, type PlatformInfo } from '@git-wrapped/core';
import type { IndexAccount } from '../types';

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

/** The server of an account: what it says, or the one the platform has by default. */
export const hostOfAccount = (a: Pick<IndexAccount, 'platform' | 'host'>): string => normalizeHost(a.host ?? '') || defaultHostOf(a.platform);

type Entry = Record<string, unknown>;
const list = (v: unknown): Entry[] => (Array.isArray(v) ? (v as Entry[]) : []);
const familyOf = (id: unknown): string => (isPlatformId(String(id)) ? PLATFORMS[id as PlatformId].family : String(id));

/** The servers the configuration (sources, people, sign-in) and the published data already name for the family of a platform. */
export function knownHosts(platform: string, config: Entry, accounts: readonly IndexAccount[] = []): string[] {
  const family = familyOf(platform);
  const auth = (config.auth ?? {}) as Entry;
  const entries: [unknown, unknown][] = [
    ...list(config.sources).map((s): [unknown, unknown] => [s?.type, s?.host]),
    ...list(config.people).flatMap((p) => list(p?.accounts)).map((a): [unknown, unknown] => [a?.platform, a?.host]),
    ...accounts.map((a): [unknown, unknown] => [a.platform, a.host]),
    ...list(auth.providers).map((p): [unknown, unknown] => [p?.type, p?.host]),
    ...list(auth.gitlab).map((p): [unknown, unknown] => ['gitlab', p?.host]),
  ];
  const hosts = entries.filter(([t, h]) => familyOf(t) === family && typeof h === 'string' && h).map(([, h]) => normalizeHost(h as string));
  return [...new Set(hosts)].filter(Boolean).sort();
}
