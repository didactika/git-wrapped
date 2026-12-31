import type { Env } from '../env.types';
import { giteaHosts } from '../providers/gitea';
import { b64url, hmacKey } from '../utils/crypto';
import { accountsOf } from './accounts';

/*
 * Gitea and Bitbucket do not say which application a token was issued to. As this service does the exchange with the configured application,
 * it signs the token there (HMAC) and /key demands that signature: a token of another application, or a personal one, gets no key. It stores nothing;
 * the signing key is derived from the accounts secrets for this single use.
 */
/** Own key of the signatures, derived from the accounts: the secret is not used directly as a key. */
async function proofKey(env: Env): Promise<CryptoKey> {
  const derived = await crypto.subtle.sign(
    'HMAC',
    await hmacKey(accountsOf(env)?.secret ?? ''),
    new TextEncoder().encode('git-wrapped/key-proof/v2'),
  );
  return crypto.subtle.importKey('raw', derived, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}
async function mac(env: Env, app: string, token: string, exp: number): Promise<string> {
  const digest = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
  return b64url(
    await crypto.subtle.sign(
      'HMAC',
      await proofKey(env),
      new TextEncoder().encode(`key-proof|${app}|${digest}|${exp}`),
    ),
  );
}
/** The application required for a platform, or `undefined` if the service configuration does not fix it. */
export function pinnedApp(env: Env, provider: string, host: string): string | undefined {
  if (provider === 'bitbucket') return env.BITBUCKET_CLIENT_ID ? `bitbucket|${env.BITBUCKET_CLIENT_ID}` : undefined;
  const id = giteaHosts(env).get(host);
  return id ? `gitea|${host}|${id}` : undefined;
}
export async function signProof(env: Env, app: string, token: string, seconds: number): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + seconds;
  return `${exp}.${await mac(env, app, token, exp)}`;
}
export async function proofHolds(env: Env, app: string, token: string, proof: string): Promise<boolean> {
  const [e = '', sig = ''] = proof.split('.');
  const exp = Number(e);
  if (!Number.isInteger(exp) || exp * 1000 < Date.now()) return false;
  const want = await mac(env, app, token, exp);
  let diff = sig.length ^ want.length;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ (sig.charCodeAt(i) || 0);
  return diff === 0;
}
