import type { MessageCode } from '../shared/dictionary';
import type { MessageParams } from '../shared/messages.types';
import { trimSlashes } from '../shared/security';
import { isPlatformId, PLATFORMS } from './catalog';

/** Server of an account or source, in lower case and without scheme. */
export const normalizeHost = (h: string): string =>
  trimSlashes(
    h
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, ''),
  );

/** Default server of a platform (empty if it has none). */
export const defaultHostOf = (platform: string): string =>
  isPlatformId(platform) ? (PLATFORMS[platform].defaultHost ?? '') : '';

/** Accounts of this type require `host` (they have no default server). */
export const platformNeedsHost = (platform: string): boolean =>
  isPlatformId(platform) && PLATFORMS[platform].hostRequired;

/** A platform identified by e-mail only (local or remote git). */
const isEmailPlatform = (platform: string): boolean => platform === 'git' || platform === 'git-remote';

/**
 * Account key, always in lower case: `github:login`, `gitlab:host:login`, `gitea:host:login`, `email:address`.
 * GitHub only carries a server if it is not github.com. Platforms of the same family share the key
 * (`forgejo` and `codeberg` are `gitea`), so that an account is recognised under any of its names.
 */
export function accountKey(platform: string, login: string, host?: string): string {
  if (isEmailPlatform(platform)) return `email:${login}`.toLowerCase();
  const info = isPlatformId(platform) ? PLATFORMS[platform] : undefined;
  const family = info?.family ?? platform;
  const h = normalizeHost(host ?? '') || (info?.defaultHost ?? '');
  if (family === 'github') return (h && h !== 'github.com' ? `github:${h}:${login}` : `github:${login}`).toLowerCase();
  return (h ? `${family}:${h}:${login}` : `${family}:${login}`).toLowerCase();
}

/** How an account is written in `admins`: `user` if it is of github.com and `server/user` for any other server or platform. */
export function adminName(a: { platform: string; login: string; host?: string }): string {
  const host = normalizeHost(a.host ?? '') || defaultHostOf(a.platform);
  const login = a.login.toLowerCase();
  return a.platform === 'github' && (!host || host === 'github.com') ? login : `${host}/${login}`;
}

/** Splits an account key into its parts. The login is what follows the last “:” of the server part. */
export function parseAccountKey(key: string): { platform: string; host?: string; login: string } {
  const first = key.indexOf(':');
  const platform = first < 0 ? key : key.slice(0, first);
  const rest = first < 0 ? '' : key.slice(first + 1);
  if (platform === 'email' || platform === 'github') {
    // github:login or github:host:login; the login never has “:” or “/” and the host may have a port.
    if (platform === 'github') {
      const m = /^(?:([^/]+?):)?([^:]+)$/.exec(rest);
      if (m && m[1] && /\.|localhost/.test(m[1])) return { platform, host: m[1], login: m[2] as string };
    }
    return { platform, login: rest };
  }
  // A Bitbucket Cloud account_id may contain “:”; its server (bitbucket.org) does not, so it splits at the first one.
  const idx = platform === 'bitbucket' ? rest.indexOf(':') : rest.lastIndexOf(':');
  if (idx < 0) return { platform, login: rest };
  return { platform, host: rest.slice(0, idx), login: rest.slice(idx + 1) };
}

/**
 * Automations common to all platforms. Everything is anchored to the whole name, to “[bot]” or to a separate “bot” prefix or
 * suffix: a person's name that contains those letters (“julesperez”, “talbot”) is not a bot.
 */
const COMMON_BOTS = /\[bot\]$|^bot[-_]|[-_]bot$|^(dependabot|renovate)([-_].*)?$|^github-actions$|^\d+\+copilot$/;

/** Whether an account is an automation rather than a person (lower case). */
export function isBotAccount(platform: string, login: string): boolean {
  const l = login.toLowerCase();
  if (COMMON_BOTS.test(l)) return true;
  const info = isPlatformId(platform) ? PLATFORMS[platform] : undefined;
  if (!info?.botPattern) return false;
  try {
    return new RegExp(info.botPattern, 'i').test(l);
  } catch {
    return false;
  }
}

/** Validation problem of an account: platforms that need their own server require `host`. */
export function accountHostIssue(
  platform: string,
  host: string | undefined,
): { code: MessageCode; params: MessageParams } | null {
  if (platformNeedsHost(platform) && !host) return { code: 'account.hostNeeded', params: { platform } };
  return null;
}

/** Platform types that accept accounts in `people[].accounts`. */
export const ACCOUNT_PLATFORMS: string[] = [...Object.keys(PLATFORMS)];
