import type { Env } from '../env.types';
import { RateLimiter } from './rate-limiter';

const limiters = new Map<number, RateLimiter>();
/** One limiter per value of RATE_LIMIT_PER_MINUTE, shared among requests of the same process. */
export function defaultLimiter(env: Env): RateLimiter {
  const n =
    env.RATE_LIMIT_PER_MINUTE === undefined || env.RATE_LIMIT_PER_MINUTE === ''
      ? 30
      : Math.max(0, Math.floor(Number(env.RATE_LIMIT_PER_MINUTE)) || 0);
  let l = limiters.get(n);
  if (!l) {
    l = new RateLimiter(n);
    limiters.set(n, l);
  }
  return l;
}
