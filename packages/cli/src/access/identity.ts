/**
 * Numeric identifier of the accounts used to sign in. The username can be changed and registered by another
 * person: what is published for the key service and the web carries the identifier, which does not change.
 */
import {
  accountKey,
  defaultHostOf,
  maskEmails,
  normalizeHost,
  renderMessage,
  usesNumericId,
  CodedError,
  PLATFORMS,
  isPlatformId,
  type Account,
  type MessageLang,
  type WrappedConfig,
} from '@git-wrapped/core';
import { CONCURRENCY, HttpError, mapLimit, request, type RequestOptions } from '@git-wrapped/collect';
import type { AppTokens } from './app-token.types';
import type { Identify, Identity } from './identity.types';

/** Without asking anyone: only the identifier fixed in the configuration counts. */
export const pinnedOnly: Identify = (a) => (a.id ? { id: a.id } : { problem: 'unresolved' });

const family = (platform: string): string => (isPlatformId(platform) ? PLATFORMS[platform].family : platform);
const hostOf = (a: { platform: string; host?: string }): string =>
  normalizeHost(a.host ?? '') || defaultHostOf(a.platform) || (a.platform === 'gitlab' ? 'gitlab.com' : 'github.com');

/** The token that server is already read with, if the configuration has a source on it. Never sent to another server. */
async function tokenFor(
  a: Account,
  cfg: WrappedConfig,
  env: Record<string, string | undefined>,
  tokens: AppTokens,
): Promise<string | undefined> {
  for (const s of cfg.sources) {
    const src = s as { type: string; host?: string; org?: string; token_env?: string };
    if (family(src.type) !== family(a.platform) || hostOf({ platform: src.type, host: src.host }) !== hostOf(a))
      continue;
    const token = src.token_env ? env[src.token_env] : undefined;
    if (token) return token;
    // The GitHub App belongs to github.com: it is never used with a GitHub Enterprise Server.
    const app = src.type === 'github' && !src.host && src.org ? await tokens.current(src.org) : undefined;
    if (app) return app;
  }
  return undefined;
}

/** The identifier a provider gives, as a string; `undefined` if it is not a positive integer. */
export const numericId = (id: unknown): string | undefined =>
  typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? String(id) : undefined;

/** `missing`: the provider answers that it does not exist. `failed`: it did not answer as expected, after the retries. */
type Answer = { id: string } | { missing: true } | { failed: string };

/** One request per account to the public users API, with the retries and waits of the collection. */
async function lookUp(
  a: Account,
  token: () => Promise<string | undefined>,
  f: typeof fetch,
  wait: RequestOptions,
  lang: MessageLang,
): Promise<Answer> {
  const host = hostOf(a);
  const fam = family(a.platform);
  const login = encodeURIComponent(a.login);
  const url =
    fam === 'github'
      ? `${host === 'github.com' ? 'https://api.github.com' : `https://${host}/api/v3`}/users/${login}`
      : fam === 'gitlab'
        ? `https://${host}/api/v4/users?username=${login}`
        : `https://${host}/api/v1/users/${login}`;
  try {
    const secret = await token();
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': 'git-wrapped',
      ...(secret ? { Authorization: `${fam === 'gitea' ? 'token' : 'Bearer'} ${secret}` } : {}),
    };
    // “request” follows no redirect to another server: the token does not leave its own.
    const body = (await (await request(f, url, { headers }, 3, wait)).json()) as unknown;
    const user = (
      Array.isArray(body)
        ? body.find((u: { username?: unknown }) => String(u?.username).toLowerCase() === a.login.toLowerCase())
        : body
    ) as { id?: unknown } | undefined;
    if (Array.isArray(body) && !user) return { missing: true };
    const id = numericId(user?.id);
    return id ? { id } : { failed: renderMessage('identity.noId', {}, lang) };
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) return { missing: true };
    return { failed: maskEmails((e as Error).message).slice(0, 160) };
  }
}

