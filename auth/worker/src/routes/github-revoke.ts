import type { Env } from '../env.types';
import { readBody } from '../http/body';
import type { Fetch } from '../http/fetch.types';
import { UA, signal } from '../http/outgoing';
import { json } from '../http/responses';
import { str } from '../utils/strings';

/**
 * Revokes a GitHub App token. With the application's credentials GitHub only lets the tokens issued to it be revoked.
 */
export async function githubRevoke(req: Request, env: Env, f: Fetch, cors: Record<string, string>): Promise<Response> {
  const id = env.GITHUB_CLIENT_ID;
  const secret = env.GITHUB_CLIENT_SECRET;
  if (!id || !secret) return json({ error: 'github_not_configured' }, 501, cors);
  const token = str((await readBody(req))?.token);
  if (!token || token.length > 2048 || /\s/.test(token)) return json({ error: 'invalid_request' }, 400, cors);
  let res: Response;
  try {
    res = await f(`https://api.github.com/applications/${encodeURIComponent(id)}/token`, {
      method: 'DELETE',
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
    return json({ error: 'provider_unreachable' }, 502, cors);
  }
  if (res.status === 404 || res.status === 422) return json({ error: 'invalid_token' }, 401, cors);
  if (res.status !== 204) return json({ error: 'provider_error' }, 502, cors);
  return json({ revoked: true }, 200, cors);
}
