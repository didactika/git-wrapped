import type { Env } from '../env.types';
import type { Fetch } from '../http/fetch.types';
import { UA, signal } from '../http/outgoing';
import { numericId } from '../utils/numeric-id';
import { isHostname, normHost, str } from '../utils/strings';
import { azureLogin } from './azure-devops';
import { GITEA_FAMILY, giteaHosts } from './gitea';
import { verifyGithubToken } from './github';
import { verifyGitlabToken } from './gitlab';
import { hostClients } from './host-clients';

/** Asks the provider who owns the token. Returns the lookup key of the account or an error status. */
export async function providerLogin(
  provider: string,
  host: string | undefined,
  token: string,
  env: Env,
  f: Fetch,
): Promise<{ key: string; id?: string; issuedAt?: number } | { status: number; error: string }> {
  let url: string;
  let issuedAt: number | undefined;
  let accountKey: (login: string) => string;
  let field: 'login' | 'username' | 'account_id' = 'username';
  if (provider === 'github') {
    // Before trusting the token, check that this application issued it: a valid token of another application does not serve.
    const checked = await verifyGithubToken(token, env, f);
    if ('error' in checked) return checked;
    if (checked.login && checked.id) return { key: `github:${checked.login.toLowerCase()}`, id: checked.id };
    url = 'https://api.github.com/user';
    accountKey = (l) => `github:${l}`;
    field = 'login';
  } else if (provider === 'gitlab') {
    const h = host ? normHost(host) : '';
    if (!h || !isHostname(h)) return { status: 400, error: 'invalid_host' };
    const hosts = hostClients(env.GITLAB_HOSTS);
    if (!hosts.has(h)) return { status: 400, error: 'host_not_allowed' };
    const clientId = hosts.get(h);
    if (!clientId) return { status: 501, error: 'gitlab_client_not_configured' };
    const checked = await verifyGitlabToken(token, h, clientId, f);
    if ('error' in checked) return checked;
    issuedAt = checked.createdAt;
    url = `https://${h}/api/v4/user`;
    accountKey = (l) => `gitlab:${h}:${l}`;
  } else if (GITEA_FAMILY.has(provider)) {
    // Gitea, Forgejo and Codeberg share the key (“gitea:host:login”). Codeberg without a server is codeberg.org.
    const h = host ? normHost(host) : provider === 'codeberg' ? 'codeberg.org' : '';
    if (!h || !isHostname(h)) return { status: 400, error: 'invalid_host' };
    if (!giteaHosts(env).has(h)) return { status: 400, error: 'host_not_allowed' };
    url = `https://${h}/api/v1/user`;
    accountKey = (l) => `gitea:${h}:${l}`;
    field = 'login';
  } else if (provider === 'bitbucket') {
    if (!env.BITBUCKET_CLIENT_ID) return { status: 501, error: 'bitbucket_not_configured' };
    url = 'https://api.bitbucket.org/2.0/user';
    accountKey = (l) => `bitbucket:bitbucket.org:${l}`;
    // Each person chooses the `nickname` and it is not unique: the identity is `account_id`, with no alternative.
    field = 'account_id';
  } else if (provider === 'azure-devops') {
    return azureLogin(token, env, f);
  } else {
    return { status: 400, error: 'invalid_provider' };
  }
  let res: Response;
  try {
    res = await f(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': UA },
      signal: signal(),
      redirect: 'manual',
    });
  } catch {
    return { status: 502, error: 'provider_unreachable' };
  }
  if (res.status === 401 || res.status === 403) return { status: 401, error: 'invalid_token' };
  if (!res.ok) return { status: 502, error: 'provider_error' };
  let user: { login?: unknown; username?: unknown; account_id?: unknown; id?: unknown } = {};
  try {
    user = (await res.json()) as typeof user;
  } catch {
    return { status: 502, error: 'provider_error' };
  }
  const login = str(user[field]);
  if (!login) return { status: 502, error: 'provider_error' };
  return { key: accountKey(login.toLowerCase()), id: numericId(user.id), issuedAt };
}
