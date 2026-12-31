import type { Env } from '../env.types';
import type { Fetch } from '../http/fetch.types';
import { UA, signal } from '../http/outgoing';
import { list } from '../utils/strings';

const AZURE_DEVOPS_RESOURCE = '499b84ac-1321-427f-aa17-267ca6975798';
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Content of a JWT (signature not checked): only used to read which application it was issued to after the API itself accepted the token. */
function jwtPayload(token: string): Record<string, unknown> | null {
  const part = token.split('.')[1];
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

/**
 * Checks that an Azure DevOps (Microsoft Entra) token was issued to the configured application, for Azure DevOps, in an
 * allowed tenant, and has not expired. The Azure DevOps API itself checks the signature when it accepts the token in the profile request.
 * The person is identified only by `tid` + `oid`, which cannot change; never by the e-mail, `preferred_username` or `upn`.
 */
export async function azureLogin(
  token: string,
  env: Env,
  f: Fetch,
): Promise<{ key: string } | { status: number; error: string }> {
  const id = env.AZURE_CLIENT_ID;
  if (!id) return { status: 501, error: 'azure_not_configured' };
  const tenants = list(env.AZURE_TENANTS)
    .map((t) => t.toLowerCase())
    .filter((t) => GUID.test(t));
  if (!tenants.length) return { status: 501, error: 'azure_tenants_not_configured' };
  const c = jwtPayload(token);
  if (!c) return { status: 401, error: 'invalid_token' };
  const app = String(c.appid ?? c.azp ?? '').toLowerCase();
  if (app !== id.toLowerCase() || String(c.aud ?? '').toLowerCase() !== AZURE_DEVOPS_RESOURCE)
    return { status: 401, error: 'invalid_token' };
  if (typeof c.exp !== 'number' || c.exp * 1000 < Date.now()) return { status: 401, error: 'invalid_token' };
  const tid = String(c.tid ?? '').toLowerCase();
  const oid = String(c.oid ?? '').toLowerCase();
  if (!tenants.includes(tid)) return { status: 401, error: 'tenant_not_allowed' };
  if (!GUID.test(oid)) return { status: 401, error: 'invalid_token' };
  let res: Response;
  try {
    res = await f('https://app.vssps.visualstudio.com/_apis/profile/profiles/me?api-version=7.1', {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': UA },
      signal: signal(),
      redirect: 'manual',
    });
  } catch {
    return { status: 502, error: 'provider_unreachable' };
  }
  // Azure DevOps answers 203 with its sign-in page to a token it does not accept: only a 200 with a profile counts.
  if (res.status === 203 || (res.status >= 300 && res.status < 500)) return { status: 401, error: 'invalid_token' };
  if (res.status !== 200) return { status: 502, error: 'provider_error' };
  try {
    await res.json();
  } catch {
    return { status: 401, error: 'invalid_token' };
  }
  return { key: `azure-devops:${tid}:${oid}` };
}
