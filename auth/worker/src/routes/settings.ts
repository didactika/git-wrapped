import type { Env } from '../env.types';
import { readBody } from '../http/body';
import type { Fetch } from '../http/fetch.types';
import { json } from '../http/responses';
import { accountsOf } from '../services/accounts';
import { caller } from '../services/caller';
import { repositoryStore, storeConfigured } from '../storage/repository-store';
import { StoreError } from '../storage/store-error';
import type { SettingsStore } from '../storage/store.types';
import { bodyLimit } from './admin/admin.limits';
import { adminRoute } from './admin/admin-route';

export async function settingsRoute(
  path: string,
  req: Request,
  env: Env,
  f: Fetch,
  cors: Record<string, string>,
  now: number,
  given?: SettingsStore,
): Promise<Response> {
  const accounts = accountsOf(env)?.accounts;
  if (!given && !storeConfigured(env)) return json({ error: 'settings_not_configured' }, 501, cors);
  if (!accounts) return json({ error: 'accounts_not_configured' }, 501, cors);
  try {
    return await adminRoute(path, {
      store: given ?? repositoryStore(env, f),
      accounts,
      now,
      publicKey: env.CREDENTIALS_PUBLIC_KEY,
      identify: () => caller(req, env, f, accounts),
      body: () => readBody(req, bodyLimit(path)),
      reply: (data, status = 200) => json(data, status, cors),
    });
  } catch (e) {
    if (!(e instanceof StoreError)) throw e;
    // Which step failed and with what status: never what was sent or answered.
    console.error(e.message);
    return json({ error: 'store_unavailable', step: e.step }, 502, cors);
  }
}
