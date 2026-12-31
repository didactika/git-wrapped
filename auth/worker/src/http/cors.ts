import type { Env } from '../env.types';
import { list, normOrigin } from '../utils/strings';

export function allowedOrigins(env: Env): string[] {
  return list(env.ALLOWED_ORIGINS).map(normOrigin);
}

export function corsHeaders(origin: string | null, env: Env): Record<string, string> {
  const h: Record<string, string> = { Vary: 'Origin' };
  if (origin && allowedOrigins(env).includes(normOrigin(origin))) {
    h['Access-Control-Allow-Origin'] = normOrigin(origin);
    h['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    h['Access-Control-Allow-Headers'] = 'Authorization, Content-Type, X-Provider, X-Host, X-Signin-Proof';
    h['Access-Control-Max-Age'] = '600';
  }
  return h;
}
