import type { AuthConfig } from '../types';
import { findProvider } from './providers';
import { challengeS256, randomString } from './pkce';
import { SESSION_MS, savePending, takePending, type Pending, type Session, type Store, defaultStore } from './session';

export type Target = { provider: 'github' } | { provider: 'gitlab'; host: string };
export const GITHUB_SCOPE = 'read:user';
export const GITHUB_PRIVATE_SCOPE = 'read:user repo';
export const GITLAB_SCOPE = 'read_user';

/** The page URL without hash or query: the address OAuth sends the visitor back to. */
export const redirectUriOf = (loc: { origin: string; pathname: string }): string => `${loc.origin}${loc.pathname}`;

export function githubAuthorizeUrl(o: { clientId: string; redirectUri: string; scope: string; state: string }): string {
  const q = new URLSearchParams({ client_id: o.clientId, redirect_uri: o.redirectUri, scope: o.scope, state: o.state });
  return `https://github.com/login/oauth/authorize?${q}`;
}
export function gitlabAuthorizeUrl(o: { host: string; clientId: string; redirectUri: string; scope: string; state: string; challenge: string }): string {
  const q = new URLSearchParams({ client_id: o.clientId, redirect_uri: o.redirectUri, response_type: 'code', scope: o.scope, state: o.state, code_challenge: o.challenge, code_challenge_method: 'S256' });
  return `https://${o.host}/oauth/authorize?${q}`;
}

export type Callback = { kind: 'code'; code: string; state: string } | { kind: 'error'; error: string; state: string | null };
/** Reads ?code=&state= (or ?error=) from the query string; null when this is not an OAuth return. */
export function parseCallback(search: string): Callback | null {
  const q = new URLSearchParams(search);
  const state = q.get('state');
  const error = q.get('error');
  if (error) return { kind: 'error', error, state };
  const code = q.get('code');
  return code && state ? { kind: 'code', code, state } : null;
}

/** Stores the one-time state (and PKCE verifier) and returns the address to send the visitor to. */
export async function prepareSignIn(auth: AuthConfig, target: Target, o: { scope?: string; next: string; redirectUri: string }, store: Store | null = defaultStore()): Promise<string> {
  const state = randomString(24);
  if (target.provider === 'github') {
    const gh = findProvider(auth, 'github');
    if (!gh) throw new Error('github-not-configured');
    const cid = gh.clientId;
    const scope = o.scope ?? GITHUB_SCOPE;
    savePending({ state, provider: 'github', scope, next: o.next, redirectUri: o.redirectUri }, store);
    return githubAuthorizeUrl({ clientId: cid, redirectUri: o.redirectUri, scope, state });
  }
  const cfg = findProvider(auth, 'gitlab', target.host);
  if (!cfg) throw new Error('gitlab-not-configured');
  const verifier = randomString(48);
  savePending({ state, provider: 'gitlab', host: target.host, verifier, scope: GITLAB_SCOPE, next: o.next, redirectUri: o.redirectUri }, store);
  return gitlabAuthorizeUrl({ host: target.host, clientId: cfg.clientId, redirectUri: o.redirectUri, scope: GITLAB_SCOPE, state, challenge: await challengeS256(verifier) });
}

export type SignInFailure = 'denied' | 'state' | 'exchange' | 'profile' | 'network' | 'config';
export type SignInResult = { ok: true; session: Session; next: string } | { ok: false; reason: SignInFailure };

/** Finishes the sign-in: checks the state, exchanges the code and reads the profile. The token is never logged. */
export async function completeSignIn(cb: Callback, auth: AuthConfig | undefined, o: { fetch?: typeof fetch; now?: number; store?: Store | null } = {}): Promise<SignInResult> {
  const f = o.fetch ?? fetch;
  const now = o.now ?? Date.now();
  const pending = takePending(o.store === undefined ? defaultStore() : o.store);
  if (cb.kind === 'error') return { ok: false, reason: cb.error === 'access_denied' ? 'denied' : 'exchange' };
  if (!pending || !cb.state || cb.state !== pending.state) return { ok: false, reason: 'state' };
  try {
    return pending.provider === 'github' ? await finishGithub(cb.code, pending, auth, f, now) : await finishGitlab(cb.code, pending, auth, f, now);
  } catch (e) {
    return { ok: false, reason: e instanceof TypeError ? 'network' : 'exchange' };
  }
}

async function finishGithub(code: string, p: Pending, auth: AuthConfig | undefined, f: typeof fetch, now: number): Promise<SignInResult> {
  const proxy = findProvider(auth, 'github')?.proxy;
  if (!proxy) return { ok: false, reason: 'config' };
  const res = await f(`${proxy.replace(/\/+$/, '')}/github/token`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ code, redirect_uri: p.redirectUri }) });
  if (!res.ok) return { ok: false, reason: 'exchange' };
  const tok = (await res.json()) as { access_token?: string; scope?: string };
  if (!tok.access_token) return { ok: false, reason: 'exchange' };
  const me = await f('https://api.github.com/user', { headers: { Authorization: `Bearer ${tok.access_token}`, Accept: 'application/vnd.github+json' } });
  if (!me.ok) return { ok: false, reason: 'profile' };
  const u = (await me.json()) as { login?: string; name?: string | null };
  if (!u.login) return { ok: false, reason: 'profile' };
  const scope = (tok.scope ?? p.scope).replace(/,/g, ' ');
  return { ok: true, next: p.next, session: { provider: 'github', login: u.login, name: u.name || u.login, token: tok.access_token, expiresAt: now + SESSION_MS, scope } };
}

async function finishGitlab(code: string, p: Pending, auth: AuthConfig | undefined, f: typeof fetch, now: number): Promise<SignInResult> {
  const cfg = findProvider(auth, 'gitlab', p.host);
  if (!cfg || !p.host || !p.verifier) return { ok: false, reason: 'config' };
  const body = new URLSearchParams({ client_id: cfg.clientId, code, grant_type: 'authorization_code', redirect_uri: p.redirectUri, code_verifier: p.verifier });
  const res = await f(`https://${p.host}/oauth/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body });
  if (!res.ok) return { ok: false, reason: 'exchange' };
  const tok = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!tok.access_token) return { ok: false, reason: 'exchange' };
  const me = await f(`https://${p.host}/api/v4/user`, { headers: { Authorization: `Bearer ${tok.access_token}` } });
  if (!me.ok) return { ok: false, reason: 'profile' };
  const u = (await me.json()) as { username?: string; name?: string | null };
  if (!u.username) return { ok: false, reason: 'profile' };
  const life = Math.min(SESSION_MS, (tok.expires_in ?? SESSION_MS / 1000) * 1000);
  return { ok: true, next: p.next, session: { provider: 'gitlab', host: p.host, login: u.username, name: u.name || u.username, token: tok.access_token, expiresAt: now + life, scope: p.scope } };
}
