/**
 * Credentials the administration saves, sealed so that whoever stores them cannot read them: the sign-in service has only the public
 * key and the build alone has the private one. Web Crypto only, the same in Workers, Node and browsers.
 *
 * Envelope (version 1): an ephemeral ECDH P-256 key for each save, HKDF-SHA-256 over the shared secret (salt: ephemeral key and
 * recipient key) and AES-256-GCM with a random 96-bit IV. The name of the variable, the type of the source and its server are
 * authenticated data: an envelope cannot be used under another name or for another server.
 */
import { sourceCredentials } from './credentials';
import { CodedError } from '../shared/messages';
import { defaultHostOf, normalizeHost } from '../platforms';
import { ENV_NAME, HOSTNAME } from '../shared/security';

export const SEALED_VERSION = 1;
/** The most a credential may weigh, in bytes of UTF-8. */
export const MAX_CREDENTIAL_BYTES = 16 * 1024;
/** Folder of the envelopes, beside the settings. */
export const CREDENTIALS_FOLDER = 'credentials';

/** What an envelope is bound to. */
export interface Binding { name: string; type: string; host: string }
/** What is stored. `type` and `host` say what it was sealed for; `saved` is informative. */
export interface SealedCredential extends Binding { v: number; kid: string; epk: string; iv: string; ct: string; saved: string }

const enc = new TextEncoder();
const CURVE = { name: 'ECDH', namedCurve: 'P-256' } as const;
const INFO = enc.encode('git-wrapped/sealed/1');

const b64url = (bytes: ArrayBuffer | Uint8Array): string => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s: string): Uint8Array<ArrayBuffer> => {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new Error('not base64url');
  return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
};
/** The identifier of a key pair: the start of the SHA-256 of its public key. */
const keyId = async (publicRaw: Uint8Array<ArrayBuffer>): Promise<string> =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', publicRaw)).slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');

export interface PublicKey { key: CryptoKey; raw: Uint8Array<ArrayBuffer>; kid: string }
export interface PrivateKey { key: CryptoKey; raw: Uint8Array<ArrayBuffer>; kid: string }

/** A new pair, each one line of base64url: the public one as the raw point, the private one as PKCS#8. */
export async function generateSealingKeys(): Promise<{ publicKey: string; privateKey: string; kid: string }> {
  const pair = await crypto.subtle.generateKey(CURVE, true, ['deriveBits']);
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  return { publicKey: b64url(raw), privateKey: b64url(await crypto.subtle.exportKey('pkcs8', pair.privateKey)), kid: await keyId(raw) };
}

/** Rejects, without repeating it, whatever is not a public key of this kind (a private one included). */
export async function readPublicKey(text: string): Promise<PublicKey> {
  const raw = fromB64url(text.trim());
  return { key: await crypto.subtle.importKey('raw', raw, CURVE, false, []), raw, kid: await keyId(raw) };
}

export async function readPrivateKey(text: string): Promise<PrivateKey> {
  const pkcs8 = fromB64url(text.trim());
  // The public point, which names the pair, can only be read from an extractable copy.
  const { x = '', y = '' } = await crypto.subtle.exportKey('jwk', await crypto.subtle.importKey('pkcs8', pkcs8, CURVE, true, ['deriveBits']));
  const raw = new Uint8Array([4, ...fromB64url(x), ...fromB64url(y)]);
  return { key: await crypto.subtle.importKey('pkcs8', pkcs8, CURVE, false, ['deriveBits']), raw, kid: await keyId(raw) };
}

/** The AES key that an ECDH pair and the two public points give. */
async function contentKey(mine: CryptoKey, theirs: CryptoKey, ephemeral: Uint8Array, recipient: Uint8Array, use: 'encrypt' | 'decrypt'): Promise<CryptoKey> {
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, mine, 256);
  const base = await crypto.subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array([...ephemeral, ...recipient]), info: INFO }, base, { name: 'AES-GCM', length: 256 }, false, [use]);
}

const aes = (iv: Uint8Array<ArrayBuffer>, kid: string, b: Binding): AesGcmParams =>
  ({ name: 'AES-GCM', iv, tagLength: 128, additionalData: enc.encode(JSON.stringify(['git-wrapped/sealed', SEALED_VERSION, kid, b.name, b.type, b.host])) });

