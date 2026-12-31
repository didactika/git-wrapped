import type { Fetch } from '../http/fetch.types';
import { UA, signal } from '../http/outgoing';

/**
 * Checks that the GitLab token was issued to the configured application. A personal token belongs to none and is rejected.
 * Gives the moment the token was issued: the site asks for one at each sign-in and renews none.
 */
export async function verifyGitlabToken(
  token: string,
  host: string,
  clientId: string,
  f: Fetch,
): Promise<{ status: number; error: string } | { createdAt?: number }> {
  let res: Response;
  try {
    res = await f(`https://${host}/oauth/token/info`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': UA },
      signal: signal(),
      redirect: 'manual',
    });
  } catch {
    return { status: 502, error: 'provider_unreachable' };
  }
  if (res.status >= 500) return { status: 502, error: 'provider_error' };
  if (res.status !== 200) return { status: 401, error: 'invalid_token' };
  let info: { application?: { uid?: unknown } | null; created_at?: unknown } = {};
  try {
    info = (await res.json()) as typeof info;
  } catch {
    return { status: 502, error: 'provider_error' };
  }
  if (info?.application?.uid !== clientId) return { status: 401, error: 'invalid_token' };
  return { createdAt: typeof info.created_at === 'number' ? info.created_at : undefined };
}
