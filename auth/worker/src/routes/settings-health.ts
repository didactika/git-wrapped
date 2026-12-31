import type { Env } from '../env.types';
import type { Fetch } from '../http/fetch.types';
import { json } from '../http/responses';
import { repositoryStore, storeConfigured } from '../storage/repository-store';
import { StoreError } from '../storage/store-error';
import type { SettingsStore, StoreStep } from '../storage/store.types';

type Health = { settings: 'ok' } | { settings: 'unavailable'; step: StoreStep };
/** What the last check of each store found, or that one is under way. It is kept here, per process. */
const checks = new Map<string | SettingsStore, { until: number; found?: Health }>();
export const forgetHealth = (): void => checks.clear();
const CHECK_KEPT_MS = 60_000;
/** A check that never ends (its request was cancelled) is given up after this long. */
const CHECK_UNDER_WAY_MS = 30_000;

/**
 * Whether the saved settings can really be read, for whoever deploys the service. Anyone may ask, so it only reads, says nothing
 * of what it read and asks the store once a minute at most, not to spend the quota of GitHub.
 */
export async function settingsHealth(
  env: Env,
  f: Fetch,
  cors: Record<string, string>,
  now: number,
  given?: SettingsStore,
): Promise<Response> {
  if (!given && !storeConfigured(env)) return json({ error: 'settings_not_configured' }, 501, cors);
  const of = given ?? `${env.SETTINGS_REPOSITORY}|${env.SETTINGS_APP_ID}`;
  let check = checks.get(of);
  if (!check || check.until <= now) {
    check = { until: now + CHECK_UNDER_WAY_MS };
    checks.set(of, check);
    try {
      await (given ?? repositoryStore(env, f)).read();
      check.found = { settings: 'ok' };
    } catch (e) {
      if (!(e instanceof StoreError)) {
        checks.delete(of);
        throw e;
      }
      console.error(e.message);
      check.found = { settings: 'unavailable', step: e.step };
    }
    check.until = now + CHECK_KEPT_MS;
  }
  // No promise is shared between requests (Workers do not allow it): whoever arrives during a check asks again.
  if (!check.found) return json({ error: 'rate_limited' }, 429, cors, { 'Retry-After': '5' });
  return json(check.found, check.found.settings === 'ok' ? 200 : 503, cors);
}
