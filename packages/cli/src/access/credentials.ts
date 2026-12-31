/**
 * The credentials of a build: all are read in one place and the state of each source's one is recorded, with no part
 * of its value. Those saved from the administration arrive sealed and are opened here, with the private key.
 */
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  CodedError,
  CredentialFileError,
  EXPIRY_WARNING_DAYS,
  credentialBindings,
  credentialValue,
  generateSealingKeys,
  isStorableName,
  open,
  readPrivateKey,
  sourceCredentials,
  type CredentialReport,
  type PrivateKey,
  type SealedCredential,
  type SourceStatus,
  type WrappedConfig,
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
export function readCredentials(
  cfg: Pick<WrappedConfig, 'sources' | 'encrypt'>,
  env: Env,
): { env: Env; failed: CredentialFileError[] } {
  const out: Env = { ...env };
  const failed: CredentialFileError[] = [];
  for (const name of credentialNames(cfg, env)) {
    try {
      out[name] = credentialValue(env, name, readSecretFile);
    } catch (e) {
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

/** The private key of the saved credentials and, during a rotation, the earlier one. */
const PRIVATE_KEYS = ['CREDENTIALS_PRIVATE_KEY', 'CREDENTIALS_PRIVATE_KEY_PREVIOUS'] as const;

/** What has been opened in this process: it cannot appear in any message either. */
const opened = new Set<string>();
export const openedValues = (): string[] => [...opened];

export interface Opened {
  env: Env;
  /** Variables that now hold a saved value. */
  stored: Set<string>;
  /** What stops the build: no private key, another one, or an altered envelope. */
  failed: CodedError[];
  /** Saved credentials that are not used, and why: their variables stay missing. */
  unused: CodedError[];
}

/**
 * Puts in the environment the saved credentials that the sources declare and the environment does not give: an explicit value always
 * wins. Each one is opened for the type and server of its source, so one saved for another server is not used.
 */
export async function openStored(
  cfg: Pick<WrappedConfig, 'sources' | 'analytics' | 'notifications'>,
  env: Env,
  sealed: readonly SealedCredential[],
): Promise<Opened> {
  const out: Opened = { env: { ...env }, stored: new Set(), failed: [], unused: [] };
  if (!sealed.length) return out;
  const bindings = credentialBindings(cfg.sources);
  // Variables the configuration uses for something else than a source: never filled from here.
  const others = new Set([
    ...(cfg.analytics ? [cfg.analytics.url_env, cfg.analytics.user_env, cfg.analytics.password_env] : []),
    ...(cfg.notifications?.channels ?? []).flatMap((c) => (c.type === 'webhook' ? [c.url_env] : [])),
  ]);
  const wanted = sealed.filter(
    (c) => bindings.has(c.name) && isStorableName(c.name) && !others.has(c.name) && !env[c.name],
  );
  if (!wanted.length) return out;

  const keys: PrivateKey[] = [];
  let unreadable: CodedError | undefined;
  for (const variable of PRIVATE_KEYS) {
    try {
      const text = credentialValue(env, variable, readSecretFile);
      if (text) keys.push(await readPrivateKey(text));
    } catch (e) {
      unreadable = e instanceof CredentialFileError ? e : new CodedError('credential.badKey', { variable });
    }
  }
  if (unreadable) {
    out.failed.push(unreadable);
    return out;
  }

  for (const c of wanted) {
    const { shared, multiline: _, ...binding } = bindings.get(c.name)!;
    if (shared) out.unused.push(new CodedError('credential.shared', { variable: c.name }));
    else if (c.type !== binding.type || c.host !== binding.host)
      out.unused.push(new CodedError('credential.otherServer', { variable: c.name }));
    else if (!keys.length) out.failed.push(new CodedError('credential.noKey', { variable: c.name }));
    else {
      try {
        const value = await open(c, keys, binding);
        opened.add(value).add(value.trim());
        out.env[c.name] = value;
        out.stored.add(c.name);
      } catch (e) {
        if (!(e instanceof CodedError)) throw e;
        out.failed.push(e);
      }
    }
  }
  return out;
}

/**
 * Writes a new pair of keys into `dir`: the public one for the sign-in service and the private one for the build. It never writes
 * over existing ones, and only the public key is said.
 */
export async function writeKeyPair(dir: string, log: (m: string) => void): Promise<void> {
  const pair = await generateSealingKeys();
  const files = [
    ['credentials_public_key', pair.publicKey, 0o644],
    ['credentials_private_key', pair.privateKey, 0o600],
  ] as const;
  for (const [file] of files)
    if (existsSync(join(dir, file))) throw new Error(`${join(dir, file)} already exists; it is not overwritten.`);
  mkdirSync(dir, { recursive: true });
  for (const [file, value, mode] of files) {
    writeFileSync(join(dir, file), `${value}\n`, { mode, flag: 'wx' });
    chmodSync(join(dir, file), mode);
  }
  log(`key ${pair.kid} written to ${dir}`);
  log(`credentials_public_key is CREDENTIALS_PUBLIC_KEY of the sign-in service:\n${pair.publicKey}`);
  log(
    'credentials_private_key is CREDENTIALS_PRIVATE_KEY (or the file of CREDENTIALS_PRIVATE_KEY_FILE) of the build alone: keep it secret.',
  );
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
    ...credentialNames(cfg, env),
    'GITHUB_APP_PRIVATE_KEY',
    'WRAPPED_MASTER_KEY',
    'WRAPPED_MASTER_KEY_PREVIOUS',
    ...PRIVATE_KEYS,
    'ANALYTICS_URL',
    'ANALYTICS_USER',
    'ANALYTICS_PASSWORD',
    ...(cfg.analytics ? [cfg.analytics.url_env, cfg.analytics.user_env, cfg.analytics.password_env] : []),
  ]);
  const values = new Set<string>(opened);
  for (const name of names) {
    let fromFile: string | undefined;
    try {
      fromFile = credentialValue(env, name, readSecretFile);
    } catch {
      fromFile = undefined;
    }
    for (const value of [env[name], fromFile]) {
      if (!value) continue;
      values.add(value).add(value.trim());
      const password = URL_PASSWORD.exec(value)?.[1];
      if (!password) continue;
      values.add(password);
      try {
        values.add(decodeURIComponent(password));
      } catch {
        /* no estaba codificada */
      }
    }
  }
  return [...values];
}

/** The initial state of each source: there is a value, there is none or the GitHub App will be used. */
export function sourceStatuses(
  cfg: Pick<WrappedConfig, 'sources' | 'encrypt'>,
  env: Env,
  stored: ReadonlySet<string> = new Set(),
): SourceStatus[] {
  return cfg.sources
    .map((s, source) => {
      // The Action hands the App token as GITHUB_TOKEN and says so in GW_APP_TOKEN: that is the App too.
      const app =
        s.type === 'github' &&
        !s.host &&
        (env[s.token_env] ? env[s.token_env] === env.GW_APP_TOKEN : !!env.GITHUB_APP_ID?.trim());
      const credentials = sourceCredentials(s).map(({ field, name }) => ({
        field,
        name,
        state:
          app && field === 'token_env' ? ('app' as const) : env[name] ? ('present' as const) : ('missing' as const),
        ...(stored.has(name) ? { stored: true } : {}),
      }));
      // An encrypted site names nobody, organisations included.
      return { source, type: s.type, ...(cfg.encrypt ? {} : { label: sourceLabel(s) }), credentials };
    })
    .filter((s) => s.credentials.length);
}

const DENIED =
  /the credential cannot read|Could not clone[\s\S]*(Authentication failed|Permission denied \(publickey|HTTP Basic: Access denied|returned error: 40[13])/;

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
    const res = await request(
      f,
      `https://${host}/api/v4/personal_access_tokens/self`,
      { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': 'git-wrapped' } },
      0,
    );
    const at = ((await res.json()) as { expires_at?: unknown }).expires_at;
    return typeof at === 'string' ? at : undefined;
  } catch {
    return undefined;
  }
}

export const credentialReport = (sources: SourceStatus[], now: Date): CredentialReport => ({
  at: now.toISOString(),
  sources,
});

/**
 * Leaves the report of a failed build in the site that stays published. It only writes if the folder already exists, through a
 * temporary file so that nobody reads it half written.
 */
export function writeStatusFile(path: string, report: CredentialReport): void {
  if (!existsSync(dirname(path))) return;
  writeFileSync(`${path}.tmp`, JSON.stringify(report));
  renameSync(`${path}.tmp`, path);
}
