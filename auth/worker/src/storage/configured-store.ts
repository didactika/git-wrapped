/** Which store of settings the container service saves in: one at most. */
import { resolve } from 'node:path';
import { settingsDatabase } from '../../../../packages/analytics/src/settings-db';
import { revisionStore } from './revision-store';
import { localLog } from './local-log';
import type { SettingsStore } from './store.types';

/**
 * The store on this machine or in a database. undefined for none, or for the repository of GitHub, which the service builds itself
 * from `SETTINGS_REPOSITORY`. Two of the three stop the start.
 */
export function configuredStore(
  env: Record<string, string | undefined>,
  repository: string | undefined,
): SettingsStore | undefined {
  const database = settingsDatabase(env);
  const chosen = [
    ...(repository ? ['SETTINGS_REPOSITORY'] : []),
    ...(env.SETTINGS_DIR ? ['SETTINGS_DIR'] : []),
    ...(database ? ['SETTINGS_DATABASE_URL'] : []),
  ];
  if (chosen.length > 1)
    throw new Error(`Only one place to save the settings can be configured, and there are ${chosen.join(' and ')}.`);
  if (database) return revisionStore(database);
  return env.SETTINGS_DIR ? revisionStore(localLog(resolve(env.SETTINGS_DIR))) : undefined;
}
