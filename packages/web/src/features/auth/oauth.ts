import type { AuthConfig } from '../../data/site.types';
import { findProvider, isGiteaFamily } from './providers';
import type { Provider } from './providers.types';
import { azureIdentity } from '@git-wrapped/core';
import { challengeS256, randomString } from './pkce';
import { SESSION_MS, savePending, takePending, defaultStore } from './session';
import type { Pending, Session, Store } from './session.types';
import type { SignInFailure, Target } from './oauth.types';

export const GITHUB_SCOPE = 'read:user';
export const GITHUB_PRIVATE_SCOPE = 'read:user repo';
export const GITLAB_SCOPE = 'read_user';
export const GITEA_SCOPE = 'read:user';
export const BITBUCKET_HOST = 'bitbucket.org';
export const AZURE_HOST = 'dev.azure.com';
/** Azure DevOps resource (its application id in Microsoft Entra), plus the claims that name the visitor. */
export const AZURE_RESOURCE = '499b84ac-1321-427f-aa17-267ca6975798';
export const AZURE_SCOPE = `${AZURE_RESOURCE}/user_impersonation openid profile email`;

/** The page URL without hash or query: the address OAuth sends the visitor back to. */
export const redirectUriOf = (loc: { origin: string; pathname: string }): string => `${loc.origin}${loc.pathname}`;

export function githubAuthorizeUrl(o: {
  clientId: string;
  redirectUri: string;
  scope: string;
  state: string;
  challenge: string;
}): string {
  const q = new URLSearchParams({
    client_id: o.clientId,
    redirect_uri: o.redirectUri,
    scope: o.scope,
    state: o.state,
    code_challenge: o.challenge,
    code_challenge_method: 'S256',
  });
  return `https://github.com/login/oauth/authorize?${q}`;
}
export function gitlabAuthorizeUrl(o: {
  host: string;
  clientId: string;
  redirectUri: string;
  scope: string;
  state: string;
  challenge: string;
}): string {
  const q = new URLSearchParams({
    client_id: o.clientId,
    redirect_uri: o.redirectUri,
    response_type: 'code',
    scope: o.scope,
    state: o.state,
    code_challenge: o.challenge,
    code_challenge_method: 'S256',
  });
  return `https://${o.host}/oauth/authorize?${q}`;
}
/** Gitea, Forgejo and Codeberg share the endpoints; PKCE replaces the client secret. */
export function giteaAuthorizeUrl(o: {
  host: string;
  clientId: string;
  redirectUri: string;
  scope: string;
  state: string;
  challenge: string;
}): string {
  const q = new URLSearchParams({
    client_id: o.clientId,
    redirect_uri: o.redirectUri,
    response_type: 'code',
    scope: o.scope,
    state: o.state,
    code_challenge: o.challenge,
    code_challenge_method: 'S256',
  });
  return `https://${o.host}/login/oauth/authorize?${q}`;
}
export function bitbucketAuthorizeUrl(o: { clientId: string; state: string }): string {
  return `https://bitbucket.org/site/oauth2/authorize?${new URLSearchParams({ client_id: o.clientId, response_type: 'code', state: o.state })}`;
}
export function azureAuthorizeUrl(o: {
  tenant: string;
  clientId: string;
  redirectUri: string;
  state: string;
  nonce: string;
  challenge: string;
}): string {
  const q = new URLSearchParams({
    client_id: o.clientId,
    response_type: 'code',
    redirect_uri: o.redirectUri,
    response_mode: 'query',
    scope: AZURE_SCOPE,
    state: o.state,
    nonce: o.nonce,
    code_challenge: o.challenge,
    code_challenge_method: 'S256',
  });
  return `https://login.microsoftonline.com/${encodeURIComponent(o.tenant)}/oauth2/v2.0/authorize?${q}`;
}

