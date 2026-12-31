import type { AccessToken, TokenProvider } from '@git-wrapped/collect';

export interface AppCredentials {
  appId: string;
  privateKey: string;
  installationId?: string;
}

export interface InstallationAccess extends AccessToken {
  /** Read permissions the App lacks that do not prevent collecting. */
  missing: string[];
}

/** The GitHub App access during a build: the collection renews the token and the rest uses whichever is current. */
export interface AppTokens {
  /** All the tokens requested: none may appear in the site. */
  minted: Set<string>;
  /** For a client that renews: each call asks for a new token. `null` without App credentials. */
  provider(owner: string): TokenProvider | null;
  /** The current token of the organisation; another is only requested if there is none or it is about to expire. */
  current(owner: string): Promise<string | undefined>;
}
