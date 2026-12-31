/** The platform that signed the visitor in, or how a demo or a personal link entered. */
export type Provider =
  'github' | 'gitlab' | 'gitea' | 'forgejo' | 'codeberg' | 'bitbucket' | 'azure-devops' | 'demo' | 'link';

export type Role = 'person' | 'admin';

/** `key` travels only from where it is read to the key store (`keystore.ts`): a stored session never carries it. */
export interface Access {
  file: string;
  key?: string;
  admin?: boolean;
}

export interface Session {
  provider: Provider;
  host?: string;
  login: string;
  name: string;
  /** The stable identity of the account, compared with the one the site publishes (see `IndexAccount.uid`). */
  uid?: string;
  /** OAuth token. Empty for the demo, for personal links and once nothing needs it any more. */
  token: string;
  /** Milliseconds since the epoch. */
  expiresAt: number;
  /** Gitea family and Bitbucket: what the sign-in service signed at the exchange; it asks for it before giving a key. */
  proof?: string;
  /** GitHub where the administration saves: the moment of this sign-in, signed by the sign-in service. */
  signinProof?: string;
  /** OAuth scopes granted, separated by spaces. */
  scope?: string;
  /** Only for the demo: the one role the visitor entered with. */
  role?: Role;
  /** Encrypted instances: the personal file and key returned after sign-in or read from a personal link. */
  access?: Access;
  /** Encrypted instance and the sign-in has no Wrapped in the data (it may still administer). */
  denied?: boolean;
}

export interface Pending {
  state: string;
  provider: Exclude<Provider, 'demo' | 'link'>;
  host?: string;
  tenant?: string;
  nonce?: string;
  verifier?: string;
  scope: string;
  next: string;
  redirectUri: string;
}

export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
