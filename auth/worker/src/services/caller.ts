import type { Env } from '../env.types';
import type { Fetch } from '../http/fetch.types';
import { providerLogin } from '../providers/provider-login';
import { entryOf } from './accounts';
import type { AccountEntry } from './accounts.types';
import type { Caller } from './caller.types';
import { signedInAt } from './signin-proof';

/** Who is asking to read or save settings. Only GitHub and GitLab: their tokens can be tied to the application of the site. */
export async function caller(
  req: Request,
  env: Env,
  f: Fetch,
  accounts: Record<string, AccountEntry>,
): Promise<Caller | { status: number; error: string }> {
  const m = /^Bearer\s+(\S{1,2048})$/i.exec(req.headers.get('Authorization') ?? '');
  if (!m) return { status: 401, error: 'missing_token' };
  const token = m[1] as string;
  const provider = req.headers.get('X-Provider') ?? '';
  if (provider !== 'github' && provider !== 'gitlab') return { status: 403, error: 'provider_not_supported' };
  const who = await providerLogin(provider, req.headers.get('X-Host') ?? undefined, token, env, f);
  if ('error' in who) return who;
  const entry = entryOf(accounts, provider, who);
  if (!entry) return { status: 403, error: 'not_of_this_site' };
  const at =
    provider === 'gitlab' ? who.issuedAt : await signedInAt(env, token, req.headers.get('X-Signin-Proof') ?? '');
  return { account: who.key, admin: entry.admin === true, signedInAt: at };
}
