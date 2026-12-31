/** The provider token is kept only while something still needs it, and revoked at the provider where the browser may ask for that. */
import type { AuthConfig } from '../../data/site.types';
import { findProvider } from './providers';
import type { Session } from './session.types';

/** Only GitHub tokens are used after the identity is confirmed: by the live update and by the administration area. */
export const keepsToken = (s: Pick<Session, 'provider'>): boolean => s.provider === 'github';

/**
 * GitHub tokens are revoked through the sign-in service, which holds the client secret; GitLab lets a public application revoke its
 * own. Gitea, Forgejo, Codeberg, Bitbucket Cloud and Azure DevOps offer no such call: their tokens expire on their own.
 */
export async function revokeToken(
  s: Pick<Session, 'provider' | 'host' | 'token'>,
  auth: AuthConfig | undefined,
  f: typeof fetch = fetch,
): Promise<void> {
  if (!s.token) return;
  try {
    if (s.provider === 'github') {
      const proxy = findProvider(auth, 'github')?.proxy;
      if (proxy)
        await f(`${proxy.replace(/\/+$/, '')}/github/revoke`, {
          method: 'POST',
          keepalive: true,
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ token: s.token }),
        });
    } else if (s.provider === 'gitlab') {
      const app = findProvider(auth, 'gitlab', s.host);
      if (app && s.host)
        await f(`https://${s.host}/oauth/revoke`, {
          method: 'POST',
          keepalive: true,
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
          body: new URLSearchParams({ client_id: app.clientId, token: s.token }),
        });
    }
  } catch {
    /* best effort: the session is forgotten here whatever the provider answers */
  }
}

/** The session as it may be kept once the identity is confirmed. */
export function releaseToken(s: Session, auth: AuthConfig | undefined, f: typeof fetch = fetch): Session {
  if (keepsToken(s) || !s.token) return s;
  void revokeToken(s, auth, f);
  const { proof: _proof, ...rest } = s;
  return { ...rest, token: '' };
}
