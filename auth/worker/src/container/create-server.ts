import { createServer, type IncomingMessage, type Server } from 'node:http';
import { handle } from '../app';
import type { Env } from '../env.types';
import { RateLimiter } from '../http/rate-limiter';
import { ADMIN_ROUTES, bodyLimit } from '../routes/admin/admin.limits';
import type { SettingsStore } from '../storage/store.types';
import { clientIp } from './client-ip';

const MAX_BODY = 8 * 1024;

async function readBody(req: IncomingMessage): Promise<Buffer | null> {
  const path = (req.url ?? '').split('?')[0] as string;
  const max = ADMIN_ROUTES.includes(path) ? bodyLimit(path) : MAX_BODY;
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > max) return null;
    chunks.push(c as Buffer);
  }
  return Buffer.concat(chunks);
}

const ROUTES = [
  '/github/token',
  '/github/revoke',
  '/oauth/token',
  '/key',
  '/health',
  '/health/settings',
  ...ADMIN_ROUTES,
];

/** Log line of an unexpected failure, with nothing the client wrote outside the known routes. */
function errorLine(req: IncomingMessage, e: unknown): string {
  const path = (req.url ?? '').split('?')[0] as string;
  return `internal error: ${req.method} ${ROUTES.includes(path) ? path : '(other route)'} ${e instanceof Error ? e.name : typeof e}`;
}

export function createAuthServer(
  env: Env,
  o: { trustedProxies?: number; fetch?: typeof fetch; store?: SettingsStore } = {},
): Server {
  const limiter = new RateLimiter(
    env.RATE_LIMIT_PER_MINUTE === undefined || env.RATE_LIMIT_PER_MINUTE === ''
      ? 30
      : Math.max(0, Math.floor(Number(env.RATE_LIMIT_PER_MINUTE)) || 0),
  );
  const server = createServer(async (req, res) => {
    try {
      const body =
        req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS' ? undefined : await readBody(req);
      if (body === null) {
        res.writeHead(413, { 'Content-Type': 'application/json' }).end('{"error":"payload_too_large"}');
        return;
      }
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers))
        if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
      const r = await handle(
        new Request(`http://${req.headers.host ?? 'localhost'}${req.url ?? '/'}`, {
          method: req.method,
          headers,
          body: body && body.length ? new Uint8Array(body) : undefined,
        }),
        env,
        { ip: clientIp(req, o.trustedProxies ?? 0), limiter, fetch: o.fetch, store: o.store },
      );
      res.writeHead(r.status, Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()));
    } catch (e) {
      // Only the method, the known route and the kind of error: the request and the message may hold tokens or personal data.
      console.error(errorLine(req, e));
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end('{"error":"internal_error"}');
    }
  });
  server.requestTimeout = 15_000;
  server.headersTimeout = 10_000;
  server.keepAliveTimeout = 5_000;
  server.maxHeadersCount = 50;
  return server;
}
