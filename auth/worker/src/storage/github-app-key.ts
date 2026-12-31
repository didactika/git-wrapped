import { fromBase64 } from './base64';
import { StoreError } from './store-error';

/** DER length and value: enough to wrap a PKCS#1 key. */
const der = (tag: number, body: number[]): number[] => {
  const n = body.length;
  const length = n < 0x80 ? [n] : n < 0x100 ? [0x81, n] : [0x82, n >> 8, n & 0xff];
  return [tag, ...length, ...body];
};

/** GitHub gives the key of an App as PKCS#1 (“RSA PRIVATE KEY”) and Web Crypto only reads PKCS#8: both are accepted. */
export async function appKey(pem: string): Promise<CryptoKey> {
  const m = /-----BEGIN (RSA )?PRIVATE KEY-----([\s\S]+?)-----END (?:RSA )?PRIVATE KEY-----/.exec(
    pem.replace(/\\n/g, '\n'),
  );
  if (!m) throw new StoreError('the private key of the App is not a PEM key', 'key');
  let bytes = fromBase64(m[2] as string);
  const rsa = [0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00];
  if (m[1]) bytes = new Uint8Array(der(0x30, [0x02, 0x01, 0x00, ...rsa, ...der(0x04, [...bytes])]));
  return crypto.subtle.importKey('pkcs8', bytes, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
}