export type Callback =
  { kind: 'code'; code: string; state: string } | { kind: 'error'; error: string; state: string | null };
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
export async function prepareSignIn(
  auth: AuthConfig,
  target: Target,
  o: { scope?: string; next: string; redirectUri: string },
  store: Store | null = defaultStore(),
): Promise<string> {
  const state = randomString(24);
  if (target.provider === 'github') {
    const gh = findProvider(auth, 'github');
    if (!gh) throw new Error('github-not-configured');
    const cid = gh.clientId;
    const scope = o.scope ?? GITHUB_SCOPE;
    const verifier = randomString(48);
    savePending({ state, provider: 'github', verifier, scope, next: o.next, redirectUri: o.redirectUri }, store);
    return githubAuthorizeUrl({
      clientId: cid,
      redirectUri: o.redirectUri,
      scope,
      state,
      challenge: await challengeS256(verifier),
    });
  }
  if (target.provider === 'bitbucket') {
    const bb = findProvider(auth, 'bitbucket');
    if (!bb) throw new Error('bitbucket-not-configured');
    savePending(
      {
        state,
        provider: 'bitbucket',
        host: BITBUCKET_HOST,
        scope: 'account',
        next: o.next,
        redirectUri: o.redirectUri,
      },
      store,
    );
    return bitbucketAuthorizeUrl({ clientId: bb.clientId, state });
  }
  if (target.provider === 'azure-devops') {
    const az = findProvider(auth, 'azure-devops', undefined, target.tenant);
    if (!az) throw new Error('azure-devops-not-configured');
    const verifier = randomString(48);
    const nonce = randomString(16);
    const tenant = az.tenant ?? 'organizations';
    savePending(
      {
        state,
        provider: 'azure-devops',
        host: AZURE_HOST,
        tenant,
        nonce,
        verifier,
        scope: AZURE_SCOPE,
        next: o.next,
        redirectUri: o.redirectUri,
      },
      store,
    );
    return azureAuthorizeUrl({
      tenant,
      clientId: az.clientId,
      redirectUri: o.redirectUri,
      state,
      nonce,
      challenge: await challengeS256(verifier),
    });
  }
  if (target.provider === 'gitlab') {
    const cfg = findProvider(auth, 'gitlab', target.host);
    if (!cfg) throw new Error('gitlab-not-configured');
    const verifier = randomString(48);
    savePending(
      {
        state,
        provider: 'gitlab',
        host: target.host,
        verifier,
        scope: GITLAB_SCOPE,
        next: o.next,
        redirectUri: o.redirectUri,
      },
      store,
    );
    return gitlabAuthorizeUrl({
      host: target.host,
      clientId: cfg.clientId,
      redirectUri: o.redirectUri,
      scope: GITLAB_SCOPE,
      state,
      challenge: await challengeS256(verifier),
    });
  }
  if (isGiteaFamily(target.provider)) {
    const cfg = findProvider(auth, target.provider, target.host);
    if (!cfg) throw new Error('gitea-not-configured');
    const verifier = randomString(48);
    savePending(
      {
        state,
        provider: target.provider,
        host: cfg.host,
        verifier,
        scope: GITEA_SCOPE,
        next: o.next,
        redirectUri: o.redirectUri,
      },
      store,
    );
    return giteaAuthorizeUrl({
      host: cfg.host as string,
      clientId: cfg.clientId,
      redirectUri: o.redirectUri,
      scope: GITEA_SCOPE,
      state,
      challenge: await challengeS256(verifier),
    });
  }
  throw new Error('unknown-provider');
}

export type SignInResult = { ok: true; session: Session; next: string } | { ok: false; reason: SignInFailure };

/** The numeric id of the profile a provider returns, as the site publishes it. */
const uidOf = (id: unknown): { uid?: string } =>
  typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? { uid: String(id) } : {};

/** Finishes the sign-in: checks the state, exchanges the code and reads the profile. The token is never logged. */
export async function completeSignIn(
  cb: Callback,
  auth: AuthConfig | undefined,
  o: { fetch?: typeof fetch; now?: number; store?: Store | null } = {},
): Promise<SignInResult> {
  const f = o.fetch ?? fetch;
  const now = o.now ?? Date.now();
  const pending = takePending(o.store === undefined ? defaultStore() : o.store);
  if (cb.kind === 'error') return { ok: false, reason: cb.error === 'access_denied' ? 'denied' : 'exchange' };
  if (!pending || !cb.state || cb.state !== pending.state) return { ok: false, reason: 'state' };
  try {
    switch (pending.provider) {
      case 'github':
        return await finishGithub(cb.code, pending, auth, f, now);
      case 'gitlab':
        return await finishGitlab(cb.code, pending, auth, f, now);
      case 'bitbucket':
        return await finishBitbucket(cb.code, pending, auth, f, now);
      case 'azure-devops':
        return await finishAzure(cb.code, pending, auth, f, now);
      default:
        return await finishGitea(cb.code, pending, auth, f, now);
    }
  } catch (e) {
    return { ok: false, reason: e instanceof TypeError ? 'network' : 'exchange' };
  }
}

