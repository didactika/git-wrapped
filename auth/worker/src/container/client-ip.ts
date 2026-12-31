import type { IncomingMessage } from 'node:http';

/** Address of the client. Behind a trusted proxy the entry the proxy added is taken, never the one the client wrote. */
export function clientIp(req: IncomingMessage, trustedProxies: number): string {
  if (trustedProxies > 0) {
    const xff = String(req.headers['x-forwarded-for'] ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const ip = xff[xff.length - trustedProxies];
    if (ip) return ip;
  }
  return req.socket.remoteAddress ?? 'unknown';
}
