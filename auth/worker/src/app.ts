import type { HandleOptions } from './app.types';
import type { Env } from './env.types';
import { corsHeaders } from './http/cors';
import { defaultLimiter } from './http/default-limiter';
import type { Fetch } from './http/fetch.types';
import { json } from './http/responses';
import { SECURITY_HEADERS } from './http/security-headers';
import { ADMIN_ROUTES } from './routes/admin/admin.limits';
import { githubRevoke } from './routes/github-revoke';
import { githubToken } from './routes/github-token';
import { key } from './routes/key';
import { oauthToken } from './routes/oauth-token';
import { settingsRoute } from './routes/settings';
import { settingsHealth } from './routes/settings-health';
import { storeConfigured } from './storage/repository-store';
import { trimSlashes } from './utils/strings';

export async function handle(req: Request, env: Env, opts: HandleOptions | Fetch = {}): Promise<Response> {
  const o: HandleOptions = typeof opts === 'function' ? { fetch: opts } : opts;
  const f = o.fetch ?? fetch;
  const url = new URL(req.url);
  const origin = req.headers.get('Origin');
  const cors = corsHeaders(origin, env);
  const originOk = 'Access-Control-Allow-Origin' in cors;
  const path = trimSlashes(url.pathname) || '/';

  if (req.method === 'OPTIONS') {
    return originOk
      ? new Response(null, { status: 204, headers: { ...SECURITY_HEADERS, ...cors } })
      : json({ error: 'origin_not_allowed' }, 403, cors);
  }
  if (path === '/health' && req.method === 'GET') return json({ ok: true }, 200, cors);
  const limited = (): Response | undefined => {
    const wait = (o.limiter ?? defaultLimiter(env)).check(o.ip ?? 'unknown', o.now);
    return wait ? json({ error: 'rate_limited' }, 429, cors, { 'Retry-After': String(wait) }) : undefined;
  };
  // Before the origin is asked for: it is whoever deploys that asks, not a browser.
  if (path === '/health/settings' && req.method === 'GET')
    return limited() ?? settingsHealth(env, f, cors, o.now ?? Date.now(), o.store);

  // Everything else requires an allowed origin: browsers always send Origin on cross-site POST requests.
  if (!originOk) return json({ error: 'origin_not_allowed' }, 403, cors);

  const settings = ADMIN_ROUTES.includes(path);
  if (!settings && path !== '/github/token' && path !== '/github/revoke' && path !== '/key' && path !== '/oauth/token')
    return json({ error: 'not_found' }, 404, cors);
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, cors, { Allow: 'POST, OPTIONS' });
  const tooMany = limited();
  if (tooMany) return tooMany;
  if (settings) return settingsRoute(path, req, env, f, cors, o.now ?? Date.now(), o.store);
  if (path === '/github/token') return githubToken(req, env, f, cors, !!o.store || storeConfigured(env));
  const route = path === '/key' ? key : path === '/oauth/token' ? oauthToken : githubRevoke;
  return route(req, env, f, cors);
}
