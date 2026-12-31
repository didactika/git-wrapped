/** In-memory rate limiter with a fixed window. No dependencies: it works the same in Workers, Deno and Node. */
export class RateLimiter {
  private hits = new Map<string, { count: number; reset: number }>();
  constructor(
    private max: number,
    private windowMs = 60_000,
  ) {}

  /** Records a request. Returns the seconds left before trying again, or 0 if it passes. */
  check(key: string, now = Date.now()): number {
    if (this.max <= 0) return 0;
    if (this.hits.size > 10_000) for (const [k, v] of this.hits) if (v.reset <= now) this.hits.delete(k);
    if (this.hits.size > 50_000) this.hits.clear();
    let h = this.hits.get(key);
    if (!h || h.reset <= now) {
      h = { count: 0, reset: now + this.windowMs };
      this.hits.set(key, h);
    }
    h.count++;
    return h.count > this.max ? Math.max(1, Math.ceil((h.reset - now) / 1000)) : 0;
  }
}