export async function seal(value: string, to: PublicKey, binding: Binding, now: Date = new Date()): Promise<SealedCredential> {
  const pair = await crypto.subtle.generateKey(CURVE, false, ['deriveBits']);
  const epk = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await contentKey(pair.privateKey, to.key, epk, to.raw, 'encrypt');
  const ct = await crypto.subtle.encrypt(aes(iv, to.kid, binding), key, enc.encode(value));
  const { name, type, host } = binding;
  return { v: SEALED_VERSION, kid: to.kid, epk: b64url(epk), iv: b64url(iv), ct: b64url(ct), name, type, host, saved: now.toISOString() };
}

/**
 * The value of an envelope for the source that `binding` describes. The failures name the variable and nothing else:
 * `credential.version`, `credential.wrongKey` (no private key of its identifier) and `credential.sealed` (altered, or sealed for
 * something else).
 */
export async function open(sealed: SealedCredential, keys: readonly PrivateKey[], binding: Binding): Promise<string> {
  const variable = binding.name;
  if (sealed.v !== SEALED_VERSION) throw new CodedError('credential.version', { variable });
  const mine = keys.find((k) => k.kid === sealed.kid);
  if (!mine) throw new CodedError('credential.wrongKey', { variable });
  try {
    const epk = fromB64url(sealed.epk);
    const key = await contentKey(mine.key, await crypto.subtle.importKey('raw', epk, CURVE, false, []), epk, mine.raw, 'decrypt');
    return new TextDecoder('utf-8', { fatal: true }).decode(await crypto.subtle.decrypt(aes(fromB64url(sealed.iv), mine.kid, binding), key, fromB64url(sealed.ct)));
  } catch {
    throw new CodedError('credential.sealed', { variable });
  }
}

/** Whether something read from a store has the shape of an envelope. Its contents are checked by `open`. */
export function isSealed(v: unknown): v is SealedCredential {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return typeof o.v === 'number' && ['kid', 'epk', 'iv', 'ct', 'name', 'type', 'host', 'saved'].every((k) => typeof o[k] === 'string');
}

/**
 * Variables that are never a source credential, whatever a source says: the keys of the instance, of its App, of its databases and
 * of the sign-in service.
 */
const RESERVED = /^(WRAPPED_MASTER_KEY|GITHUB_APP_|GITHUB_CLIENT_|BITBUCKET_CLIENT_|GW_|ANALYTICS_|SETTINGS_|ACCOUNTS|CREDENTIALS_)|_FILE$/i;
export const isStorableName = (name: string): boolean => name.length <= 100 && ENV_NAME.test(name) && !RESERVED.test(name);

/** The server a source sends its credential to, in lower case. */
export function credentialHost(source: object): string {
  const s = source as { type?: string; host?: string; url?: string };
  if (s.type === 'git-remote') {
    const url = String(s.url ?? '');
    const scp = /^[^/@]+@([^/:]+):/.exec(url);
    if (scp) return (scp[1] as string).toLowerCase();
    try { return new URL(url).host.toLowerCase(); } catch { return ''; }
  }
  return normalizeHost(s.host ?? '') || defaultHostOf(s.type ?? '');
}

/** A binding as whoever saves it may write it: a storable name, and a type and a server that look like ones. */
export const isBinding = (b: { name?: unknown; type?: unknown; host?: unknown }): b is Binding =>
  typeof b.name === 'string' && isStorableName(b.name)
  && typeof b.type === 'string' && /^[a-z][a-z-]{0,30}$/.test(b.type)
  && typeof b.host === 'string' && b.host.length <= 255 && HOSTNAME.test(b.host) && b.host === b.host.toLowerCase();

/**
 * The credentials these sources declare, with what each is bound to. One name declared by sources of different types or servers is
 * `shared`: a value saved under it would reach a server it was not typed for, so none is saved or used.
 */
export function credentialBindings(sources: readonly object[]): Map<string, Binding & { shared: boolean; multiline: boolean }> {
  const out = new Map<string, Binding & { shared: boolean; multiline: boolean }>();
  for (const source of sources) {
    const type = String((source as { type?: unknown }).type ?? '');
    const host = credentialHost(source);
    for (const { field, name } of sourceCredentials(source)) {
      const was = out.get(name);
      const multiline = field === 'ssh_key_env' || field === 'known_hosts_env';
      if (was) was.shared ||= was.type !== type || was.host !== host;
      else out.set(name, { name, type, host, shared: false, multiline });
    }
  }
  return out;
}

/** The envelope a store keeps under `name`, or undefined when the text is not one of that name. */
export function parseSealed(text: string, name: string): SealedCredential | undefined {
  try {
    const v: unknown = JSON.parse(text);
    return isSealed(v) && v.name === name ? v : undefined;
  } catch {
    return undefined;
  }
}