export interface IdentifyOptions {
  env: Record<string, string | undefined>;
  log: (m: string) => void;
  tokens: AppTokens;
  fetch?: typeof fetch;
  /** Identifiers already read in this build, by account: not asked for again. */
  seen?: ReadonlyMap<string, string>;
  /** Wait of each server on a rate limit; tests replace the pause. */
  wait?: (source: string) => RequestOptions;
  /** If the provider fails and the account has no fixed “id”, stop instead of leaving it out; a server that failed is not asked again. */
  strict?: boolean;
  /** Language of the warnings; English if none is given. */
  lang?: MessageLang;
  /** No service reads the accounts file: provider failures are counted in one warning and not insisted on. */
  unused?: boolean;
}

/**
 * Identity of each account of `accounts`. The fixed identifier rules: if the provider gives another, the account stays `changed` and the
 * new one is not adopted; if the provider does not answer, the fixed one counts, because the key service will demand that same one.
 */
export async function identify(accounts: Account[], cfg: WrappedConfig, o: IdentifyOptions): Promise<Identify> {
  const f = o.fetch ?? fetch;
  const lang = o.lang ?? 'en';
  const wanted = new Map<string, Account>();
  for (const a of accounts) {
    if (!usesNumericId(a.platform)) continue;
    const k = accountKey(a.platform, a.login, a.host);
    if (!wanted.get(k)?.id) wanted.set(k, a);
  }
  const waits = new Map<string, RequestOptions>();
  const sourceOf = (a: Account): string => `${family(a.platform)} ${hostOf(a)}`;
  const waitFor = (a: Account): RequestOptions => {
    const source = sourceOf(a);
    let w = waits.get(source);
    if (!w) waits.set(source, (w = o.wait?.(source) ?? {}));
    return w;
  };
  // Servers that failed after the retries: no more time is spent on them if the build is going to stop or nobody uses the data.
  const down = new Map<string, string>();
  const ask = async (a: Account): Promise<Answer> => {
    const source = sourceOf(a);
    const before = o.strict || o.unused ? down.get(source) : undefined;
    if (before) return { failed: before };
    const answer = await lookUp(a, () => tokenFor(a, cfg, o.env, o.tokens), f, waitFor(a), lang);
    if ('failed' in answer) down.set(source, answer.failed);
    return answer;
  };
  const answers = await mapLimit([...wanted], CONCURRENCY, async ([k, a]) => {
    const seen = o.seen?.get(k);
    return [k, a, seen ? { id: seen } : await ask(a)] as const;
  });
  const known = new Map<string, Identity>();
  const failed: string[] = [];
  let unpinned = 0;
  for (const [k, a, answer] of answers) {
    const found = 'id' in answer ? answer.id : undefined;
    const name = maskEmails(a.login);
    const who = `${lang === 'es' ? `«${name}»` : `“${name}”`} (${a.platform}, ${hostOf(a)})`;
    if (a.id && found && found !== a.id) {
      known.set(k, { id: a.id, problem: 'changed' });
      o.log(renderMessage('identity.changed', { who }, lang));
    } else if (a.id) known.set(k, { id: a.id });
    else if (found) {
      known.set(k, { id: found });
      unpinned += 1;
    } else {
      known.set(k, { problem: 'unresolved' });
      if ((o.strict || o.unused) && 'failed' in answer) failed.push(`${who}: ${answer.failed}`);
      else
        o.log(
          'failed' in answer
            ? renderMessage('identity.unresolved', { who, detail: answer.failed }, lang)
            : renderMessage('identity.notFound', { who }, lang),
        );
    }
  }
  const list = failed
    .slice(0, 5)
    .map((l) => `  - ${l}`)
    .join('\n');
  if (failed.length && !o.strict) o.log(renderMessage('identity.skipped', { count: failed.length, list }, lang));
  else if (failed.length) {
    throw new CodedError('identity.failed', { count: failed.length, list });
  }
  if (unpinned) o.log(renderMessage('identity.unpinned', { count: unpinned }, lang));
  return (a) =>
    usesNumericId(a.platform) ? (known.get(accountKey(a.platform, a.login, a.host)) ?? { problem: 'unresolved' }) : {};
}