async function finishGithub(
  code: string,
  p: Pending,
  auth: AuthConfig | undefined,
  f: typeof fetch,
  now: number,
): Promise<SignInResult> {
  const proxy = findProvider(auth, 'github')?.proxy;
  if (!proxy) return { ok: false, reason: 'config' };
  const res = await f(`${proxy.replace(/\/+$/, '')}/github/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ code, redirect_uri: p.redirectUri, ...(p.verifier ? { code_verifier: p.verifier } : {}) }),
  });
  if (!res.ok) return { ok: false, reason: 'exchange' };
  const tok = (await res.json()) as { access_token?: string; scope?: string; signin_proof?: string };
  if (!tok.access_token) return { ok: false, reason: 'exchange' };
  const me = await f('https://api.github.com/user', {
    headers: { Authorization: `Bearer ${tok.access_token}`, Accept: 'application/vnd.github+json' },
  });
  if (!me.ok) return { ok: false, reason: 'profile' };
  const u = (await me.json()) as { login?: string; name?: string | null; id?: number };
  if (!u.login) return { ok: false, reason: 'profile' };
  const scope = (tok.scope ?? p.scope).replace(/,/g, ' ');
  return {
    ok: true,
    next: p.next,
    session: {
      provider: 'github',
      login: u.login,
      name: u.name || u.login,
      ...uidOf(u.id),
      token: tok.access_token,
      expiresAt: now + SESSION_MS,
      scope,
      ...(tok.signin_proof ? { signinProof: tok.signin_proof } : {}),
    },
  };
}

async function finishGitlab(
  code: string,
  p: Pending,
  auth: AuthConfig | undefined,
  f: typeof fetch,
  now: number,
): Promise<SignInResult> {
  const cfg = findProvider(auth, 'gitlab', p.host);
  if (!cfg || !p.host || !p.verifier) return { ok: false, reason: 'config' };
  const body = new URLSearchParams({
    client_id: cfg.clientId,
    code,
    grant_type: 'authorization_code',
    redirect_uri: p.redirectUri,
    code_verifier: p.verifier,
  });
  const res = await f(`https://${p.host}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body,
  });
  if (!res.ok) return { ok: false, reason: 'exchange' };
  const tok = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!tok.access_token) return { ok: false, reason: 'exchange' };
  const me = await f(`https://${p.host}/api/v4/user`, { headers: { Authorization: `Bearer ${tok.access_token}` } });
  if (!me.ok) return { ok: false, reason: 'profile' };
  const u = (await me.json()) as { username?: string; name?: string | null; id?: number };
  if (!u.username) return { ok: false, reason: 'profile' };
  const life = Math.min(SESSION_MS, (tok.expires_in ?? SESSION_MS / 1000) * 1000);
  return {
    ok: true,
    next: p.next,
    session: {
      provider: 'gitlab',
      host: p.host,
      login: u.username,
      name: u.name || u.username,
      ...uidOf(u.id),
      token: tok.access_token,
      expiresAt: now + life,
      scope: p.scope,
    },
  };
}

/** Gitea, Forgejo and Codeberg: PKCE straight from the browser, or through the sign-in service when the server does not allow CORS. */
async function finishGitea(
  code: string,
  p: Pending,
  auth: AuthConfig | undefined,
  f: typeof fetch,
  now: number,
): Promise<SignInResult> {
  const cfg = findProvider(auth, p.provider as 'gitea', p.host);
  if (!cfg || !p.host || !p.verifier) return { ok: false, reason: 'config' };
  // Encrypted instances exchange through the key service: it only gives a key for a token it saw issued to this application.
  const proxy = cfg.proxy ?? auth?.keyProxy?.replace(/\/+$/, '');
  const res = proxy
    ? await f(`${proxy}/oauth/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          provider: 'gitea',
          host: p.host,
          client_id: cfg.clientId,
          code,
          redirect_uri: p.redirectUri,
          code_verifier: p.verifier,
        }),
      })
    : await f(`https://${p.host}/login/oauth/access_token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: new URLSearchParams({
          client_id: cfg.clientId,
          code,
          grant_type: 'authorization_code',
          redirect_uri: p.redirectUri,
          code_verifier: p.verifier,
        }),
      });
  if (!res.ok) return { ok: false, reason: 'exchange' };
  const tok = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
    user?: { login?: string; name?: string; id?: number };
    key_proof?: string;
  };
  if (!tok.access_token) return { ok: false, reason: 'exchange' };
  // Through the sign-in service the profile already comes back; otherwise the server must allow this site (CORS) for its API.
  let u: { login?: string; full_name?: string | null; id?: number } = tok.user
    ? { login: tok.user.login, full_name: tok.user.name, id: tok.user.id }
    : {};
  if (!u.login) {
    const me = await f(`https://${p.host}/api/v1/user`, {
      headers: { Authorization: `Bearer ${tok.access_token}`, Accept: 'application/json' },
    });
    if (!me.ok) return { ok: false, reason: 'profile' };
    u = (await me.json()) as typeof u;
  }
  if (!u.login) return { ok: false, reason: 'profile' };
  const life = Math.min(SESSION_MS, (tok.expires_in ?? SESSION_MS / 1000) * 1000);
  return {
    ok: true,
    next: p.next,
    session: {
      provider: p.provider,
      host: p.host,
      login: u.login,
      name: u.full_name || u.login,
      ...uidOf(u.id),
      token: tok.access_token,
      expiresAt: now + life,
      scope: p.scope,
      ...(tok.key_proof ? { proof: tok.key_proof } : {}),
    },
  };
}

