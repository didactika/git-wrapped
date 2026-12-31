import type { Env } from '../env.types';
import { readBody } from '../http/body';
import { allowedOrigins } from '../http/cors';
import type { Fetch } from '../http/fetch.types';
import { UA, signal } from '../http/outgoing';
import { json } from '../http/responses';
import { giteaHosts } from '../providers/gitea';
import { accountsOf } from '../services/accounts';
import { pinnedApp, signProof } from '../services/key-proof';
import { numericId } from '../utils/numeric-id';
import { isHostname, normHost, str } from '../utils/strings';

/**
 * Exchanges the code of Gitea (PKCE, no secret) or Bitbucket Cloud (with the consumer secret) for a token.
 * The browser only uses this service when the platform does not allow CORS or demands a secret.
 */
export async function oauthToken(req: Request, env: Env, f: Fetch, cors: Record<string, string>): Promise<Response> {
  const body = await readBody(req);
  const provider = str(body?.provider);
  const code = str(body?.code);
  const redirect = str(body?.redirect_uri);
  const verifier = str(body?.code_verifier);
  if (
    !provider ||
    !code ||
    !redirect ||
    code.length > 2048 ||
    (verifier && !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier))
  )
    return json({ error: 'invalid_request' }, 400, cors);
  let redirectOrigin: string;
  try {
    redirectOrigin = new URL(redirect).origin;
  } catch {
    return json({ error: 'invalid_redirect_uri' }, 400, cors);
  }
  if (!allowedOrigins(env).includes(redirectOrigin)) return json({ error: 'redirect_uri_not_allowed' }, 400, cors);
  let res: Response;
  try {
    if (provider === 'bitbucket') {
      if (!env.BITBUCKET_CLIENT_ID || !env.BITBUCKET_CLIENT_SECRET)
        return json({ error: 'bitbucket_not_configured' }, 501, cors);
      res = await f('https://bitbucket.org/site/oauth2/access_token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          'User-Agent': UA,
          Authorization: `Basic ${btoa(`${env.BITBUCKET_CLIENT_ID}:${env.BITBUCKET_CLIENT_SECRET}`)}`,
        },
        body: new URLSearchParams({ grant_type: 'authorization_code', code }),
        signal: signal(),
      });
    } else if (provider === 'gitea') {
      const host = normHost(str(body?.host) ?? '');
      const clientId = str(body?.client_id);
      const hosts = giteaHosts(env);
      if (!host || !isHostname(host)) return json({ error: 'invalid_host' }, 400, cors);
      if (!hosts.has(host)) return json({ error: 'host_not_allowed' }, 400, cors);
      const only = hosts.get(host);
      if (!clientId || clientId.length > 200 || (only && only !== clientId))
        return json({ error: 'client_not_allowed' }, 400, cors);
      if (!verifier) return json({ error: 'invalid_request' }, 400, cors);
      res = await f(`https://${host}/login/oauth/access_token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': UA },
        body: JSON.stringify({
          client_id: clientId,
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirect,
          code_verifier: verifier,
        }),
        signal: signal(),
      });
    } else {
      return json({ error: 'invalid_provider' }, 400, cors);
    }
  } catch {
    return json({ error: 'provider_unreachable' }, 502, cors);
  }
  let data: { access_token?: unknown; expires_in?: unknown; error?: unknown } = {};
  try {
    data = (await res.json()) as typeof data;
  } catch {
    return json({ error: 'provider_error' }, 502, cors);
  }
  const token = str(data.access_token);
  if (!res.ok || !token) {
    const err = typeof data.error === 'string' && /^[a-z_]{1,64}$/.test(data.error) ? data.error : 'exchange_failed';
    return json({ error: err }, res.status >= 500 ? 502 : 400, cors);
  }
  let user: { login: string; name?: string; id?: number } | undefined;
  if (provider === 'gitea') {
    // Whoever exchanges the code also reads the profile: so the Gitea server need not allow CORS for this site.
    try {
      const me = await f(`https://${normHost(str(body?.host) ?? '')}/api/v1/user`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': UA },
        signal: signal(),
        redirect: 'manual',
      });
      const u = me.ok ? ((await me.json()) as { login?: unknown; full_name?: unknown; id?: unknown }) : {};
      const login = str(u.login);
      if (login)
        user = {
          login,
          ...(str(u.full_name) ? { name: str(u.full_name) as string } : {}),
          ...(numericId(u.id) ? { id: u.id as number } : {}),
        };
    } catch {
      /* the browser will try on its own */
    }
  }
  const app = accountsOf(env) ? pinnedApp(env, provider, normHost(str(body?.host) ?? '')) : undefined;
  const life = Math.min(8 * 3600, typeof data.expires_in === 'number' ? data.expires_in : 8 * 3600);
  const proof = app ? await signProof(env, app, token, life) : undefined;
  return json(
    {
      access_token: token,
      ...(typeof data.expires_in === 'number' ? { expires_in: data.expires_in } : {}),
      ...(user ? { user } : {}),
      ...(proof ? { key_proof: proof } : {}),
    },
    200,
    cors,
  );
}
