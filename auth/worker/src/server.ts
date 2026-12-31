/**
 * Node server of the sign-in service: the same logic as the Cloudflare Worker, to run it in a
 * container (Docker, Kubernetes). Secrets are read only from the environment, or from files with the `_FILE` suffix
 * (Docker and Kubernetes secrets mounted as files).
 */
import { createAuthServer } from './container/create-server';
import { envFromProcess } from './container/env-from-process';
import { healthcheck } from './container/healthcheck';
import { configuredStore } from './storage/configured-store';
import type { SettingsStore } from './storage/store.types';

async function main(): Promise<void> {
  const port = Number(process.env.PORT ?? 8080);
  if (process.argv.includes('--healthcheck')) process.exit((await healthcheck(port)) ? 0 : 1);
  const env = envFromProcess(process.env);
  if (!env.ALLOWED_ORIGINS) {
    console.error('ALLOWED_ORIGINS is missing: the service would accept no origin.');
    process.exit(1);
  }
  let store: SettingsStore | undefined;
  // The message names variables, never the address of a database.
  try {
    store = configuredStore(process.env, env.SETTINGS_REPOSITORY);
  } catch (e) {
    console.error((e as Error).message);
    process.exit(1);
  }
  const server = createAuthServer(env, { trustedProxies: Number(process.env.TRUSTED_PROXIES ?? 0) || 0, store });
  server.listen(port, process.env.HOST ?? '0.0.0.0', () => console.log(`git-wrapped auth listening on port ${port}`));
  const stop = () => server.close(() => process.exit(0));
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

if (process.argv[1] && /server\.(m?js|ts)$/.test(process.argv[1])) void main();
