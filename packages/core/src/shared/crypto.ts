/**
 * AES-GCM encryption with WebCrypto. It works the same in Node 22 and in the browser.
 *
 * Format of a file (version 2): base64url( version (1 byte) || 12-byte IV || ciphertext || 16-byte tag ).
 * - Each encryption uses a new random 96-bit IV (never reused with the same key).
 * - The key of each person (256 bits) is derived with HKDF-SHA-256 from the master secret and their identifier.
 * - The version and the name of the file go as authenticated data: a file placed under the name of another is not decrypted.
 * - Decryption errors always carry the same message: they do not tell a wrong key from altered data.
 */

import { CodedError } from './messages';

const enc = new TextEncoder();
const dec = new TextDecoder();

const VERSION = 2;
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const B64URL = /^[A-Za-z0-9_-]*$/;

function toB64Url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64Url(str: string): Uint8Array {
  if (!B64URL.test(str) || str.length % 4 === 1) throw new CodedError('key.encoding', { what: '@key.theKey' });
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** Random 256-bit key in base64url. */
export function randomKey(): string {
  return toB64Url(crypto.getRandomValues(new Uint8Array(KEY_BYTES)));
}

/** Checks that a secret is base64url of at least 256 bits. Throws an error whose message does not include the value. */
export function assertKey(value: string, what = '@key.theKey'): Uint8Array {
  let bytes: Uint8Array;
  try {
    bytes = fromB64Url(value);
  } catch {
    throw new CodedError('key.encoding', { what });
  }
  if (bytes.length < KEY_BYTES) throw new CodedError('key.short', { what, bits: bytes.length * 8 });
  return bytes;
}

/** The key of a person as a non-extractable `CryptoKey`: it encrypts and decrypts, but cannot be read back. */
export async function importKey(key: string): Promise<CryptoKey> {
  const bytes = assertKey(key);
  if (bytes.length !== KEY_BYTES) throw new CodedError('key.exact');
  return crypto.subtle.importKey('raw', bytes as BufferSource, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

/** Derives a key per person from a master secret and an identifier (HKDF). */
export async function deriveKey(master: string, id: string): Promise<string> {
  if (!id) throw new CodedError('key.noId');
  const base = await crypto.subtle.importKey('raw', assertKey(master, '@key.master') as BufferSource, 'HKDF', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: enc.encode('git-wrapped'), info: enc.encode(id) },
    base,
    KEY_BYTES * 8,
  );
  return toB64Url(bits);
}

function algorithm(iv: Uint8Array, name: string): AesGcmParams {
  if (!name) throw new CodedError('file.noName');
  return {
    name: 'AES-GCM',
    iv: iv as BufferSource,
    tagLength: TAG_BYTES * 8,
    additionalData: enc.encode(`git-wrapped/enc/${VERSION}/${name}`),
  };
}

/** Encrypts a value for the file `name` (the public name, without extension). */
export async function encryptJSON(value: unknown, key: string, name: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ct = await crypto.subtle.encrypt(algorithm(iv, name), await importKey(key), enc.encode(JSON.stringify(value)));
  const out = new Uint8Array(1 + iv.length + ct.byteLength);
  out[0] = VERSION;
  out.set(iv, 1);
  out.set(new Uint8Array(ct), 1 + iv.length);
  return toB64Url(out);
}

export const DECRYPT_ERROR = 'Could not decrypt: the key is wrong or the data have been altered.';

export async function decryptJSON<T = unknown>(blob: string, key: string | CryptoKey, name: string): Promise<T> {
  try {
    const all = fromB64Url(blob.trim());
    if (all.length < 1 + IV_BYTES + TAG_BYTES || all[0] !== VERSION) throw new Error('formato');
    const pt = await crypto.subtle.decrypt(
      algorithm(all.slice(1, 1 + IV_BYTES), name),
      typeof key === 'string' ? await importKey(key) : key,
      all.slice(1 + IV_BYTES) as BufferSource,
    );
    return JSON.parse(dec.decode(pt)) as T;
  } catch {
    throw new Error(DECRYPT_ERROR);
  }
}
