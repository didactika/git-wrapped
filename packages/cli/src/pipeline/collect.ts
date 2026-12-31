import {
  maskEmails,
  resolvePeriod,
  type PersonEvents,
  type WrappedConfig,
  startOfDay,
  type SourceStatus,
} from '@git-wrapped/core';
import { numericId } from '../access/identity';
import { appTokens } from '../access/app-token';
import type { AppTokens } from '../access/app-token.types';
import { gitlabExpiry, isRejection, noteExpiry, resolveEnv, sourceStatuses } from '../access/credentials';
import {
  CONCURRENCY,
  GitHub,
  GitLab,
  HttpError,
  accountKey,
  collectApiSource,
  collectGitHubOrg,
  collectGitLabGroups,
  mapLimit,
  mergeEvents,
  type Notice,
  type TokenProvider,
} from '@git-wrapped/collect/node';
import type { Log, Dataset } from './pipeline.types';

/** User of each name, alias and e-mail of `people` for a platform and server: commits of some platforms carry no user. */
export function aliasesFor(
  cfg: WrappedConfig,
  platform: string,
  host?: string,
  warn?: (n: Notice) => void,
): Map<string, string> {
  const aliases = new Map<string, string>();
  const repeated = new Set<string>();
  /** A name or e-mail claimed by two people belongs to neither. */
  const put = (key: string, login: string) => {
    const prev = aliases.get(key);
    if (prev !== undefined && prev !== login) repeated.add(key);
    aliases.set(key, login);
  };
  const want = accountKey(platform, '', host);
  for (const p of cfg.people) {
    const acc = p.accounts.find((a) => accountKey(a.platform, '', a.host) === want);
    if (!acc) continue;
    put(p.name.toLowerCase(), acc.login);
    for (const al of p.aliases ?? []) put(al.toLowerCase().replace(/^email:/, ''), acc.login);
  }
  for (const key of repeated) {
    aliases.delete(key);
    warn?.({
      source: `${platform}${host ? ` ${host}` : ''}`,
      step: 'authors',
      harmless: true,
      reason: `the alias “${maskEmails(key)}” is in several people of “people” and is not used`,
    });
  }
  return aliases;
}

