import type { Env } from '../env.types';
import type { Fetch } from '../http/fetch.types';
import { githubStore } from './github-store';
import type { SettingsStore } from './store.types';

export const storeConfigured = (env: Env): boolean =>
  !!(env.SETTINGS_REPOSITORY && env.SETTINGS_APP_ID && env.SETTINGS_APP_KEY);
export const repositoryStore = (env: Env, f: Fetch): SettingsStore =>
  githubStore({
    repository: env.SETTINGS_REPOSITORY as string,
    appId: env.SETTINGS_APP_ID as string,
    privateKey: env.SETTINGS_APP_KEY as string,
    fetch: f,
  });
