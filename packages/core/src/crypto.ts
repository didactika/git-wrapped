/**
 * Cifrado AES-GCM con WebCrypto. Funciona igual en Node 22 y en el navegador.
 *
 * Formato de un archivo (versión 2): base64url( versión (1 byte) || IV de 12 bytes || texto cifrado || etiqueta de 16 bytes ).
 * - Cada cifrado usa un IV aleatorio nuevo de 96 bits (nunca se reutiliza con la misma clave).
 * - La clave de cada persona (256 bits) se deriva con HKDF-SHA-256 del secreto maestro y su identificador.
 * - La versión y el nombre del archivo van como datos autenticados: un archivo colocado con el nombre de otro no se descifra.
 * - Los errores de descifrado son siempre el mismo mensaje: no distinguen clave errónea de datos alterados.
 */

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
  if (!B64URL.test(str) || str.length % 4 === 1) throw new Error('Valor base64url no válido.');
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** Clave aleatoria de 256 bits en base64url. */
export function randomKey(): string {
  return toB64Url(crypto.getRandomValues(new Uint8Array(KEY_BYTES)));
}

/** Comprueba que un secreto es base64url de al menos 256 bits. Lanza un error con un mensaje que no incluye el valor. */
export function assertKey(value: string, what = 'La clave'): Uint8Array {
  let bytes: Uint8Array;
  try { bytes = fromB64Url(value); } catch { throw new Error(`${what} no es base64url válido.`); }
  if (bytes.length < KEY_BYTES) throw new Error(`${what} debe tener al menos 256 bits (43 caracteres en base64url); tiene ${bytes.length * 8}.`);
  return bytes;
}

/** La clave de una persona como `CryptoKey` no extraíble: sirve para cifrar y descifrar, pero no se puede volver a leer. */
export async function importKey(key: string): Promise<CryptoKey> {
  const bytes = assertKey(key);
  if (bytes.length !== KEY_BYTES) throw new Error('La clave de cifrado debe tener exactamente 256 bits (43 caracteres en base64url).');
  return crypto.subtle.importKey('raw', bytes as BufferSource, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

/** Deriva una clave por persona a partir de un secreto maestro y un identificador (HKDF). */
export async function deriveKey(master: string, id: string): Promise<string> {
  if (!id) throw new Error('El identificador no puede estar vacío.');
  const base = await crypto.subtle.importKey('raw', assertKey(master, 'La clave maestra') as BufferSource, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('git-wrapped'), info: enc.encode(id) }, base, KEY_BYTES * 8);
  return toB64Url(bits);
}

function algorithm(iv: Uint8Array, name: string): AesGcmParams {
  if (!name) throw new Error('El nombre del archivo no puede estar vacío.');
  return { name: 'AES-GCM', iv: iv as BufferSource, tagLength: TAG_BYTES * 8, additionalData: enc.encode(`git-wrapped/enc/${VERSION}/${name}`) };
}

/** Cifra un valor para el archivo `name` (el nombre público, sin extensión). */
export async function encryptJSON(value: unknown, key: string, name: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ct = await crypto.subtle.encrypt(algorithm(iv, name), await importKey(key), enc.encode(JSON.stringify(value)));
  const out = new Uint8Array(1 + iv.length + ct.byteLength);
  out[0] = VERSION; out.set(iv, 1); out.set(new Uint8Array(ct), 1 + iv.length);
  return toB64Url(out);
}

export const DECRYPT_ERROR = 'No se pudo descifrar: la clave no es correcta o los datos están alterados.';

export async function decryptJSON<T = unknown>(blob: string, key: string | CryptoKey, name: string): Promise<T> {
  try {
    const all = fromB64Url(blob.trim());
    if (all.length < 1 + IV_BYTES + TAG_BYTES || all[0] !== VERSION) throw new Error('formato');
    const pt = await crypto.subtle.decrypt(algorithm(all.slice(1, 1 + IV_BYTES), name), typeof key === 'string' ? await importKey(key) : key, all.slice(1 + IV_BYTES) as BufferSource);
    return JSON.parse(dec.decode(pt)) as T;
  } catch {
    throw new Error(DECRYPT_ERROR);
  }
}
