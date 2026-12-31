import type { Env } from '../env.types';
import { readBody } from '../http/body';
import type { Fetch } from '../http/fetch.types';
import { json } from '../http/responses';
import { GITEA_FAMILY } from '../providers/gitea';
import { providerLogin } from '../providers/provider-login';
import { accountsOf, entryOf } from '../services/accounts';
import { pinnedApp, proofHolds } from '../services/key-proof';
import { normHost, str } from '../utils/strings';

export async function key(req: Request, env: Env, f: Fetch, cors: Record<string, string>): Promise<Response> {
  const m = /^Bearer\s+(\S{1,2048})$/i.exec(req.headers.get('Authorization') ?? '');
  if (!m) return json({ error: 'missing_token' }, 401, cors);
  const body = await readBody(req);
  const provider = str(body?.provider);
  if (!provider) return json({ error: 'invalid_request' }, 400, cors);
  const accounts = accountsOf(env)?.accounts;
  if (!accounts) return json({ error: 'accounts_not_configured' }, 501, cors);
  if (provider === 'bitbucket' || GITEA_FAMILY.has(provider)) {
    const host = str(body?.host) ? normHost(str(body?.host) as string) : provider === 'codeberg' ? 'codeberg.org' : '';
    const app = pinnedApp(env, provider === 'bitbucket' ? 'bitbucket' : 'gitea', host);
    if (!app || !(await proofHolds(env, app, m[1] as string, str(body?.proof) ?? '')))
      return json({ error: 'invalid_token' }, 401, cors);
  }
  const who = await providerLogin(provider, str(body?.host), m[1] as string, env, f);
  if ('error' in who) return json({ error: who.error }, who.status, cors);
  const entry = entryOf(accounts, provider, who);
  if (entry && entry.admin === true && entry.file === undefined && entry.key === undefined)
    return json({ admin: true }, 200, cors);
  if (!entry || typeof entry.file !== 'string' || typeof entry.key !== 'string')
    return json({ error: 'not_found' }, 404, cors);
  return json({ file: entry.file, key: entry.key, admin: entry.admin === true }, 200, cors);
}
