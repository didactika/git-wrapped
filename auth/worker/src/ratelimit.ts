/** Limitador de ritmo en memoria, por ventana fija. Sin dependencias: sirve igual en Workers, Deno y Node. */
export class RateLimiter {
  private hits = new Map<string, { count: number; reset: number }>();
  constructor(private max: number, private windowMs = 60_000) {}

  /** Registra una petición. Devuelve los segundos que faltan para poder volver a intentarlo, o 0 si pasa. */
  check(key: string, now = Date.now()): number {
    if (this.max <= 0) return 0;
    if (this.hits.size > 10_000) for (const [k, v] of this.hits) if (v.reset <= now) this.hits.delete(k);
    if (this.hits.size > 50_000) this.hits.clear();
    let h = this.hits.get(key);
    if (!h || h.reset <= now) { h = { count: 0, reset: now + this.windowMs }; this.hits.set(key, h); }
    h.count++;
    return h.count > this.max ? Math.max(1, Math.ceil((h.reset - now) / 1000)) : 0;
  }
}
