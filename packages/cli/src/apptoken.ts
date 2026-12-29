import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { credentialValue } from '@git-wrapped/core';
import { HttpError, RENEW_BEFORE_MS, request, type AccessToken, type TokenProvider } from '@git-wrapped/collect';

type Fetch = typeof fetch;
const b64url = (b: Buffer | string) => Buffer.from(b).toString('base64url');

/** RS256 JWT of a GitHub App (valid for 9 minutes). */
export function appJwt(appId: string, privateKeyPem: string, now = Date.now()): string {
  const iat = Math.floor(now / 1000) - 30;
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const body = b64url(JSON.stringify({ iat, exp: iat + 540, iss: appId }));
  const sig = createSign('RSA-SHA256').update(`${head}.${body}`).sign(privateKeyPem);
  return `${head}.${body}.${b64url(sig)}`;
}

export interface AppCredentials { appId: string; privateKey: string; installationId?: string }

/** Reads the App credentials from the environment. The key may come in `GITHUB_APP_PRIVATE_KEY` or in the file `GITHUB_APP_PRIVATE_KEY_FILE`. */
export function appCredentials(env: Record<string, string | undefined>): AppCredentials | null {
  const appId = env.GITHUB_APP_ID?.trim();
  if (!appId) return null;
  const raw = credentialValue(env, 'GITHUB_APP_PRIVATE_KEY', (f) => readFileSync(f, 'utf8'));
  if (!raw) throw new Error('With GITHUB_APP_ID, GITHUB_APP_PRIVATE_KEY or GITHUB_APP_PRIVATE_KEY_FILE is needed.');
  return { appId, privateKey: raw.replace(/\\n/g, '\n'), installationId: env.GITHUB_APP_INSTALLATION_ID?.trim() || undefined };
}

interface AppRequest { apiUrl?: string; fetch?: Fetch; now?: number; sleep?: (ms: number) => Promise<void> }

/** The only thing the collection uses, always read-only. Without `contents` there is nothing to read; without the others, it goes on. */
const PERMISSIONS = ['contents', 'pull_requests', 'issues', 'metadata'] as const;
const OPTIONAL = ['pull_requests', 'issues'] as const;

export interface InstallationAccess extends AccessToken {
  /** Read permissions the App lacks that do not prevent collecting. */
  missing: string[];
}

/** An installation token of a GitHub App to read the organisation `owner`, with the moment it expires (one hour). */
export async function installationAccess(c: AppCredentials, owner: string, o: AppRequest = {}): Promise<InstallationAccess> {
  const api = o.apiUrl ?? 'https://api.github.com';
  const f = o.fetch ?? fetch;
  const jwt = appJwt(c.appId, c.privateKey, o.now);
  const headers = { Authorization: `Bearer ${jwt}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'git-wrapped' };
  // With the retries of any request: a passing failure while renewing cannot bring down a build of hours.
  const call = async <T>(url: string, init?: RequestInit): Promise<T> => {
    try { return (await (await request(f, url, { ...init, headers }, 3, { sleep: o.sleep })).json()) as T; } catch (e) {
      if (!(e instanceof HttpError)) throw e;
      throw new Error(`GitHub answered ${e.status} to the request for the App token (${new URL(url).pathname}). Check that the App is installed in “${owner}”.`, { cause: e });
    }
  };
  type Installation = { id?: number; permissions?: Record<string, string> };
  let installation: Installation;
  if (c.installationId) installation = await call<Installation>(`${api}/app/installations/${c.installationId}`);
  else {
    try { installation = await call<Installation>(`${api}/orgs/${owner}/installation`); }
    catch { installation = await call<Installation>(`${api}/users/${owner}/installation`); }
  }
  // The intersection with what the App has is requested: asking for more makes GitHub reject the whole request (422).
  const granted = installation.permissions ?? {};
  if (!granted.contents) throw new Error(`The GitHub App installed in “${owner}” lacks the repository permission “Contents”. Grant it as “Read-only” and accept the change in the installation.`);
  const permissions = Object.fromEntries(PERMISSIONS.filter((p) => granted[p]).map((p) => [p, 'read']));
  const t = await call<{ token?: string; expires_at?: string }>(`${api}/app/installations/${c.installationId ?? installation.id}/access_tokens`, { method: 'POST', body: JSON.stringify({ permissions }) });
  if (!t.token) throw new Error('GitHub did not return an installation token.');
  const expires = Date.parse(t.expires_at ?? '');
  return { token: t.token, expiresAt: Number.isNaN(expires) ? (o.now ?? Date.now()) + 3_600_000 : expires, missing: OPTIONAL.filter((p) => !granted[p]) };
}

/** Only the token, for whoever uses it once. */
export async function installationToken(c: AppCredentials, owner: string, o: AppRequest = {}): Promise<string> {
  return (await installationAccess(c, owner, o)).token;
}

/** The GitHub App access during a build: the collection renews the token and the rest uses whichever is current. */
export interface AppTokens {
  /** All the tokens requested: none may appear in the site. */
  minted: Set<string>;
  /** For a client that renews: each call asks for a new token. `null` without App credentials. */
  provider(owner: string): TokenProvider | null;
  /** The current token of the organisation; another is only requested if there is none or it is about to expire. */
  current(owner: string): Promise<string | undefined>;
}

export function appTokens(env: Record<string, string | undefined>, o: { fetch?: Fetch; sleep?: (ms: number) => Promise<void>; now?: () => number; minted?: Set<string>; log: (m: string) => void }): AppTokens {
  const minted = o.minted ?? new Set<string>();
  const now = o.now ?? Date.now;
  const latest = new Map<string, AccessToken>();
  const pending = new Map<string, Promise<AccessToken>>();
  const provider = (owner: string): TokenProvider | null => {
    const app = appCredentials(env);
    if (!app) return null;
    // The private key stays here: the client only receives how to ask for another token.
    return async () => {
      const k = owner.toLowerCase();
      const first = !latest.has(k);
      const got = await installationAccess(app, owner, { fetch: o.fetch, sleep: o.sleep, now: o.now?.() });
      minted.add(got.token);
      latest.set(k, got);
      if (first && got.missing.length) o.log(`warning: the GitHub App of “${owner}” lacks the read permission for ${got.missing.map((p) => `“${p}”`).join(' and ')}: those data may stay unread`);
      o.log(`GitHub App installation token ${first ? 'obtained' : 'renewed'}`);
      return got;
    };
  };
  return {
    minted,
    provider,
    async current(owner) {
      const k = owner.toLowerCase();
      const have = latest.get(k);
      if (have && have.expiresAt - now() >= RENEW_BEFORE_MS) return have.token;
      let asked = pending.get(k);
      if (!asked) {
        const ask = provider(owner);
        if (!ask) return undefined;
        asked = ask().finally(() => pending.delete(k));
        pending.set(k, asked);
      }
      return (await asked).token;
    },
  };
}
