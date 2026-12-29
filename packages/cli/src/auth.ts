import { AUTH_TYPES, accountKey, azureIdentity, defaultHostOf, normalizeHost, publicLogin, resolveProviders, trimSlashes, usesNumericId, type Account, type ResolvedProvider, type WrappedConfig } from '@git-wrapped/core';
import { pinnedOnly, type Identify } from './identity';

export interface PublicAuth {
  /** Visible providers, in the order they are offered. */
  providers?: ResolvedProvider[];
  /** Earlier forms, derived from `providers`, for clients that still read them. */
  github?: { clientId: string; proxy: string };
  gitlab?: { host: string; clientId: string }[];
  keyProxy?: string;
}

/** Entry of `ACCOUNTS`. Without `file` or `key`: an administrator without a Wrapped. */
export interface WorkerAccount { file?: string; key?: string; admin: boolean; /** GitHub, GitLab and Gitea: the identifier the provider must give. */ id?: string }

const trimSlash = trimSlashes;

/** Bytes of one part of the accounts: a Cloudflare secret holds 5 KB, and this stays clear of it. */
export const PART_BYTES = 4500;
/** A Worker holds 64 variables and secrets; the rest are for the service itself and for parts left over from a bigger team. */
export const MAX_PARTS = 50;

/**
 * The accounts map as the secrets of the sign-in service: `ACCOUNTS_1` … `ACCOUNTS_<n>`, each a JSON object of at most `size`
 * bytes, and `ACCOUNTS_PARTS` with their number.
 */
export function accountSecrets(entries: [string, WorkerAccount][], size = PART_BYTES, max = MAX_PARTS): Record<string, string> {
  const parts: string[][] = [[]];
  const seen = new Set<string>();
  let used = 2; // The braces.
  for (const [name, account] of entries) {
    if (seen.has(name)) throw new Error('The same sign-in account is twice in the accounts of the service.');
    seen.add(name);
    const item = `${JSON.stringify(name)}:${JSON.stringify(account)}`;
    const bytes = Buffer.byteLength(item);
    if (bytes + 2 > size) throw new Error('A sign-in account does not fit in one secret of the service.');
    let part = parts[parts.length - 1] as string[];
    if (part.length && used + bytes + 1 > size) { part = []; parts.push(part); used = 2; }
    used += bytes + (part.length ? 1 : 0);
    part.push(item);
  }
  if (parts.length > max) throw new Error(`The accounts need ${parts.length} secrets and the sign-in service takes ${max}.`);
  return Object.fromEntries([['ACCOUNTS_PARTS', String(parts.length)], ...parts.map((x, i) => [`ACCOUNTS_${i + 1}`, `{${x.join(',')}}`])]);
}


/** Public part of the sign-in configuration (never holds secrets). Only configured and visible providers are published. */
export function publicAuth(cfg: WrappedConfig): PublicAuth {
  const out: PublicAuth = {};
  const providers = resolveProviders(cfg.auth);
  if (providers.length) {
    out.providers = providers;
    const gh = providers.find((p) => p.type === 'github');
    if (gh?.proxy) out.github = { clientId: gh.clientId, proxy: gh.proxy };
    const gl = providers.filter((p) => p.type === 'gitlab');
    if (gl.length) out.gitlab = gl.map((p) => ({ host: p.host as string, clientId: p.clientId }));
  }
  if (cfg.auth.key_proxy) out.keyProxy = trimSlash(cfg.auth.key_proxy);
  return out;
}

/** Accounts of a person that serve to sign in: those of platforms with a sign-in provider (GitHub, GitLab, Gitea, Forgejo, Codeberg, Bitbucket Cloud and Azure DevOps). */
export function loginAccounts(accounts: Account[]): Account[] {
  return accounts.filter((a) => (AUTH_TYPES as readonly string[]).includes(a.platform));
}

/**
 * Lookup key of the key service, in lower case: `github:<login>`, `gitlab:<host>:<login>`, `gitea:<host>:<login>`
 * (Forgejo and Codeberg share the key with Gitea), `bitbucket:bitbucket.org:<account_id>` and `azure-devops:<tid>:<oid>`.
 * An Azure DevOps account without `tenant` and `subject` has no key: its e-mail or sign-in name does not identify it.
 */
export function workerKey(a: Account): string | undefined {
  if (a.platform === 'azure-devops') return a.tenant && a.subject ? `azure-devops:${a.tenant}:${a.subject}`.toLowerCase() : undefined;
  return accountKey(a.platform, a.login, a.host);
}

/** How an account is written in `admins`: `user` if it is of github.com and `server/user` for any other server or platform. */
const adminName = (a: Account): string => {
  const host = normalizeHost(a.host ?? '') || defaultHostOf(a.platform);
  const login = a.login.toLowerCase();
  return a.platform === 'github' && (!host || host === 'github.com') ? login : `${host}/${login}`;
};

/** The account named by an entry of `admins` that is not in `people`, if the name is enough to know it. */
function adminAccount(entry: string, providers: ResolvedProvider[]): Account | undefined {
  const slash = entry.lastIndexOf('/');
  if (slash < 0) return entry.includes('@') ? undefined : { platform: 'github', login: entry };
  const host = normalizeHost(entry.slice(0, slash));
  const login = entry.slice(slash + 1);
  const type = providers.find((p) => p.host === host && p.type !== 'github')?.type
    ?? (['gitlab', 'codeberg', 'bitbucket'] as const).find((p) => defaultHostOf(p) === host);
  return type && login ? { platform: type, host, login } : undefined;
}

