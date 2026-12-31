import { readFileSync } from 'node:fs';
import type { Env } from '../env.types';

const NAMES = [
  'ALLOWED_ORIGINS',
  'GITHUB_CLIENT_ID',
  'GITHUB_CLIENT_SECRET',
  'GITLAB_HOSTS',
  'GITEA_HOSTS',
  'BITBUCKET_CLIENT_ID',
  'BITBUCKET_CLIENT_SECRET',
  'AZURE_CLIENT_ID',
  'AZURE_TENANTS',
  'ACCOUNTS',
  'ACCOUNTS_PARTS',
  'SETTINGS_REPOSITORY',
  'SETTINGS_APP_ID',
  'SETTINGS_APP_KEY',
  'CREDENTIALS_PUBLIC_KEY',
  'RATE_LIMIT_PER_MINUTE',
] as const;
/** The numbered parts of the accounts, as `ACCOUNTS_1` or `ACCOUNTS_1_FILE`. */
const PART = /^(ACCOUNTS_\d+)(_FILE)?$/;

/**
 * Builds the environment of the service. `NAME_FILE` (path of a file) takes precedence over `NAME`; one that does not exist or is empty
 * does not count, and one that cannot be read stops the start naming the variable.
 */
export function envFromProcess(
  p: Record<string, string | undefined>,
  read: (path: string) => string = (f) => readFileSync(f, 'utf8'),
): Env {
  const env: Record<string, string | undefined> = {};
  const parts = Object.keys(p).flatMap((k) => PART.exec(k)?.[1] ?? []);
  for (const n of [...NAMES, ...new Set(parts)]) {
    const file = p[`${n}_FILE`];
    let text = '';
    if (file) {
      try {
        text = read(file).replace(/[\r\n]+$/, '');
      } catch (e) {
        if ((e as { code?: string }).code !== 'ENOENT')
          throw new Error(`The file named by ${n}_FILE cannot be read: check its permissions.`);
      }
    }
    env[n] = text || p[n];
  }
  return { ALLOWED_ORIGINS: '', ...env } as Env;
}
