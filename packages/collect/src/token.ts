/** A token that expires and is asked for again: a GitHub App installation token lasts one hour. */

export interface AccessToken {
  token: string;
  /** Moment it stops working, in milliseconds. */
  expiresAt: number;
}
/** Asks for a new token. Whoever implements it keeps the credentials; only the token is seen here. */
export type TokenProvider = () => Promise<AccessToken>;

/** Renewed when it has less than this left. */
export const RENEW_BEFORE_MS = 5 * 60_000;

/** The current token of a provider. Several reads at once share a single renewal. */
export function renewableToken(provider: TokenProvider, now: () => number = Date.now): (rejected?: string) => Promise<string> {
  let current: AccessToken | undefined;
  let pending: Promise<AccessToken> | undefined;
  return async (rejected) => {
    // If the rejected one is no longer current, another read has renewed it already.
    if (rejected && current?.token === rejected) current = undefined;
    if (current && current.expiresAt - now() >= RENEW_BEFORE_MS) return current.token;
    pending ??= provider().then((t) => (current = t)).finally(() => { pending = undefined; });
    return (await pending).token;
  };
}
