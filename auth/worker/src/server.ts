/**
 * Node server of the sign-in service: the same logic as the Cloudflare Worker, to run it in a
 * container (Docker, Kubernetes). Secrets are read only from the environment, or from files with the `_FILE` suffix
 * (Docker and Kubernetes secrets mounted as files).
 */
import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import { ADMIN_ROUTES, bodyLimit } from './admin';
import { handle, type Env } from './index';
import { RateLimiter } from './ratelimit';
import type { SettingsStore } from './store';
import { configuredStore } from './stores';

const MAX_BODY = 8 * 1024;
const NAMES = ['ALLOWED_ORIGINS', 'GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET', 'GITLAB_HOSTS', 'GITEA_HOSTS', 'BITBUCKET_CLIENT_ID', 'BITBUCKET_CLIENT_SECRET', 'AZURE_CLIENT_ID', 'AZURE_TENANTS', 'ACCOUNTS', 'ACCOUNTS_PARTS', 'SETTINGS_REPOSITORY', 'SETTINGS_APP_ID', 'SETTINGS_APP_KEY', 'CREDENTIALS_PUBLIC_KEY', 'RATE_LIMIT_PER_MINUTE'] as const;
/** The numbered parts of the accounts, as `ACCOUNTS_1` or `ACCOUNTS_1_FILE`. */
const PART = /^(ACCOUNTS_\d+)(_FILE)?$/;

/**
 * Builds the environment of the service. `NAME_FILE` (path of a file) takes precedence over `NAME`; one that does not exist or is empty
 * does not count, and one that cannot be read stops the start naming the variable.
 */
export function envFromProcess(p: Record<string, string | undefined>, read: (path: string) => string = (f) => readFileSync(f, 'utf8')): Env {
  const env: Record<string, string | undefined> = {};
  const parts = Object.keys(p).flatMap((k) => PART.exec(k)?.[1] ?? []);
  for (const n of [...NAMES, ...new Set(parts)]) {
    const file = p[`${n}_FILE`];
    let text = '';
    if (file) {
      try { text = read(file).replace(/[\r\n]+$/, ''); } catch (e) {
        if ((e as { code?: string }).code !== 'ENOENT') throw new Error(`The file named by ${n}_FILE cannot be read: check its permissions.`);
      }
    }
    env[n] = text || p[n];
  }
  return { ALLOWED_ORIGINS: '', ...env } as Env;
}

/** Address of the client. Behind a trusted proxy the entry the proxy added is taken, never the one the client wrote. */
export function clientIp(req: IncomingMessage, trustedProxies: number): string {
  if (trustedProxies > 0) {
    const xff = String(req.headers['x-forwarded-for'] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    const ip = xff[xff.length - trustedProxies];
    if (ip) return ip;
  }
  return req.socket.remoteAddress ?? 'unknown';
}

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

const ROUTES = ['/github/token', '/github/revoke', '/oauth/token', '/key', '/health', '/health/settings', ...ADMIN_ROUTES];

/** Log line of an unexpected failure, with nothing the client wrote outside the known routes. */
function errorLine(req: IncomingMessage, e: unknown): string {
  const path = (req.url ?? '').split('?')[0] as string;
  return `internal error: ${req.method} ${ROUTES.includes(path) ? path : '(other route)'} ${e instanceof Error ? e.name : typeof e}`;
}

export function createAuthServer(env: Env, o: { trustedProxies?: number; fetch?: typeof fetch; store?: SettingsStore } = {}): Server {
  const limiter = new RateLimiter(env.RATE_LIMIT_PER_MINUTE === undefined || env.RATE_LIMIT_PER_MINUTE === '' ? 30 : Math.max(0, Math.floor(Number(env.RATE_LIMIT_PER_MINUTE)) || 0));
  const server = createServer(async (req, res) => {
    try {
      const body = req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS' ? undefined : await readBody(req);
      if (body === null) { res.writeHead(413, { 'Content-Type': 'application/json' }).end('{"error":"payload_too_large"}'); return; }
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
      const r = await handle(
        new Request(`http://${req.headers.host ?? 'localhost'}${req.url ?? '/'}`, { method: req.method, headers, body: body && body.length ? new Uint8Array(body) : undefined }),
        env, { ip: clientIp(req, o.trustedProxies ?? 0), limiter, fetch: o.fetch, store: o.store },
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

/** Health check for HEALTHCHECK: exits with 0 if the local service answers. */
export async function healthcheck(port: number, f: typeof fetch = fetch): Promise<boolean> {
  try { return (await f(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(3000) })).ok; } catch { return false; }
}

async function main(): Promise<void> {
  const port = Number(process.env.PORT ?? 8080);
  if (process.argv.includes('--healthcheck')) process.exit((await healthcheck(port)) ? 0 : 1);
  const env = envFromProcess(process.env);
  if (!env.ALLOWED_ORIGINS) { console.error('ALLOWED_ORIGINS is missing: the service would accept no origin.'); process.exit(1); }
  let store: SettingsStore | undefined;
  // The message names variables, never the address of a database.
  try { store = configuredStore(process.env, env.SETTINGS_REPOSITORY); } catch (e) { console.error((e as Error).message); process.exit(1); }
  const server = createAuthServer(env, { trustedProxies: Number(process.env.TRUSTED_PROXIES ?? 0) || 0, store });
  server.listen(port, process.env.HOST ?? '0.0.0.0', () => console.log(`git-wrapped auth listening on port ${port}`));
  const stop = () => server.close(() => process.exit(0));
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

if (process.argv[1] && /server\.(m?js|ts)$/.test(process.argv[1])) void main();