export async function collectDataset(
  cfg: WrappedConfig,
  env: Record<string, string | undefined>,
  log: Log,
  now = new Date(),
  opts: {
    fetch?: typeof fetch;
    sleep?: (ms: number) => Promise<void>;
    now?: () => number;
    minted?: Set<string>;
    tokens?: AppTokens;
    statuses?: SourceStatus[];
  } = {},
): Promise<Dataset> {
  env = resolveEnv(cfg, env);
  const tokens =
    opts.tokens ?? appTokens(env, { fetch: opts.fetch, sleep: opts.sleep, now: opts.now, minted: opts.minted, log });
  const ids = new Map<string, string>();
  const period = resolvePeriod(cfg.period, now, cfg.timezone);
  // The period starts at 00:00 of the configured time zone, not of UTC.
  const since = cfg.history === 'period' ? startOfDay(period.start, cfg.timezone) : undefined;
  const notices: Notice[] = [];
  const warn = (n: Notice) => {
    notices.push(n);
  };
  const events = new Map<string, PersonEvents>();
  const names = new Map<string, string>();
  const unmatched: string[] = [];
  const add = (k: string, v: PersonEvents) => {
    const prev = events.get(k);
    events.set(k, prev ? mergeEvents(prev, v) : v);
  };
  const statuses = opts.statuses ?? sourceStatuses(cfg, env);
  for (const [position, src] of cfg.sources.entries()) {
    const status = statuses.find((x) => x.source === position);
    try {
      const source =
        src.type === 'github' ? `GitHub ${src.org}` : 'host' in src && src.host ? `${src.type} ${src.host}` : src.type;
      const wait = {
        sleep: opts.sleep,
        now: opts.now,
        maxWaitSeconds: MAX_LIMIT_WAIT_SECONDS,
        onWait: waitNotice(source, cfg.timezone, log),
      };
      if (src.type === 'github') {
        let token: string | TokenProvider | undefined = env[src.token_env];
        // The GitHub App belongs to github.com: it is never used with a GitHub Enterprise Server.
        if (!token && !src.host) token = tokens.provider(src.org) ?? undefined;
        if (!token)
          throw new Error(
            `The variable ${src.token_env} with a read-only GitHub token (or GITHUB_APP_ID and the private key of a GitHub App) is missing.`,
          );
        let expires: string | null = null;
        const watch: typeof fetch = async (input, init) => {
          const res = await (opts.fetch ?? fetch)(input, init);
          expires = res.headers.get('github-authentication-token-expiration') ?? expires;
          return res;
        };
        const gh = new GitHub({
          token,
          fetch: watch,
          ...wait,
          ...(src.host ? { apiUrl: `https://${src.host}/api/v3`, graphqlUrl: `https://${src.host}/api/graphql` } : {}),
        });
        const got = await collectGitHubOrg(gh, src, { visibility: cfg.visibility, since, onProgress: log, warn });
        for (const [login, ev] of got) add(accountKey('github', login, src.host), ev);
        noteExpiry(status, expires, now);
        const logins = [...got.keys()].sort();
        const step = { source: `GitHub ${src.org}`, step: 'nombres visibles' };
        if (logins.length > 5000)
          warn({
            ...step,
            harmless: true,
            reason: `only 5,000 names are requested: ${logins.length - 5000} accounts are shown with their user`,
          });
        // The name is decoration: without it the user is shown, so a failure is reported and stops nothing.
        await mapLimit(logins.slice(0, 5000), CONCURRENCY, async (login) => {
          try {
            const u = await gh.rest<{ name: string | null; id?: unknown }>(`/users/${login}`);
            const id = numericId(u.id);
            if (id) ids.set(accountKey('github', login, src.host), id);
            if (u.name) names.set(accountKey('github', login, src.host), u.name);
          } catch (e) {
            if (!(e instanceof HttpError && e.status === 404))
              warn({ ...step, repo: login, harmless: true, reason: (e as Error).message.slice(0, 120) });
          }
        });
      } else if (src.type === 'gitlab') {
        const token = env[src.token_env];
        if (!token) throw new Error(`The variable ${src.token_env} with a read-only GitLab token is missing.`);
        const aliases = aliasesFor(cfg, 'gitlab', src.host, warn);
        const { people, unmatched: um } = await collectGitLabGroups(
          new GitLab({ host: src.host, token, fetch: opts.fetch, ...wait }),
          src,
          { visibility: cfg.visibility, since, aliases, onProgress: log, warn },
        );
        for (const [login, ev] of people) add(accountKey('gitlab', login, src.host), ev);
        for (const [k, n] of um) unmatched.push(`${k} (${n})`);
        noteExpiry(status, await gitlabExpiry(src.host, token, opts.fetch ?? fetch), now);
      } else {
        const got = await collectApiSource(src, {
          visibility: cfg.visibility,
          since,
          env,
          onProgress: log,
          aliases: aliasesFor(cfg, src.type, 'host' in src ? src.host : undefined, warn),
          fetch: opts.fetch,
          ...wait,
          warn,
        });
        for (const [k, v] of got.events) add(k, v);
        for (const [k, v] of got.names) names.set(k, v);
        for (const [k, n] of got.unmatched) unmatched.push(`${k} (${n})`);
      }
    } catch (e) {
      if (isRejection(e))
        for (const c of status?.credentials ?? [])
          if (c.state !== 'missing')
            c.state = c.field === 'token_env' || c.field === 'ssh_key_env' ? 'rejected' : c.state;
      throw e;
    }
  }
  return { events, names, unmatched, notices, ids };
}

/** The CLI can wait for a rate limit to reset (GitHub's takes up to an hour). */
export const MAX_LIMIT_WAIT_SECONDS = 65 * 60;

/** Reports the wait on a rate limit, once even if several reads wait for the same time. */
export function waitNotice(source: string, timezone: string, log: Log): (until: Date) => void {
  const clock = new Intl.DateTimeFormat('es-ES', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  let announced = 0;
  return (until) => {
    if (until.getTime() - announced < 60_000) return;
    announced = until.getTime();
    log(`warning: ${source}: API rate limit; waiting until ${clock.format(until)} (${timezone})`);
  };
}
