import type { Env } from '../env.types';
import { GITEA_FAMILY } from '../providers/gitea';
import type { AccountEntry } from './accounts.types';

/** Cloudflare takes 64 variables and secrets per Worker. */
const MAX_PARTS = 64;

const objectOf = (text: string | undefined): Record<string, unknown> | null => {
  try {
    const v: unknown = JSON.parse(text ?? '');
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
};

/**
 * The accounts map and the text of its secrets, or `null` when it is missing or broken. With parts it fails closed: a partial
 * list would tell the people left out that they have no Wrapped.
 */
export function accountsOf(env: Env): { accounts: Record<string, AccountEntry>; secret: string } | null {
  if (!env.ACCOUNTS_PARTS) {
    const accounts = objectOf(env.ACCOUNTS);
    return accounts && { accounts: accounts as Record<string, AccountEntry>, secret: env.ACCOUNTS as string };
  }
  const count = /^[1-9]\d?$/.test(env.ACCOUNTS_PARTS) ? Number(env.ACCOUNTS_PARTS) : 0;
  if (!count || count > MAX_PARTS) return null;
  const entries: [string, AccountEntry][] = [];
  let secret = '';
  for (let i = 1; i <= count; i++) {
    const text = env[`ACCOUNTS_${i}`];
    const part = objectOf(text);
    if (!part) return null;
    entries.push(...(Object.entries(part) as [string, AccountEntry][]));
    secret += text;
  }
  const accounts = Object.fromEntries(entries);
  // The same account in two parts means they are not of one build.
  return Object.keys(accounts).length === entries.length ? { accounts, secret } : null;
}

/** GitHub, GitLab and the Gitea family: the username can be reused, so the numeric identifier is demanded too. */
const usesNumericId = (provider: string): boolean =>
  provider === 'github' || provider === 'gitlab' || GITEA_FAMILY.has(provider);
/** Without an identifier, or with another, the account now under that name is not that of the site. */
export function entryOf(
  accounts: Record<string, AccountEntry>,
  provider: string,
  who: { key: string; id?: string },
): AccountEntry | undefined {
  const found = Object.hasOwn(accounts, who.key) ? accounts[who.key] : undefined;
  return found && (!usesNumericId(provider) || (typeof found.id === 'string' && found.id === who.id))
    ? found
    : undefined;
}