/** The accounts named by an entry of `admins`: those configured in `people` or, if none, the one the name lets us know. */
function accountsOfAdmin(entry: string, known: Account[], providers: ResolvedProvider[]): Account[] {
  const listed = loginAccounts(known).filter((a) => adminName(a) === entry.toLowerCase());
  const guess = listed.length ? undefined : adminAccount(entry, providers);
  return guess ? [guess] : listed;
}

/** Whether any sign-in account of a person is written in `admins`. */
export function administers(accounts: Account[], admins: string[]): boolean {
  const listed = new Set(admins.map((x) => x.toLowerCase()));
  return loginAccounts(accounts).some((a) => listed.has(adminName(a)));
}

/** All the accounts whose identifier is needed: those of the people and of the administrators. */
export function identifiable(accounts: Account[], admins: string[], opts: { known?: Account[]; providers?: ResolvedProvider[] } = {}): Account[] {
  return [...loginAccounts(accounts), ...admins.flatMap((e) => accountsOfAdmin(e, opts.known ?? [], opts.providers ?? []))];
}

/** The account only serves if it is known who it is: on GitHub, GitLab and Gitea, with an identifier that has not changed. */
const usable = (a: Account, identify: Identify): string | undefined => {
  if (!usesNumericId(a.platform)) return '';
  const who = identify(a);
  return who.problem ? undefined : who.id;
};

/** What an unencrypted site publishes of an account for the web to recognise it; empty if there is nothing stable to publish. */
export async function publicIdentity(a: Account, identify: Identify): Promise<string | undefined> {
  if (a.platform === 'azure-devops') return a.tenant && a.subject ? azureIdentity(a.tenant, a.subject) : undefined;
  // With a fixed identifier that one is published even if the provider gives another: whoever takes the name is then not recognised.
  return usesNumericId(a.platform) ? identify(a).id : undefined;
}

/** Identifiers of each published entry of `admins`: with them, the web does not recognise an administrator by name alone. */
export async function adminIdentities(admins: string[], identify: Identify, opts: { known?: Account[]; providers?: ResolvedProvider[] } = {}): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = {};
  for (const entry of admins) {
    const ids = await Promise.all(accountsOfAdmin(entry, opts.known ?? [], opts.providers ?? []).map((a) => publicIdentity(a, identify)));
    const found = [...new Set(ids.filter((x): x is string => !!x))];
    if (found.length) out[publicLogin(entry)] = found;
  }
  return out;
}

/** Accounts, written as in `admins`, without the role although another of the same person is in `admins`. */
export function accountsWithoutRole(people: { accounts: Account[] }[], admins: string[]): string[] {
  const listed = new Set(admins.map((x) => x.toLowerCase()));
  return [...new Set(people.flatMap((p) => {
    const names = loginAccounts(p.accounts).map(adminName);
    return names.some((n) => listed.has(n)) ? names.filter((n) => !listed.has(n)) : [];
  }))];
}

/**
 * `ACCOUNTS` map of the service: each sign-in account of a person points to their file and their key.
 * The administrator role belongs to the account written in `admins`, not to the person: their other accounts open their Wrapped without it.
 * Whoever is in `admins` and has no Wrapped receives an entry with the role only; `unresolved` are the entries of `admins`
 * whose account cannot be known. A GitHub, GitLab or Gitea account without an identifier, or whose identifier has changed,
 * is left out: no key is handed out for a username.
 */
export function workerAccounts(
  people: { accounts: Account[]; file: string; key: string }[],
  admins: string[],
  opts: { known?: Account[]; providers?: ResolvedProvider[]; identify?: Identify } = {},
): { accounts: Record<string, WorkerAccount>; unresolved: string[] } {
  const identify = opts.identify ?? pinnedOnly;
  const withId = (id: string) => (id ? { id } : {});
  const adminSet = new Set(admins.map((x) => x.toLowerCase()));
  const map: Record<string, WorkerAccount> = {};
  const found = new Set<string>();
  for (const p of people) {
    for (const a of loginAccounts(p.accounts)) {
      const k = workerKey(a);
      const id = usable(a, identify);
      if (!k || id === undefined) continue;
      // The same key written twice is the same account: it is enough that one of them is in `admins`.
      map[k] = { file: p.file, key: p.key, admin: adminSet.has(adminName(a)) || !!map[k]?.admin, ...withId(id) };
      found.add(adminName(a));
    }
  }
  const unresolved: string[] = [];
  for (const entry of admins) {
    const name = entry.toLowerCase();
    if (found.has(name)) continue;
    let some = false;
    for (const a of accountsOfAdmin(entry, opts.known ?? [], opts.providers ?? [])) {
      const k = workerKey(a);
      const id = usable(a, identify);
      if (!k || id === undefined) continue;
      some = true;
      const had = map[k];
      map[k] = had ? { ...had, admin: true } : { admin: true, ...withId(id) };
    }
    if (!some) unresolved.push(entry);
  }
  return { accounts: map, unresolved };
}
