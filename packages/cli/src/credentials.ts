/**
 * The credentials of a build: all are read in one place and the state of each source's one is recorded, with no part
 * of its value.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  CredentialFileError, EXPIRY_WARNING_DAYS, credentialValue, sourceCredentials, type CredentialReport, type SourceStatus, type WrappedConfig,
} from '@git-wrapped/core';
import { HttpError, request } from '@git-wrapped/collect';

type Env = Record<string, string | undefined>;
export const readSecretFile = (path: string): string => readFileSync(path, 'utf8');

/** The credential variables this configuration is going to use. */
export function credentialNames(cfg: Pick<WrappedConfig, 'sources' | 'encrypt' | 'archive'>, env: Env): string[] {
  const names = new Set(cfg.sources.flatMap((s) => sourceCredentials(s).map((c) => c.name)));
  if (env.GITHUB_APP_ID?.trim()) names.add('GITHUB_APP_PRIVATE_KEY');
  if (cfg.encrypt) names.add('WRAPPED_MASTER_KEY');
  if (cfg.encrypt && cfg.archive) names.add('WRAPPED_MASTER_KEY_PREVIOUS');
  return [...names];
}

/** The environment with the credentials already read, and those that could not be read. */
export function readCredentials(cfg: Pick<WrappedConfig, 'sources' | 'encrypt'>, env: Env): { env: Env; failed: CredentialFileError[] } {
  const out: Env = { ...env };
  const failed: CredentialFileError[] = [];
  for (const name of credentialNames(cfg, env)) {
    try { out[name] = credentialValue(env, name, readSecretFile); } catch (e) {
      if (!(e instanceof CredentialFileError)) throw e;
      out[name] = undefined;
      failed.push(e);
    }
  }
  return { env: out, failed };
}

/** Like `readCredentials`, but an unreadable file stops the build. */
export function resolveEnv(cfg: Pick<WrappedConfig, 'sources' | 'encrypt'>, env: Env): Env {
  const got = readCredentials(cfg, env);
  if (got.failed[0]) throw got.failed[0];
  return got.env;
}

const sourceLabel = (s: WrappedConfig['sources'][number]): string => {
  const at = s as { org?: string; workspace?: string; organization?: string; host?: string; name?: string };
  return at.name ?? at.org ?? at.workspace ?? at.organization ?? at.host ?? s.type;
};

const URL_PASSWORD = /:\/\/[^/?#@:]*:([^/?#@]+)@/;

/**
 * Everything that cannot appear in a message and the environment does not say by itself: every credential of the sources, of the database,
 * the App key and the master key, both from the variable and from its file, and the password inside an
 * address. What cannot be read is left out: whoever uses it reports the error.
 */
export function secretValues(cfg: Pick<WrappedConfig, 'sources' | 'encrypt' | 'analytics'>, env: Env): string[] {
  const names = new Set([
    ...credentialNames(cfg, env), 'GITHUB_APP_PRIVATE_KEY', 'WRAPPED_MASTER_KEY', 'WRAPPED_MASTER_KEY_PREVIOUS', 'ANALYTICS_URL', 'ANALYTICS_USER', 'ANALYTICS_PASSWORD',
    ...(cfg.analytics ? [cfg.analytics.url_env, cfg.analytics.user_env, cfg.analytics.password_env] : []),
  ]);
  const values = new Set<string>();
  for (const name of names) {
    let fromFile: string | undefined;
    try { fromFile = credentialValue(env, name, readSecretFile); } catch { fromFile = undefined; }
    for (const value of [env[name], fromFile]) {
      if (!value) continue;
      values.add(value).add(value.trim());
      const password = URL_PASSWORD.exec(value)?.[1];
      if (!password) continue;
      values.add(password);
      try { values.add(decodeURIComponent(password)); } catch { /* no estaba codificada */ }
    }
  }
  return [...values];
}

/** The initial state of each source: there is a value, there is none or the GitHub App will be used. */
export function sourceStatuses(cfg: Pick<WrappedConfig, 'sources' | 'encrypt'>, env: Env): SourceStatus[] {
  return cfg.sources.map((s, source) => {
    // The Action hands the App token as GITHUB_TOKEN and says so in GW_APP_TOKEN: that is the App too.
    const app = s.type === 'github' && !s.host && (env[s.token_env] ? env[s.token_env] === env.GW_APP_TOKEN : !!env.GITHUB_APP_ID?.trim());
    const credentials = sourceCredentials(s).map(({ field, name }) => ({ field, name, state: app && field === 'token_env' ? 'app' as const : env[name] ? 'present' as const : 'missing' as const }));
    // An encrypted site names nobody, organisations included.
    return { source, type: s.type, ...(cfg.encrypt ? {} : { label: sourceLabel(s) }), credentials };
  }).filter((s) => s.credentials.length);
}

const DENIED = /the credential cannot read|Could not clone[\s\S]*(Authentication failed|Permission denied \(publickey|HTTP Basic: Access denied|returned error: 40[13])/;

/**
 * Whether the provider rejected the credential: the API answers 401 or 403 (not because of a rate limit), no repository can be read with
 * it or git cannot authenticate. The provider's error may come as the cause of another one.
 */
export function isRejection(e: unknown): boolean {
  if (e instanceof HttpError) return (e.status === 401 || e.status === 403) && !e.limited;
  return e instanceof Error && (DENIED.test(e.message) || isRejection(e.cause));
}

/** Records the expiry date of the main credential of a source, if valid, and warns when it is near. */
export function noteExpiry(status: SourceStatus | undefined, expires: string | null | undefined, now: Date): void {
  const day = /^\d{4}-\d{2}-\d{2}/.exec(expires ?? '')?.[0];
  const token = status?.credentials.find((c) => c.field === 'token_env' && c.state === 'present');
  if (!day || !token) return;
  token.expires = day;
  if (Date.parse(`${day}T00:00:00Z`) - now.getTime() <= EXPIRY_WARNING_DAYS * 86_400_000) token.state = 'expiring';
}

/** The expiry of a GitLab token (personal or group). If it cannot be known, nothing happens: it is only a warning. */
export async function gitlabExpiry(host: string, token: string, f: typeof fetch): Promise<string | undefined> {
  try {
    const res = await request(f, `https://${host}/api/v4/personal_access_tokens/self`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': 'git-wrapped' } }, 0);
    const at = ((await res.json()) as { expires_at?: unknown }).expires_at;
    return typeof at === 'string' ? at : undefined;
  } catch { return undefined; }
}

export const credentialReport = (sources: SourceStatus[], now: Date): CredentialReport => ({ at: now.toISOString(), sources });

/**
 * Leaves the report of a failed build in the site that stays published. It only writes if the folder already exists, through a
 * temporary file so that nobody reads it half written.
 */
export function writeStatusFile(path: string, report: CredentialReport): void {
  if (!existsSync(dirname(path))) return;
  writeFileSync(`${path}.tmp`, JSON.stringify(report));
  renameSync(`${path}.tmp`, path);
}