/** Bitbucket Cloud has no PKCE: the sign-in service holds the consumer secret and exchanges the code. */
async function finishBitbucket(
  code: string,
  p: Pending,
  auth: AuthConfig | undefined,
  f: typeof fetch,
  now: number,
): Promise<SignInResult> {
  const proxy = findProvider(auth, 'bitbucket')?.proxy;
  if (!proxy) return { ok: false, reason: 'config' };
  // For an encrypted instance this must be the service that gives the keys, so that its signature holds there.
  const res = await f(`${proxy}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ provider: 'bitbucket', code, redirect_uri: p.redirectUri }),
  });
  if (!res.ok) return { ok: false, reason: 'exchange' };
  const tok = (await res.json()) as { access_token?: string; expires_in?: number; key_proof?: string };
  if (!tok.access_token) return { ok: false, reason: 'exchange' };
  const me = await f('https://api.bitbucket.org/2.0/user', {
    headers: { Authorization: `Bearer ${tok.access_token}`, Accept: 'application/json' },
  });
  if (!me.ok) return { ok: false, reason: 'profile' };
  const u = (await me.json()) as { nickname?: string; account_id?: string; display_name?: string | null };
  // The identity is the account id; the nickname is chosen by each person and is only shown.
  const login = u.account_id;
  if (!login) return { ok: false, reason: 'profile' };
  const life = Math.min(SESSION_MS, (tok.expires_in ?? SESSION_MS / 1000) * 1000);
  return {
    ok: true,
    next: p.next,
    session: {
      provider: 'bitbucket',
      host: BITBUCKET_HOST,
      login,
      name: u.display_name || u.nickname || login,
      token: tok.access_token,
      expiresAt: now + life,
      scope: p.scope,
      ...(tok.key_proof ? { proof: tok.key_proof } : {}),
    },
  };
}

/** The claims of a JWT payload (the id token comes straight from the token endpoint over TLS, as OpenID Connect allows for the code flow). */
export function jwtClaims(jwt: string): Record<string, unknown> | null {
  const part = jwt.split('.')[1];
  if (!part) return null;
  try {
    const b = part.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b + '='.repeat((4 - (b.length % 4)) % 4));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))) as Record<
      string,
      unknown
    >;
  } catch {
    return null;
  }
}

/** Azure DevOps: Microsoft Entra with PKCE. The signed-in name comes from the id token, which must carry this application and the nonce. */
async function finishAzure(
  code: string,
  p: Pending,
  auth: AuthConfig | undefined,
  f: typeof fetch,
  now: number,
): Promise<SignInResult> {
  const cfg = findProvider(auth, 'azure-devops', undefined, p.tenant);
  if (!cfg || !p.verifier || !p.nonce) return { ok: false, reason: 'config' };
  const res = await f(
    `https://login.microsoftonline.com/${encodeURIComponent(p.tenant ?? 'organizations')}/oauth2/v2.0/token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({
        client_id: cfg.clientId,
        grant_type: 'authorization_code',
        code,
        redirect_uri: p.redirectUri,
        code_verifier: p.verifier,
        scope: AZURE_SCOPE,
      }),
    },
  );
  if (!res.ok) return { ok: false, reason: 'exchange' };
  const tok = (await res.json()) as { access_token?: string; id_token?: string; expires_in?: number };
  if (!tok.access_token || !tok.id_token) return { ok: false, reason: 'exchange' };
  const c = jwtClaims(tok.id_token);
  if (!c || c.aud !== cfg.clientId || c.nonce !== p.nonce) return { ok: false, reason: 'exchange' };
  const login = String(c.preferred_username ?? c.upn ?? c.email ?? '').trim();
  if (!login) return { ok: false, reason: 'profile' };
  const life = Math.min(SESSION_MS, (tok.expires_in ?? SESSION_MS / 1000) * 1000);
  const uid = typeof c.tid === 'string' && typeof c.oid === 'string' ? await azureIdentity(c.tid, c.oid) : undefined;
  return {
    ok: true,
    next: p.next,
    session: {
      ...(uid ? { uid } : {}),
      provider: 'azure-devops',
      host: AZURE_HOST,
      login,
      name: typeof c.name === 'string' && c.name ? c.name : login,
      token: tok.access_token,
      expiresAt: now + life,
      scope: p.scope,
    },
  };
}

/** The target that signs in with a visible provider. */
export function targetOf(p: Provider): Target {
  if (p.type === 'github') return { provider: 'github' };
  if (p.type === 'bitbucket') return { provider: 'bitbucket' };
  if (p.type === 'azure-devops') return { provider: 'azure-devops', tenant: p.tenant };
  return { provider: p.type as 'gitlab', host: p.host as string };
}
