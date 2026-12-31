import type { RateLimiter } from './http/rate-limiter';
import type { Fetch } from './http/fetch.types';
import type { SettingsStore } from './storage/store.types';

export interface HandleOptions {
  /** Address of the client, for the rate limit. */
  ip?: string;
  fetch?: Fetch;
  limiter?: RateLimiter;
  now?: number;
  /** A store other than the repository of GitHub (container service only). */
  store?: SettingsStore;
}
