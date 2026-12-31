/**
 * Credentials of the instance: how they are read from the environment (`NAME` or `NAME_FILE`), how the application is deployed and what
 * state each one is in. It does not depend on Node: whoever reads files provides the read function. Nothing here holds a secret value,
 * except what `credentialValue` and `resolveCredentials` return.
 */
import { CodedError } from '../shared/messages';

type Env = Record<string, string | undefined>;

/** How the application is deployed. It is the only thing about the environment that is published. */
export const DEPLOYMENTS = ['github-actions', 'gitlab-ci', 'compose', 'kubernetes', 'manual'] as const;
export type Deployment = (typeof DEPLOYMENTS)[number];

/** `GW_DEPLOYMENT` if it is one of the known ones (Compose, Kubernetes and Helm set it); otherwise what the environment reveals. */
export function deploymentOf(env: Env): Deployment {
  const said = DEPLOYMENTS.find((d) => d === env.GW_DEPLOYMENT);
  if (said) return said;
  if (env.GITHUB_ACTIONS === 'true') return 'github-actions';
  if (env.GITLAB_CI === 'true') return 'gitlab-ci';
  return env.KUBERNETES_SERVICE_HOST ? 'kubernetes' : 'manual';
}

/** The file of `NAME_FILE` exists and cannot be read. The message names the variable and nothing else. */
export class CredentialFileError extends CodedError {
  constructor(readonly variable: string) { super('credential.unreadable', { variable }); }
}

/**
 * The value of a credential. The file of `NAME_FILE` takes precedence over `NAME`; one that does not exist or is empty (the placeholder
 * Compose and Kubernetes leave for what is not used) does not count. In a one-line value, the final line break is not part of it.
 */
export function credentialValue(env: Env, name: string, read: (path: string) => string): string | undefined {
  const file = env[`${name}_FILE`];
  if (file) {
    let text = '';
    try { text = read(file); } catch (e) { if ((e as { code?: string }).code !== 'ENOENT') throw new CredentialFileError(name); }
    let end = text.length;
    while (end > 0 && (text[end - 1] === '\n' || text[end - 1] === '\r')) end--;
    // A key of several lines (PEM, ssh) is handed over exactly as it is in the file.
    if (end) return text.slice(0, end).includes('\n') ? text : text.slice(0, end);
  }
  return env[name] || undefined;
}

/** A copy of the environment with each credential of `names` already read into its variable. */
export function resolveCredentials<E extends Env>(env: E, names: Iterable<string>, read: (path: string) => string): E {
  const out: Env = { ...env };
  for (const n of names) out[n] = credentialValue(env, n, read);
  return out as E;
}

export const CREDENTIAL_FIELDS = ['token_env', 'user_env', 'ssh_key_env', 'known_hosts_env'] as const;
export type CredentialField = (typeof CREDENTIAL_FIELDS)[number];

/** The credentials a source names. */
export function sourceCredentials(source: object): { field: CredentialField; name: string }[] {
  return CREDENTIAL_FIELDS.flatMap((field) => {
    const name = (source as Partial<Record<CredentialField, unknown>>)[field];
    return typeof name === 'string' && name ? [{ field, name }] : [];
  });
}

/** `present`: there is a value. `app`: the GitHub App is used. `expiring`: the provider says it expires soon. */
export type CredentialState = 'present' | 'app' | 'expiring' | 'missing' | 'rejected';
export interface CredentialStatus { field: CredentialField; name: string; state: CredentialState; /** YYYY-MM-DD, if the provider says it. */ expires?: string; /** The value was the one saved from the administration, not one of the environment. */ stored?: boolean }
/** `source` is the position in `sources`; `label` (the organisation or the server) is missing in an encrypted instance. */
export interface SourceStatus { source: number; type: string; label?: string; credentials: CredentialStatus[] }
/** What is published in `data/credentials.json`. */
export interface CredentialReport { at: string; sources: SourceStatus[] }

/** Days before expiry on which a warning is given. */
export const EXPIRY_WARNING_DAYS = 14;
