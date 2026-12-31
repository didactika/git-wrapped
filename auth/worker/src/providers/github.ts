import type { Env } from '../env.types';
import type { Fetch } from '../http/fetch.types';
import { UA, signal } from '../http/outgoing';
import { numericId } from '../utils/numeric-id';
import { str } from '../utils/strings';

/**
 * Checks that the GitHub token was issued to the configured application (the GitHub App of the sign-in) and not to another
 * OAuth application of the same person. It uses `POST /applications/{client_id}/token`, authenticated with the client id and its secret:
 * GitHub answers 404 if the token is not valid or belongs to another application. The answer must also name the configured application:
 * without it, it is not accepted. Returns the login and identifier of the owner if given.
 */
export async function verifyGithubToken(
  token: string,
  env: Env,
  f: Fetch,
): Promise<{ login?: string; id?: string } | { status: number; error: string }> {
  const id = env.GITHUB_CLIENT_ID;
  const secret = env.GITHUB_CLIENT_SECRET;
  if (!id || !secret) return { status: 501, error: 'github_not_configured' };
  let res: Response;
  try {
    res = await f(`https://api.github.com/applications/${encodeURIComponent(id)}/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${btoa(`${id}:${secret}`)}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'User-Agent': UA,
      },
      body: JSON.stringify({ access_token: token }),
      signal: signal(),
    });
  } catch {
    return { status: 502, error: 'provider_unreachable' };
  }
  // 404: token that does not exist, expired or of another application. 422: a format GitHub does not recognise as a token.
  if (res.status === 404 || res.status === 422) return { status: 401, error: 'invalid_token' };
  // 401 or 403: GitHub rejects the application's own credentials (or the rate limit): a failure of the deployment, not of the person.
  if (!res.ok) return { status: 502, error: 'provider_error' };
  let data: { app?: { client_id?: unknown }; user?: { login?: unknown; id?: unknown } } = {};
  try {
    data = (await res.json()) as typeof data;
  } catch {
    return { status: 502, error: 'provider_error' };
  }
  const appId = data?.app?.client_id;
  if (typeof appId !== 'string' || appId.toLowerCase() !== id.toLowerCase())
    return { status: 401, error: 'invalid_token' };
  return { login: str(data.user?.login), id: numericId(data.user?.id) };
}
