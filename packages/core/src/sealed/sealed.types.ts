/** What an envelope is bound to. */
export interface Binding {
  name: string;
  type: string;
  host: string;
}
/** What is stored. `type` and `host` say what it was sealed for; `saved` is informative. */
export interface SealedCredential extends Binding {
  v: number;
  kid: string;
  epk: string;
  iv: string;
  ct: string;
  saved: string;
}

export interface PublicKey {
  key: CryptoKey;
  raw: Uint8Array<ArrayBuffer>;
  kid: string;
}
export interface PrivateKey {
  key: CryptoKey;
  raw: Uint8Array<ArrayBuffer>;
  kid: string;
}
