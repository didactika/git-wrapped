import type { Env } from '../env.types';
import { b64url, hmacKey } from '../utils/crypto';

/** `<seconds>.<signature>`: that this token came out of a sign-in of that moment. The key is derived from the client secret. */
export async function signinProof(env: Env, token: string, at: number): Promise<string> {
  const derived = await crypto.subtle.sign(
    'HMAC',
    await hmacKey(env.GITHUB_CLIENT_SECRET ?? ''),
    new TextEncoder().encode('git-wrapped/signin-proof/v1'),
  );
  const key = await crypto.subtle.importKey('raw', derived, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const digest = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
  return `${at}.${b64url(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`signin|${digest}|${at}`)))}`;
}
/** The moment of the sign-in a proof names, if the signature is of this service and of this token. */
export async function signedInAt(env: Env, token: string, proof: string): Promise<number | undefined> {
  const at = Number(proof.split('.')[0]);
  if (!Number.isSafeInteger(at) || at <= 0) return undefined;
  const want = await signinProof(env, token, at);
  let diff = proof.length ^ want.length;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ (proof.charCodeAt(i) || 0);
  return diff === 0 ? at : undefined;
}
