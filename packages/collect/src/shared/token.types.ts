/** A token that expires and is asked for again: a GitHub App installation token lasts one hour. */

export interface AccessToken {
  token: string;
  /** Moment it stops working, in milliseconds. */
  expiresAt: number;
}
/** Asks for a new token. Whoever implements it keeps the credentials; only the token is seen here. */
export type TokenProvider = () => Promise<AccessToken>;
