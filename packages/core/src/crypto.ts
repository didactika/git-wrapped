/** Cifrado AES-GCM con WebCrypto. Funciona igual en Node 22 y en el navegador. */

const enc = new TextEncoder();
const dec = new TextDecoder();

function toB64Url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64Url(str: string): Uint8Array {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** Clave aleatoria de 256 bits en base64url. */
export function randomKey(): string {
  return toB64Url(crypto.getRandomValues(new Uint8Array(32)));
}

async function importKey(key: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', fromB64Url(key) as BufferSource, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

/** Deriva una clave por persona a partir de un secreto maestro y un identificador (HKDF). */
export async function deriveKey(master: string, id: string): Promise<string> {
  const base = await crypto.subtle.importKey('raw', fromB64Url(master) as BufferSource, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('git-wrapped'), info: enc.encode(id) }, base, 256);
  return toB64Url(bits);
}

export async function encryptJSON(value: unknown, key: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, await importKey(key), enc.encode(JSON.stringify(value)));
  const out = new Uint8Array(iv.length + ct.byteLength);
  out.set(iv, 0); out.set(new Uint8Array(ct), iv.length);
  return toB64Url(out);
}

export async function decryptJSON<T = unknown>(blob: string, key: string): Promise<T> {
  const all = fromB64Url(blob);
  const iv = all.slice(0, 12);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv as BufferSource }, await importKey(key), all.slice(12) as BufferSource);
  return JSON.parse(dec.decode(pt)) as T;
}
