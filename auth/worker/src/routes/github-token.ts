import type { Env } from '../env.types';
import { readBody } from '../http/body';
import { allowedOrigins } from '../http/cors';
import type { Fetch } from '../http/fetch.types';
import { UA, signal } from '../http/outgoing';
import { json } from '../http/responses';
import { signinProof } from '../services/signin-proof';
import { str } from '../utils/strings';

export async function githubToken(
  req: Request,
  env: Env,
  f: Fetch,
  cors: Record<string, string>,
  saves: boolean,
): Promise<Response> {
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return json({ error: 'github_not_configured' }, 501, cors);
  const body = await readBody(req);
  const code = str(body?.code);
  const redirect = str(body?.redirect_uri);
  const verifier = str(body?.code_verifier);
  if (!code || !redirect || code.length > 256 || (verifier && !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)))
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
    res = await f('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': UA },
      body: JSON.stringify({
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: redirect,
        ...(verifier ? { code_verifier: verifier } : {}),
      }),
      signal: signal(),
    });
  } catch {
    return json({ error: 'provider_unreachable' }, 502, cors);
  }
  let data: { access_token?: unknown; scope?: unknown; error?: unknown } = {};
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
  // Where settings are saved, changing who sees what asks for a recent sign-in: the moment of this one is signed here.
  const proof = saves ? await signinProof(env, token, Math.floor(Date.now() / 1000)) : undefined;
  return json(
    {
      access_token: token,
      scope: typeof data.scope === 'string' ? data.scope : '',
      ...(proof ? { signin_proof: proof } : {}),
    },
    200,
    cors,
  );
}
