import { repoInfo } from '../site/repo-info';
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { assertNoSecrets, connectOrigins, hardenSite, isInside, readLimited, resolveInside, type CspOptions } from '../site/harden';
import { readEffective } from '../settings-store';
import { finishPwa, hardenOffline, preparePwa } from '../site/pwa';
import { writeSocial } from '../site/social';
import { createHash } from 'node:crypto';
import { parse as parseYaml } from 'yaml';
import { dirname, join, resolve } from 'node:path';
import {
  buildBundle, computeStats, eventsUntil, offeredBundles, renderMessage, type MessageLang, DEFAULT_ROLLOVER, parseAccountKey, deriveKey, encryptJSON, mergeRulePack, parseConfig, moduleRefs, DEFAULT_PACK, type RulePack, randomKey, assertKey, isSafeId, maskEmails, publicLogin, secretsFromEnv, resolvePeriod, DEMO_PERSONA, syntheticEvents, syntheticOrg, showcaseTeam, SHOWCASE_HOST, credentialEnvNames, designsFor, getMetric, condMetrics, imagesIssues, CodedError,
  type Person, type PersonEvents, type ResolvedPeriod, type WrappedBundle, type WrappedConfig,
  localTime, dayOf, inPeriod, startOfDay, deploymentOf, type SourceStatus,
  eventsOfYears, nextYear, noticeLinks, packSummary, summarizeBundle, totalsOf, yearAvailable, type StoredPerson, type StoredSummary, type YearRef,
} from '@git-wrapped/core';
import { mergeRows, openArchive, syncArchive, type Archive, type Kept, type Rebuild, type Synced } from '../archive/archive';
import { catalogueOf, designSeed, recordDesigns } from './designs';
import { accountSecrets, accountsWithoutRole, adminIdentities, administers, identifiable, publicAuth, publicIdentity, workerAccounts } from '../access/auth';
import { identify, numericId } from '../access/identity';
import { rewriteAdminReports, shareableText, writeAdminArea, type AdminKey } from '../site/admin-area';
import type { PersonActivity } from '@git-wrapped/module-api';
import { demoData, loadModules, modulePack, runProviders, writeModuleAssets, type CompiledModules } from '../modules/modules';
import { appTokens, type AppTokens } from '../access/app-token';
import {
  credentialReport, gitlabExpiry, isRejection, noteExpiry, openStored, readCredentials, resolveEnv, sourceStatuses, writeStatusFile,
} from '../access/credentials';
import {
  CONCURRENCY, GitHub, GitLab, HttpError, accountKey, assemblePeople, collectApiSource, collectGitHubOrg, collectGitLabGroups, mapLimit, mergeEvents, type Assembled, type Notice, type TokenProvider,
} from '@git-wrapped/collect/node';

type Log = (m: string) => void;
export interface Dataset {
  events: Map<string, PersonEvents>; names: Map<string, string>; unmatched: string[];
  /** What could not be read. Not published: summed up in the log. */
  notices?: Notice[];
  /** Numeric identifier the collection has already read, by account. Not cached: it is asked again. */
  ids?: Map<string, string>;
}

/** Data of the modules: person → period → module. */
export type ModuleDataByPeriod = Map<string, Map<string, Record<string, unknown>>>;

/** Whether a year is published; null when the configuration does not choose years, and every one is. */
type Shown = ((year: number) => boolean) | null;

const shownYears = (cfg: WrappedConfig, now: Date): Shown => {
  const y = cfg.years;
  if (!y) return null;
  const rule = { open: y.open, automaticFrom: y.automatic_from, closed: y.closed };
  return (year) => yearAvailable(rule, year, { now, timezone: cfg.timezone, publishOn: cfg.publish_on, rollover: cfg.period.rollover });
};

const yearOf = (p: ResolvedPeriod): number => Number(p.start.slice(0, 4));

/** The events of the published years. The demonstration person shows all of theirs. */
function visibleEvents(a: Assembled, cfg: WrappedConfig, shown: Shown): PersonEvents {
  return !shown || a.person.id === 'demo' ? a.events : eventsOfYears(a.events, (d) => shown(Number(localTime(d, cfg.timezone).date.slice(0, 4))));
}

export interface PersonFile { v: 1; id: string; name: string; login?: string; current: string; bundles: Record<string, WrappedBundle> }

/** User of each name, alias and e-mail of `people` for a platform and server: commits of some platforms carry no user. */
export function aliasesFor(cfg: WrappedConfig, platform: string, host?: string, warn?: (n: Notice) => void): Map<string, string> {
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
    warn?.({ source: `${platform}${host ? ` ${host}` : ''}`, step: 'authors', harmless: true, reason: `the alias “${maskEmails(key)}” is in several people of “people” and is not used` });
  }
  return aliases;
}

export async function collectDataset(cfg: WrappedConfig, env: Record<string, string | undefined>, log: Log, now = new Date(), opts: { fetch?: typeof fetch; sleep?: (ms: number) => Promise<void>; now?: () => number; minted?: Set<string>; tokens?: AppTokens; statuses?: SourceStatus[] } = {}): Promise<Dataset> {
  env = resolveEnv(cfg, env);
  const tokens = opts.tokens ?? appTokens(env, { fetch: opts.fetch, sleep: opts.sleep, now: opts.now, minted: opts.minted, log });
  const ids = new Map<string, string>();
  const period = resolvePeriod(cfg.period, now, cfg.timezone);
  // The period starts at 00:00 of the configured time zone, not of UTC.
  const since = cfg.history === 'period' ? startOfDay(period.start, cfg.timezone) : undefined;
  const notices: Notice[] = [];
  const warn = (n: Notice) => { notices.push(n); };
  const events = new Map<string, PersonEvents>();
  const names = new Map<string, string>();
  const unmatched: string[] = [];
  const add = (k: string, v: PersonEvents) => { const prev = events.get(k); events.set(k, prev ? mergeEvents(prev, v) : v); };
  const statuses = opts.statuses ?? sourceStatuses(cfg, env);
  for (const [position, src] of cfg.sources.entries()) {
    const status = statuses.find((x) => x.source === position);
    try {
      const source = src.type === 'github' ? `GitHub ${src.org}` : 'host' in src && src.host ? `${src.type} ${src.host}` : src.type;
      const wait = { sleep: opts.sleep, now: opts.now, maxWaitSeconds: MAX_LIMIT_WAIT_SECONDS, onWait: waitNotice(source, cfg.timezone, log) };
      if (src.type === 'github') {
        let token: string | TokenProvider | undefined = env[src.token_env];
        // The GitHub App belongs to github.com: it is never used with a GitHub Enterprise Server.
        if (!token && !src.host) token = tokens.provider(src.org) ?? undefined;
        if (!token) throw new Error(`The variable ${src.token_env} with a read-only GitHub token (or GITHUB_APP_ID and the private key of a GitHub App) is missing.`);
        let expires: string | null = null;
        const watch: typeof fetch = async (input, init) => {
          const res = await (opts.fetch ?? fetch)(input, init);
          expires = res.headers.get('github-authentication-token-expiration') ?? expires;
          return res;
        };
        const gh = new GitHub({ token, fetch: watch, ...wait, ...(src.host ? { apiUrl: `https://${src.host}/api/v3`, graphqlUrl: `https://${src.host}/api/graphql` } : {}) });
        const got = await collectGitHubOrg(gh, src, { visibility: cfg.visibility, since, onProgress: log, warn });
        for (const [login, ev] of got) add(accountKey('github', login, src.host), ev);
        noteExpiry(status, expires, now);
        const logins = [...got.keys()].sort();
        const step = { source: `GitHub ${src.org}`, step: 'nombres visibles' };
        if (logins.length > 5000) warn({ ...step, harmless: true, reason: `only 5,000 names are requested: ${logins.length - 5000} accounts are shown with their user` });
        // The name is decoration: without it the user is shown, so a failure is reported and stops nothing.
        await mapLimit(logins.slice(0, 5000), CONCURRENCY, async (login) => {
          try {
            const u = await gh.rest<{ name: string | null; id?: unknown }>(`/users/${login}`);
            const id = numericId(u.id);
            if (id) ids.set(accountKey('github', login, src.host), id);
            if (u.name) names.set(accountKey('github', login, src.host), u.name);
          } catch (e) {
            if (!(e instanceof HttpError && e.status === 404)) warn({ ...step, repo: login, harmless: true, reason: (e as Error).message.slice(0, 120) });
          }
        });
      } else if (src.type === 'gitlab') {
        const token = env[src.token_env];
        if (!token) throw new Error(`The variable ${src.token_env} with a read-only GitLab token is missing.`);
        const aliases = aliasesFor(cfg, 'gitlab', src.host, warn);
        const { people, unmatched: um } = await collectGitLabGroups(new GitLab({ host: src.host, token, fetch: opts.fetch, ...wait }), src, { visibility: cfg.visibility, since, aliases, onProgress: log, warn });
        for (const [login, ev] of people) add(accountKey('gitlab', login, src.host), ev);
        for (const [k, n] of um) unmatched.push(`${k} (${n})`);
        noteExpiry(status, await gitlabExpiry(src.host, token, opts.fetch ?? fetch), now);
      } else {
        const got = await collectApiSource(src, { visibility: cfg.visibility, since, env, onProgress: log, aliases: aliasesFor(cfg, src.type, 'host' in src ? src.host : undefined, warn), fetch: opts.fetch, ...wait, warn });
        for (const [k, v] of got.events) add(k, v);
        for (const [k, v] of got.names) names.set(k, v);
        for (const [k, n] of got.unmatched) unmatched.push(`${k} (${n})`);
      }
    } catch (e) {
      if (isRejection(e)) for (const c of status?.credentials ?? []) if (c.state !== 'missing') c.state = c.field === 'token_env' || c.field === 'ssh_key_env' ? 'rejected' : c.state;
      throw e;
    }
  }
  return { events, names, unmatched, notices, ids };
}

/** The CLI can wait for a rate limit to reset (GitHub's takes up to an hour). */
export const MAX_LIMIT_WAIT_SECONDS = 65 * 60;

/** Reports the wait on a rate limit, once even if several reads wait for the same time. */
export function waitNotice(source: string, timezone: string, log: Log): (until: Date) => void {
  const clock = new Intl.DateTimeFormat('es-ES', { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  let announced = 0;
  return (until) => {
    if (until.getTime() - announced < 60_000) return;
    announced = until.getTime();
    log(`warning: ${source}: API rate limit; waiting until ${clock.format(until)} (${timezone})`);
  };
}

/** The summary of what could not be read, grouped by source, data and reason. */
export function noticeSummary(notices: readonly Notice[]): string[] {
  const groups = new Map<string, Set<string>>();
  for (const n of notices) {
    const k = `${n.source} · ${n.step}: ${n.reason}`;
    const repos = groups.get(k) ?? new Set<string>();
    if (n.repo) repos.add(n.repo);
    groups.set(k, repos);
  }
  return [...groups].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, repos]) => {
    const list = [...repos].sort();
    return list.length ? `${k} (${list.length}: ${list.slice(0, 10).join(', ')}${list.length > 10 ? '…' : ''})` : k;
  });
}

/** What an administrator must know about a collection: authors without an account and missing data. */
export function reportDataset(d: Dataset, log: Log): void {
  if (d.unmatched.length) log(`warning: authors without a matching account: ${d.unmatched.length}, for example ${maskEmails(d.unmatched.slice(0, 3).join(', '))}`);
  const lines = noticeSummary(d.notices ?? []);
  if (lines.length) log(`warning: not everything could be read (${lines.length}):\n${lines.map((l) => `  - ${maskEmails(l)}`).join('\n')}`);
}

/** The accounts that get no Wrapped because they look like automations. */
export function reportBots(bots: readonly string[], log: Log): void {
  if (bots.length) log(`accounts treated as bots, without a Wrapped (if one is a person, add it in “people”): ${maskEmails([...bots].sort().join(', '))}`);
}

/** Reads your own rules (YAML) and joins them with the built-in ones. */
export function loadPack(cfg: WrappedConfig, baseDir: string, base: RulePack = DEFAULT_PACK, saved?: string | null): RulePack | undefined {
  const text = saved ?? (cfg.rules ? readLimited(resolveInside(baseDir, cfg.rules, undefined, 'The rules file'), 1024 * 1024, 'The rules file') : null);
  if (text === null) return base === DEFAULT_PACK ? undefined : base;
  const raw = (parseYaml(text) as Partial<RulePack> & { replace_defaults?: boolean }) ?? {};
  const bad = imagesIssues(raw.images)[0];
  if (bad) throw new CodedError(`rules.image.${bad.problem}`, { id: bad.id });
  return mergeRulePack(base, raw);
}

/** Ids of images that rules name and the file does not carry: those rules are drawn with their icon or figure. */
export function missingImages(pack: RulePack): string[] {
  return [...new Set([...pack.badges, ...pack.archetypes].flatMap((r) => (r.image && !(pack.images && Object.hasOwn(pack.images, r.image)) ? [String(r.image)] : [])))];
}

/** Metrics the rules name that neither the engine nor the loaded modules know. */
export function unknownMetrics(pack: RulePack): string[] {
  const found = new Set<string>();
  for (const r of [...pack.badges, ...pack.modifiers, ...pack.archetypes]) for (const m of condMetrics(r.when)) if (!getMetric(m)) found.add(m);
  for (const a of pack.archetypes) for (const p of a.score ?? []) if (!getMetric(p.metric)) found.add(p.metric);
  return [...found];
}

/** The periods a person can have a Wrapped of: the current one and, with history, the calendar years with activity. */
export function periodsFor(events: PersonEvents, cfg: WrappedConfig, now: Date): ResolvedPeriod[] {
  const main = resolvePeriod(cfg.period, now, cfg.timezone);
  if (cfg.period.mode !== 'calendar-year' || cfg.history !== 'all') return [main];
  const dates = [...events.commits.map((c) => c.date), ...events.pulls.map((p) => p.createdAt), ...events.pulls.flatMap((p) => (p.mergedAt ? [p.mergedAt] : [])), ...events.reviews.map((r) => r.date), ...events.issues.map((i) => i.createdAt)];
  const years = new Set(dates.filter((d) => !(Date.parse(d) > now.getTime())).map((d) => Number(localTime(d, cfg.timezone).date.slice(0, 4))));
  const others = [...years].sort().map((year) => resolvePeriod({ mode: 'calendar-year', year }, now, cfg.timezone));
  return [main, ...others.filter((p) => p.label !== main.label)];
}

/** The periods that are published, of the events of the published years. */
function publishedPeriods(events: PersonEvents, cfg: WrappedConfig, now: Date, shown: Shown): ResolvedPeriod[] {
  const all = periodsFor(events, cfg, now);
  return shown ? all.filter((p) => shown(yearOf(p))) : all;
}

/** The totals of each person in a period, for the modules: what was done until `now`, and only of the people who did something. */
function activityOf(assembled: Assembled[], period: ResolvedPeriod, tz: string, now: Date): Record<string, PersonActivity> {
  const out: Record<string, PersonActivity> = {};
  for (const a of assembled) {
    const s = computeStats(eventsUntil(a.events, now).events, period, { tz, me: a.person.accounts.map((x) => x.login) });
    const totals = {
      commits: s['volume.commits'], reviews: s['collab.reviewsGiven'] ?? 0, pullRequests: s['collab.prsOpened'] ?? 0,
      activeDays: s['volume.activeDays'], longestStreak: s['streak.longest'], repositories: s['volume.repos'], languages: s['code.langCount'],
    };
    if (totals.commits || totals.reviews || totals.pullRequests) out[a.person.id] = { ...totals, monthly: s['volume.monthly'] };
  }
  return out;
}

/**
 * Runs the data providers of the modules once per period and stores each person's result in `ext`, by period:
 * the data of one period never reach the Wrapped of another. With `years`, the providers are asked only about the published ones,
 * unless `everyYear` (the previews of the administrators).
 */
export function attachModuleData(mods: CompiledModules | null, cfg: WrappedConfig, dirs: { cwd: string; baseDir: string }, assembled: Assembled[], now: Date, log: Log, everyYear = false): ModuleDataByPeriod {
  const out: ModuleDataByPeriod = new Map();
  if (!mods) return out;
  // Modules receive the same that can be published: never an e-mail address or the Bitbucket account_id.
  const people = assembled.map((a) => ({ id: a.person.id, name: a.person.name, logins: a.person.accounts.filter((x) => x.platform !== 'bitbucket').map((x) => publicLogin(x.login)) }));
  const periods = new Map<string, ResolvedPeriod>();
  const shown = everyYear ? null : shownYears(cfg, now);
  const visible = assembled.map((a) => ({ ...a, events: visibleEvents(a, cfg, shown) }));
  for (const a of visible) for (const p of publishedPeriods(a.events, cfg, now, a.person.id === 'demo' ? null : shown)) periods.set(p.label, p);
  const list = [...periods.values()].sort((a, b) => a.end.localeCompare(b.end));
  const activity = new Map(mods.modules.some((m) => m.def.data?.provide) ? list.map((p) => [p.label, activityOf(visible, p, cfg.timezone, now)] as const) : []);
  const data = runProviders(mods, { ...dirs, people, periods: list.map((p) => ({ start: p.start, end: p.end, label: p.label })), activity, log });
  for (const [label, byPerson] of data) for (const [id, d] of byPerson) out.set(id, (out.get(id) ?? new Map()).set(label, d));
  return out;
}

export function saveDataset(path: string, d: Dataset): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify({ events: [...d.events], names: [...d.names], unmatched: d.unmatched, notices: d.notices ?? [] }));
}
export function loadDataset(path: string): Dataset {
  const j = JSON.parse(readFileSync(path, 'utf8')) as { events: [string, PersonEvents][]; names: [string, string][]; unmatched: string[]; notices?: Notice[] };
  return { events: new Map(j.events), names: new Map(j.names), unmatched: j.unmatched ?? [], notices: j.notices ?? [] };
}

export interface SummaryRow {
  id: string; name: string; login?: string; status: 'activa' | 'pasada' | 'puntual';
  first: string | null; last: string | null; prs: number; reviews: number;
  repos: Record<string, { commits: number; additions: number; deletions: number; months: Record<string, number> }>;
}

/** The user shown for a person. The Bitbucket account_id identifies, but is not shown. */
const shownLogin = (p: Person): string | undefined => {
  const a = p.accounts[0];
  return a && a.platform !== 'bitbucket' ? publicLogin(a.login) : undefined;
};

/** The administrators that are published. A bare e-mail address is not a GitHub user: publishing its local part would name someone else. */
const publicAdmins = (admins: string[]): string[] => admins.filter((a) => a.includes('/') || !a.includes('@')).map(publicLogin);

/** Bitbucket account_id → name shown. */
export function accountLabels(names: ReadonlyMap<string, string>): Map<string, string> {
  const labels = new Map<string, string>();
  for (const [k, n] of names) {
    const a = parseAccountKey(k);
    if (a.platform === 'bitbucket') labels.set(a.login, publicLogin(n));
  }
  return labels;
}

/**
 * Summary of a person for the administration. Days and months are those of the time zone; with `window`, only what falls in it,
 * and with `shown`, only what is dated in a published year.
 */
export function summarize(a: Assembled, now: Date, tz = 'UTC', window?: { start: string; end: string }, shown?: Shown): SummaryRow {
  const within = (d: string) => (!window || inPeriod(d, window.start, window.end, tz)) && (!shown || shown(Number(localTime(d, tz).date.slice(0, 4))));
  const repos: SummaryRow['repos'] = {};
  let first: string | null = null; let last: string | null = null;
  let total = 0;
  for (const c of a.events.commits) {
    if (!within(c.date)) continue;
    total++;
    if (c.merge) continue;
    const r = (repos[c.repo] ??= { commits: 0, additions: 0, deletions: 0, months: {} });
    r.commits++; r.additions += c.additions; r.deletions += c.deletions;
    const d = dayOf(c.date, tz);
    const m = d.slice(0, 7); r.months[m] = (r.months[m] ?? 0) + 1;
    if (!first || d < first) first = d;
    if (!last || d > last) last = d;
  }
  const idleDays = last ? (now.getTime() - Date.parse(last)) / 86400000 : 9999;
  const status = total <= 30 ? 'puntual' : idleDays > 120 ? 'pasada' : 'activa';
  return { id: a.person.id, name: a.person.name, login: shownLogin(a.person), status, first, last, prs: a.events.pulls.filter((p) => within(p.createdAt)).length, reviews: a.events.reviews.filter((r) => within(r.date)).length, repos };
}

const slug = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16);

export interface WriteOptions {
  /** Credentials created during the build, which are not in the environment and cannot appear in the site either. */
  secrets?: Iterable<string>;
  /** The GitHub App access of the build, so as not to ask for another token when identifying accounts. */
  tokens?: AppTokens;
  /** The text of the configuration and rules files, which the administration of an encrypted instance reads. */
  texts?: { config: string; rules: string | null };
  /** The state of the credentials of each source, which the administration reads. */
  statuses?: SourceStatus[];
  /** Identifiers the collection has already read. */
  ids?: Map<string, string>;
  cfg: WrappedConfig; assembled: Assembled[]; out: string; webDir?: string; now: Date; env: Record<string, string | undefined>;
  keysOut?: string; demoId?: string; pack?: RulePack; log: Log;
  /** Compiled modules: written into the site, they bring their screens. */
  modules?: CompiledModules | null;
  /** Data of the modules, by person and period (see `attachModuleData`). */
  moduleData?: ModuleDataByPeriod;
  /** The same about every year, hidden ones included, for the previews of the administrators. */
  previewData?: ModuleDataByPeriod;
  /** See `accountLabels`. */
  labels?: ReadonlyMap<string, string>;
  /** Content security policy of the site: extra origins and options. Those of `auth` in the configuration are added by themselves. */
  csp?: CspOptions;
  /** Language of the identity warnings; English if none is given. */
  lang?: MessageLang;
  /** To ask the providers for the identifier of accounts. Tests replace it. */
  fetch?: typeof fetch;
  /** The archive of closed years, already read, and what to do with it in this build. */
  archive?: { data: Archive; rebuild?: Rebuild; force?: boolean; forget?: string; publicOnly?: boolean; incomplete?: boolean };
}

/** Master secret: the one in WRAPPED_MASTER_KEY (at least 256 bits) or a new random one. */
function masterKey(v: string | undefined, links: boolean, log: Log): string {
  if (!v) {
    log(`warning: WRAPPED_MASTER_KEY is missing: a random master key that is not kept is used, so keys${links ? ' and personal links' : ''} change on every build. Create the variable once with “node -p "require('crypto').randomBytes(32).toString('base64url')"” and store it as a secret.`);
    return randomKey();
  }
  assertKey(v, 'WRAPPED_MASTER_KEY');
  return v;
}

/** A file with keys: only its owner can read it (also if it already existed). */
function writePrivate(path: string, value: unknown): void {
  writeFileSync(path, JSON.stringify(value, null, 2), { mode: 0o600 });
  chmodSync(path, 0o600);
}

/** Computes the Wrapped of one period of a person. `data`: what the modules gave, by person and period. */
function computer(a: Assembled, o: WriteOptions): (events: PersonEvents, period: ResolvedPeriod, data?: ModuleDataByPeriod) => WrappedBundle {
  const { cfg, now, modules: mods } = o;
  const common = {
    person: { id: a.person.id, name: a.person.name, login: shownLogin(a.person) }, tz: cfg.timezone, me: a.person.accounts.map((x) => x.login), sources: a.sources, now,
    demo: cfg.demo || a.person.id === 'demo', pack: o.pack, extraSlides: mods?.extraSlides, labels: o.labels,
  };
  return (events, period, data) => {
    // The demonstration person brings its synthetic data; the others, those of the period and no other.
    const ext = a.person.id === 'demo' && mods ? demoData(mods, 'demo', Number(period.end.slice(0, 4))) : data?.get(a.person.id)?.get(period.label);
    return buildBundle({ ...common, period, events: { ...events, ext: ext ?? events.ext } });
  };
}

/** Reconciles the archive of closed years with what was read. */
function keepYears(assembled: Assembled[], o: WriteOptions, shown: Shown): Promise<Synced> {
  const { cfg, now } = o;
  const { data, ...options } = o.archive!;
  return syncArchive(data, {
    ...options, cfg, now, log: o.log, assembled, pack: o.pack ?? DEFAULT_PACK, shown: shown ?? (() => true), publicOnly: !!options.publicOnly,
    periods: (a) => periodsFor(a.events, cfg, now),
    compute: (a, period) => ({
      bundle: computer(a, o)(a.events, period, o.previewData ?? o.moduleData),
      row: summarize(a, now, cfg.timezone, period),
    }),
  });
}

/**
 * The Wrapped of a person: those of the published years and, apart, those of the hidden ones, which are only built for an
 * administrator of an encrypted instance. null when the person has nothing at all; with something in hidden years only, there is
 * a person without a published year.
 */
function bundlesFor(a: Assembled, o: WriteOptions, shown: Shown, kept?: Map<number, Kept>): { file: PersonFile; hidden: WrappedBundle[] } | null {
  const { cfg, now } = o;
  if (!a.events.commits.length && !a.events.pulls.length && !a.events.reviews.length && !kept) return null;
  const login = shownLogin(a.person);
  const main = resolvePeriod(cfg.period, now, cfg.timezone);
  const compute = computer(a, o);
  /** An archived year under the current name; its totals by year name only the years that are published. */
  const archived = (hidden: boolean): WrappedBundle[] => [...(kept ?? [])]
    .filter(([year]) => (!shown || shown(year)) !== hidden)
    .map(([, k]) => ({ ...k.bundle, person: { id: a.person.id, name: a.person.name, login }, years: k.bundle.years.filter((y) => !shown || hidden || shown(y.year)) }));
  const build = (events: PersonEvents, periods: ResolvedPeriod[], data?: ModuleDataByPeriod, hidden = false) =>
    offeredBundles([...periods.filter((p) => !kept?.has(yearOf(p))).map((p) => compute(events, p, data)), ...archived(hidden)], main);
  const person = { v: 1 as const, id: a.person.id, name: a.person.name, login };
  if (!shown || a.person.id === 'demo') {
    const all = build(a.events, periodsFor(a.events, cfg, now), o.moduleData);
    return all ? { file: { ...person, ...all }, hidden: [] } : null;
  }
  // Every year with activity is a period of its own; with “history: period” only what happened in that one counts.
  const counted = cfg.history === 'all' || [...a.events.commits.map((c) => c.date), ...a.events.pulls.map((p) => p.createdAt), ...a.events.reviews.map((r) => r.date)].some((d) => inPeriod(d, main.start, main.end, cfg.timezone));
  if (!counted && !kept) return null;
  const events = visibleEvents(a, cfg, shown);
  const open = build(events, publishedPeriods(events, cfg, now, shown), o.moduleData);
  const previewed = cfg.encrypt && administers(a.person.accounts, cfg.admins);
  const hidden = previewed ? build(a.events, periodsFor(a.events, cfg, now).filter((p) => !shown(yearOf(p))), o.previewData ?? o.moduleData, true) : null;
  return { file: { ...person, ...(open ?? { bundles: {}, current: '' }) }, hidden: Object.values(hidden?.bundles ?? {}) };
}

/**
 * Every year with something in it, published or not, and for how many people: what the administrators of an encrypted
 * instance see before enabling one. With “history: period”, only the chosen period counts.
 */
function activeYears(assembled: Assembled[], cfg: WrappedConfig, now: Date, kept?: Synced['kept']): { year: number; people: number }[] {
  const main = resolvePeriod(cfg.period, now, cfg.timezone);
  const count = new Map<number, number>();
  for (const a of assembled) {
    if (a.person.id === 'demo') continue;
    const dates = [...a.events.commits.map((c) => c.date), ...a.events.pulls.map((p) => p.createdAt), ...a.events.reviews.map((r) => r.date)];
    const years = new Set(dates.filter((d) => cfg.history === 'all' || inPeriod(d, main.start, main.end, cfg.timezone)).map((d) => Number(localTime(d, cfg.timezone).date.slice(0, 4))));
    for (const y of kept?.get(a.person.id)?.keys() ?? []) years.add(y);
    for (const y of years) count.set(y, (count.get(y) ?? 0) + 1);
  }
  return [...count].map(([year, people]) => ({ year, people })).sort((a, b) => b.year - a.year);
}

/** Whether everything the build reads is public. A repository read from a path or an address may be private whatever «visibility» says. */
const onlyPublic = (cfg: WrappedConfig): boolean => cfg.visibility === 'public' && !cfg.sources.some((s) => s.type === 'git' || s.type === 'git-remote');

export async function writeSite(o: WriteOptions): Promise<{ people: number; files: string[] }> {
  const { cfg, out, now, log } = o;
  // What is dated after this build is not counted.
  let future = 0;
  const assembled = o.assembled.map((a) => { const r = eventsUntil(a.events, now); future += r.ignored; return r.ignored ? { ...a, events: r.events } : a; });
  if (future) log(`warning: ${future} records dated after this build are not counted`);
  const files: string[] = [];
  const data = join(out, 'data');
  // Nothing of an earlier build stays behind: a year hidden since then would still be published.
  for (const old of ['people', 'admin', 'index.json', 'summary.json']) rmSync(join(data, old), { recursive: true, force: true });
  mkdirSync(join(data, 'people'), { recursive: true });
  const shown = shownYears(cfg, now);
  const rule = cfg.years ? { open: cfg.years.open, automaticFrom: cfg.years.automatic_from, closed: cfg.years.closed } : undefined;
  const next = rule ? nextYear(rule, { now, timezone: cfg.timezone, publishOn: cfg.publish_on, rollover: cfg.period.rollover }) : null;
  if (!rule && !cfg.demo && cfg.period.mode === 'calendar-year' && cfg.history === 'all') {
    log(`warning: there is no “years” key: every year is published. To choose them, add “years: { open: [], automatic_from: ${now.getUTCFullYear() + 1} }” and enable the earlier ones when you want`);
  }
  const demoMode = cfg.demo;
  const master = cfg.encrypt ? masterKey(o.env.WRAPPED_MASTER_KEY, cfg.personal_links, log) : '';
  // Without personal links, keys and file names come from another domain: a link handed out before names a file that is no
  // longer published, with a key that opens nothing of this build. Turning the links on again brings the earlier ones back.
  const domain = cfg.personal_links ? '' : 'signin:';
  const synced = o.archive ? await keepYears(assembled, o, shown) : undefined;
  const everybody = synced?.people ?? assembled;
  if (o.keysOut && isInside(o.keysOut, out)) throw new Error(`The keys file (${o.keysOut}) is inside the site (${out}) and would be published. Write it outside the output folder.`);
  const seenIds = new Set<string>();
  const keys: Record<string, { file: string; key: string; link?: string }> = {};
  const index: { id: string; name: string; login?: string; accounts?: { platform: string; host?: string; login: string; uid?: string }[]; commits: number; years: number[]; demo?: boolean }[] = [];
  const workerPeople: { accounts: Person['accounts']; file: string; key: string }[] = [];
  const summary: SummaryRow[] = [];
  /** Who administers with the personal link alone (`admin_by_link`). */
  const linkAdmins: { id: string; file: string; key: string }[] = [];
  /** The figures of each person for the previews of the administration of an encrypted instance. */
  const adminStats: { id: string; name: string; stats: WrappedBundle['stats']; slides: WrappedBundle['slides']; commits: number }[] = [];
  // Who each account is matters where someone signs in: in the file of the key service or in the data of an open site.
  const providers = publicAuth(cfg).providers ?? [];
  const known = cfg.people.flatMap((x) => x.accounts);
  const needsIdentity = cfg.encrypt ? !!o.keysOut : !demoMode && providers.length > 0;
  const tokens = o.tokens ?? appTokens(o.env, { fetch: o.fetch, log });
  // Without a key service nobody reads the accounts file: not worth waiting for a rate limit, which may take an hour.
  const unused = cfg.encrypt && !cfg.auth.key_proxy;
  const who = needsIdentity
    ? await identify(identifiable(o.assembled.filter((a) => a.person.id !== 'demo').flatMap((a) => a.person.accounts), cfg.admins, { known, providers }), cfg, {
      env: o.env, log, fetch: o.fetch, tokens, seen: o.ids, lang: o.lang,
      // With a key service, an accounts file missing people would leave them without access.
      strict: cfg.encrypt && !unused, unused,
      wait: (source) => (unused ? { maxWaitSeconds: 5 } : { maxWaitSeconds: MAX_LIMIT_WAIT_SECONDS, onWait: waitNotice(source, cfg.timezone, log) }),
    })
    : undefined;
  /** The size of each light file, to give the one of an administrator without a Wrapped a size like the others. */
  const sizes: number[] = [];
  let previews = 0;
  const yearPeople = activeYears(everybody, cfg, now, synced?.kept);
  // The design of every year with something in it, decided now. The published file names those of the published years and of
  // the running one; the administration gets all of them.
  const period = resolvePeriod(cfg.period, now, cfg.timezone);
  const web = o.webDir ?? resolve(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'web');
  const running = Number(period.label.match(/\d{4}(?!.*\d{4})/)?.[0] ?? now.getUTCFullYear());
  const designs = designsFor([...yearPeople.map((y) => y.year), running], { catalogue: catalogueOf(web), seed: designSeed(cfg, o.env), configured: cfg.years?.designs, recorded: o.archive?.data.designs });
  const published = Object.fromEntries(Object.entries(designs).filter(([y]) => !shown || shown(Number(y)) || Number(y) === running));
  for (const a of everybody) {
    if (!isSafeId(a.person.id)) throw new Error(`Invalid person identifier: “${a.person.id}”.`);
    if (seenIds.has(a.person.id.toLowerCase())) throw new Error(`Repeated person identifier: “${a.person.id}”.`);
    seenIds.add(a.person.id.toLowerCase());
    const kept = synced?.kept.get(a.person.id);
    const built = bundlesFor(a, o, shown, kept);
    if (!built) continue;
    const pf = built.file;
    const visible = { ...a, events: visibleEvents(a, cfg, shown) };
    // What the archive holds of a year replaces what the sources say of it.
    const counted: Shown = a.person.id === 'demo' ? null : kept ? (year) => (!shown || shown(year)) && !kept.has(year) : shown;
    const row = summarize(visible, now, cfg.timezone, cfg.history === 'period' ? resolvePeriod(cfg.period, now, cfg.timezone) : undefined, counted);
    const archived = [...(kept ?? [])].filter(([year]) => !shown || shown(year)).map(([, k]) => k.row);
    summary.push(archived.length ? mergeRows([row, ...archived], now) : row);
    const cur = pf.bundles[pf.current] as WrappedBundle | undefined;
    const accounts = await Promise.all(a.person.accounts.map(async (x) => {
      const uid = who && a.person.id !== 'demo' ? await publicIdentity(x, who) : undefined;
      return { platform: x.platform, ...(x.host ? { host: x.host } : {}), login: publicLogin(x.login), ...(uid ? { uid } : {}) };
    }));
    index.push({ id: a.person.id, name: a.person.name, login: pf.login, accounts, commits: cur?.stats['volume.commits'] ?? 0, years: Object.values(pf.bundles).map((b) => yearOf(b.period)), demo: a.person.id === o.demoId || undefined });
    const bundles = Object.values(pf.bundles);
    const ref = (b: WrappedBundle, file: string): YearRef<StoredSummary> => ({ key: b.period.label, year: yearOf(b.period), start: b.period.start, end: b.period.end, file, summary: packSummary(summarizeBundle(b.period.label, b)) });
    const light = (years: YearRef<StoredSummary>[]): StoredPerson => ({ v: 2, id: pf.id, name: pf.name, login: pf.login, current: pf.current || null, years, next, totals: totalsOf(years) });
    if (cfg.encrypt) {
      if (cur && adminStats.length < 60) adminStats.push({ id: pf.id, name: pf.name, stats: cur.stats, slides: cur.slides, commits: cur.stats['volume.commits'] });
      const key = await deriveKey(master, domain + a.person.id);
      const file = slug(domain + a.person.id + master);
      // One opaque name per person and year: the listing does not say which files are of the same person, nor of which year.
      const seal = async (b: WrappedBundle, what: 'year' | 'preview'): Promise<YearRef<StoredSummary>> => {
        const name = slug(`${domain}${what}:${a.person.id}:${b.period.label}${master}`);
        writeFileSync(join(data, 'people', `${name}.enc`), await encryptJSON(b, key, name));
        files.push(`data/people/${name}.enc`);
        return ref(b, `${name}.enc`);
      };
      const years: YearRef<StoredSummary>[] = [];
      for (const b of bundles) years.push(await seal(b, 'year'));
      // An administrator checks their own hidden years before enabling them. Only their key opens these.
      const preview: NonNullable<StoredPerson['preview']> = [];
      for (const b of built.hidden) preview.push({ ...await seal(b, 'preview'), design: designs[yearOf(b.period)] });
      previews += preview.length;
      // The role travels only inside the encrypted file: nothing readable on the site says who has it.
      const linkAdmin = cfg.admin_by_link && administers(a.person.accounts, cfg.admins);
      if (linkAdmin) linkAdmins.push({ id: a.person.id, file, key });
      const own: StoredPerson = { ...light(years), ...(preview.length ? { preview } : {}), ...(linkAdmin ? { admin: true as const } : {}) };
      sizes.push(Buffer.byteLength(JSON.stringify(own)));
      writeFileSync(join(data, 'people', `${file}.enc`), await encryptJSON(own, key, file));
      files.push(`data/people/${file}.enc`);
      keys[a.person.id] = { file, key, ...(cfg.personal_links ? { link: `#u=${file}&k=${key}` } : {}) };
      workerPeople.push({ accounts: a.person.accounts, file, key });
    } else {
      const years: YearRef<StoredSummary>[] = [];
      for (const b of bundles) {
        const name = `${a.person.id}/${yearOf(b.period)}.json`;
        mkdirSync(join(data, 'people', a.person.id), { recursive: true });
        writeFileSync(join(data, 'people', name), JSON.stringify(b));
        files.push(`data/people/${name}`);
        years.push(ref(b, name));
      }
      writeFileSync(join(data, 'people', `${a.person.id}.json`), JSON.stringify(light(years)));
      files.push(`data/people/${a.person.id}.json`);
    }
  }
  if (shown && !cfg.encrypt && cfg.admins.length) log('“years”: an instance that is not encrypted has no preview of the hidden years');
  if (previews) log(`previews of hidden years written for the administrators: ${previews}`);
  const pub = {
    v: 1, title: cfg.title, languages: cfg.languages, timezone: cfg.timezone, period: period.label,
    publishOn: cfg.publish_on ?? null, encrypted: cfg.encrypt, demo: demoMode, generatedAt: now.toISOString(), people: index.length,
    slideSeconds: cfg.story.slide_seconds,
    demoId: o.demoId ?? null, ...repoInfo(o.env), deployment: deploymentOf(o.env),
    // The store is behind the sign-in service, which knows the administrators of encrypted instances.
    ...(cfg.settings && cfg.encrypt && cfg.auth.key_proxy ? { settingsStore: true } : {}),
    // Next to the example person there is real activity: it can only be called “public” if nothing private was read.
    ...(cfg.demo_user && !demoMode && onlyPublic(cfg) ? { publicData: true } : {}),
    ...(cfg.period.compare_previous ? {} : { comparePrevious: false }),
    ...(cfg.encrypt && !cfg.personal_links ? { personalLinks: false } : {}),
    // The web recomputes in the browser with the same rule; the day only needs telling when it is not the usual one.
    ...(cfg.period.rollover !== DEFAULT_ROLLOVER ? { rollover: cfg.period.rollover } : {}),
    // The update in the browser leaves the hidden years out by the same rule.
    ...(rule ? { years: rule } : {}),
  };
  Object.assign(pub, { designs: published });
  // Which years are archived. An open site says it of the published ones only.
  const notices = demoMode ? [] : noticeLinks(cfg, o.env.GITHUB_REPOSITORY);
  if (notices.length) Object.assign(pub, { notices });
  if (synced && !cfg.encrypt) Object.assign(pub, { archive: synced.state.filter((s) => !shown || shown(s.year)) });
  if (!publicAuth(cfg).providers?.length && !demoMode && !cfg.demo_user) {
    log(cfg.encrypt
      ? 'warning: there are no sign-in providers in “auth.providers”: the site is only entered with the personal link'
      : 'warning: there are no sign-in providers in “auth.providers”: nobody will be able to enter the site');
  }
  // An encrypted site names nobody: there only the key service grants the administrator role.
  Object.assign(pub, { auth: publicAuth(cfg), admins: cfg.encrypt ? [] : publicAdmins(cfg.admins) });
  if (!cfg.encrypt && who) {
    const adminIds = await adminIdentities(cfg.admins, who, { known, providers });
    if (Object.keys(adminIds).length) Object.assign(pub, { adminIds });
  }
  // In the build log only: none of this is published.
  const roleless = accountsWithoutRole(o.assembled.filter((a) => a.person.id !== 'demo').map((a) => a.person), cfg.admins);
  if (roleless.length) log(`warning: the administrator role belongs to each account written in “admins”, not to the person; other accounts of an administrator do not have it: ${roleless.map((x) => `“${maskEmails(x)}”`).join(', ')}. Add them to “admins” if they must administer too`);
  if (cfg.admin_by_link && !cfg.encrypt) log('warning: “admin_by_link” has no effect without “encrypt: true”');
  else if (cfg.admin_by_link && !linkAdmins.length) log('warning: “admin_by_link” is on, but no person with a Wrapped has an account in “admins”');
  else if (linkAdmins.length) log(`warning: “admin_by_link” is on: the personal link also opens the administration area for: ${linkAdmins.map((x) => `“${x.id}”`).join(', ')}. Whoever holds one of these links is an administrator`);
  if (cfg.encrypt && cfg.admins.length && !cfg.auth.key_proxy && !linkAdmins.length) log('warning: there are “admins” in an encrypted instance without “auth.key_proxy”: nobody will be able to enter the administration');
  if (cfg.encrypt && !cfg.personal_links) log('“personal_links” is off: no personal link exists, and the keys are not those of a site with links, so the key service needs the worker-accounts.json of a build with this setting');
  if (cfg.settings && !(cfg.encrypt && cfg.auth.key_proxy)) log('warning: saving from the administration needs “encrypt: true” and “auth.key_proxy”: with “settings” alone the saved values are only read by the build');
  writeFileSync(join(data, 'config.json'), JSON.stringify(pub));
  // What the key service will give each account: its file, its key and whether that account administers.
  const worker = cfg.encrypt ? workerAccounts(workerPeople, cfg.admins, { known, providers, identify: who }) : undefined;
  // Which credentials exist and which fail is only read by administrators.
  const report = o.statuses?.length ? credentialReport(o.statuses, now) : undefined;
  /** Keys of the administrators without a Wrapped, by their account in the key service. */
  const adminOnly: Record<string, AdminKey> = {};
  let dataKey: string | undefined;
  if (worker && cfg.admins.length) {
    for (const [name, a] of Object.entries(worker.accounts)) {
      if (!a.admin || a.file) continue;
      const own = { file: slug(`${domain}admin:${name}${master}`), key: await deriveKey(master, `${domain}admin:${name}`) };
      adminOnly[name] = own;
      Object.assign(a, own);
      // Their file opens like any other and says there is no Wrapped in it. It is padded to the size of a usual one.
      const empty = { v: 2, id: '', name: '', current: null, years: [], next: null, totals: totalsOf([]), noWrapped: true, pad: '' };
      const usual = [...sizes].sort((x, y) => x - y)[Math.floor(sizes.length / 2)] ?? 0;
      empty.pad = 'x'.repeat(Math.max(0, usual - Buffer.byteLength(JSON.stringify(empty))));
      writeFileSync(join(data, 'people', `${own.file}.enc`), await encryptJSON(empty, own.key, own.file));
      files.push(`data/people/${own.file}.enc`);
    }
    const admins = [...Object.values(worker.accounts).flatMap((a) => (a.admin && a.file && a.key ? [{ file: a.file, key: a.key }] : [])), ...linkAdmins.map(({ file, key }) => ({ file, key }))];
    const secrets = [...secretsFromEnv(o.env, credentialEnvNames(cfg.sources)), master, ...(o.secrets ?? []), ...tokens.minted];
    const shared = (text: string | null | undefined, what: string): string | null => {
      if (text === null || text === undefined) return null;
      const ok = shareableText(text, secrets);
      if (ok === null) log(`warning: the ${what} file seems to hold a credential, so the administration does not carry it: keep credentials in environment variables`);
      return ok;
    };
    dataKey = await writeAdminArea(data, {
      admins: [...new Map(admins.map((a) => [a.file, a])).values()],
      others: [...workerPeople.map((p) => p.file), ...Object.values(adminOnly).map((a) => a.file)],
      report,
      site: { v: 1, index, summary, years: yearPeople, designs, ...(synced ? { archive: synced.state } : {}), config: shared(o.texts?.config, 'configuration'), rules: shared(o.texts?.rules, 'rules') },
      stats: adminStats,
    });
  }
  if (report && !worker) writeFileSync(join(data, 'credentials.json'), JSON.stringify(report));
  if (!cfg.encrypt) {
    writeFileSync(join(data, 'index.json'), JSON.stringify(index));
    writeFileSync(join(data, 'summary.json'), JSON.stringify(summary));
  }
  if (existsSync(web)) cpSync(web, out, { recursive: true });
  else log(`warning: the web app is not found in ${web}; only the data have been written`);
  if (o.modules) writeModuleAssets(out, o.modules);
  if (cfg.domain) writeFileSync(join(out, 'CNAME'), cfg.domain + '\n');
  writeFileSync(join(out, '.nojekyll'), '');
  // The site as an app: manifest and links first, then the security policy over the final pages, then the worker with the content of the shell.
  const csp: CspOptions = { ...o.csp, connect: [...(o.csp?.connect ?? []), ...connectOrigins(cfg)] };
  writeSocial(out, { title: cfg.title, languages: cfg.languages, url: cfg.url ?? (cfg.domain ? `https://${cfg.domain}/` : undefined) });
  const app = preparePwa(out, { title: cfg.title, languages: cfg.languages });
  app.warnings.forEach((w) => log(`warning: ${w}`));
  const sec = hardenSite(out, csp);
  hardenOffline(out, csp);
  const shell = finishPwa(out);
  if (shell) log(`installable app: ${shell.files.length} shell files in the offline cache (version ${shell.version})`);
  sec.warnings.forEach((w) => log(`warning: ${w}`));
  if (worker && o.keysOut) {
    mkdirSync(dirname(o.keysOut), { recursive: true });
    writePrivate(o.keysOut, { people: keys, ...(Object.keys(adminOnly).length ? { admins: adminOnly } : {}) });
    log(`personal keys written to ${o.keysOut} (not published)`);
    const accountsFile = join(dirname(o.keysOut), 'worker-accounts.json');
    const { accounts, unresolved } = worker;
    writePrivate(accountsFile, accounts);
    // The same map as the secrets of a Worker, ready for `wrangler secret bulk`.
    writePrivate(join(dirname(o.keysOut), 'worker-secrets.json'), accountSecrets(Object.entries(accounts)));
    for (const a of unresolved) log(`warning: the key service cannot recognise the administrator “${maskEmails(a)}”: add their account in “people” (in Azure DevOps, with “tenant” and “subject”)`);
    log(`accounts for the key Worker written to ${accountsFile} (not published)`);
    for (const p of workerPeople) {
      for (const a of p.accounts) {
        if (a.platform === 'azure-devops' && !(a.tenant && a.subject)) log(`warning: the Azure DevOps account “${maskEmails(a.login)}” has no “tenant” and “subject”: it will not get its key when signing in`);
      }
    }
  }
  const secrets = [...secretsFromEnv(o.env, [...credentialEnvNames(cfg.sources), 'WRAPPED_MASTER_KEY_PREVIOUS']), master, ...Object.values(keys).map((k) => k.key), ...Object.values(adminOnly).map((a) => a.key), dataKey, ...(o.secrets ?? []), ...tokens.minted];
  assertNoSecrets(out, secrets);
  // Only a build that got this far changes the archive.
  if (synced) {
    recordDesigns(o.archive!.data, o.archive!.publicOnly ? published : designs);
    await synced.save();
    if (existsSync(o.archive!.data.dir)) assertNoSecrets(o.archive!.data.dir, secrets);
  }
  log(`site written to ${out}: ${index.length} people`);
  return { people: index.length, files };
}

export interface BuildOptions {
  out: string; webDir?: string; cache?: string; fromCache?: boolean; keysOut?: string; env?: Record<string, string | undefined>; now?: Date; log?: Log; csp?: CspOptions;
  /** Where to leave the state of the credentials if the build fails because of one (the site that stays published). */
  statusFile?: string;
  /** Archived years to compute again, and whether to do it when that leaves less than the archive holds. */
  rebuild?: Rebuild;
  force?: boolean;
  /** Identifier of a person whose archived years are deleted. */
  forget?: string;
  /** Rejects an encrypted instance without WRAPPED_MASTER_KEY, instead of using a key that is not kept. */
  requireMasterKey?: boolean;
  /** Language of the warnings about the configuration. */
  lang?: MessageLang;
  /** Modules besides those of the configuration (paths or packages), for example those of the `modules` input of the Action. */
  modules?: string[];
  /** Working directory: module paths and their files are relative to it. By default, the current one. */
  cwd?: string;
  /** Replaces `fetch` in the requests to the providers. */
  fetch?: typeof fetch;
}

/** Joins the modules of the configuration with those of the command line, without repeating paths. */
function allModuleRefs(cfg: WrappedConfig, extra: string[] = []): ReturnType<typeof moduleRefs> {
  const refs = moduleRefs(cfg);
  for (const p of extra.map((x) => x.trim()).filter(Boolean)) if (!refs.some((r) => r.path === p)) refs.push({ path: p, options: {} });
  return refs;
}

export async function buildFromConfig(cfgPath: string, o: BuildOptions): Promise<void> {
  const log = o.log ?? console.log;
  const given = o.env ?? process.env;
  const now = o.now ?? new Date();
  const cwd = o.cwd ?? process.cwd();
  const parsed = readEffective(cfgPath);
  const cfg = parsed.config;
  const lang = o.lang ?? 'en';
  parsed.notes.forEach((n) => log(`${lang === 'es' ? 'aviso' : 'warning'}: ${renderMessage(n.code, n.params, lang)}`));
  if (parsed.overridden.length) log(`saved settings used instead of what the configuration says: ${parsed.overridden.join(', ')}`);
  const read = readCredentials(cfg, given);
  const saved = await openStored(cfg, read.env, parsed.sealed);
  const { env } = saved;
  const failed = [...read.failed, ...saved.failed];
  saved.unused.forEach((e) => log(`${lang === 'es' ? 'aviso' : 'warning'}: ${e.text(lang)}`));
  const statuses = sourceStatuses(cfg, env, saved.stored);
  const reportFailure = async () => {
    if (!o.statusFile || !statuses.some((s) => s.credentials.some((c) => c.state === 'missing' || c.state === 'rejected'))) return;
    const report = credentialReport(statuses, now);
    try {
      if (!cfg.encrypt) writeStatusFile(o.statusFile, report);
      // Without the master key nothing is left in an encrypted site.
      else if (env.WRAPPED_MASTER_KEY && o.keysOut) await rewriteAdminReports(dirname(o.statusFile), o.keysOut, report);
    } catch {
      // The error that matters is that of the build.
      log('warning: the state of the credentials could not be left in the published site');
    }
  };
  if (failed[0]) { await reportFailure(); throw failed[0]; }
  // Before collecting anything: an automatic publication with a random key would change every link on each build.
  if (o.requireMasterKey && cfg.encrypt && !env.WRAPPED_MASTER_KEY) throw new Error('The instance is encrypted (“encrypt: true”) and WRAPPED_MASTER_KEY is missing (or the file of WRAPPED_MASTER_KEY_FILE is empty): nothing is built or published. Create the key once with “node -p "require(\'crypto\').randomBytes(32).toString(\'base64url\')"” and store it as a secret.');
  if (o.cache && isInside(o.cache, o.out)) throw new Error(`The cache (${o.cache}) is inside the site (${o.out}) and would be published. Use another path with --cache.`);
  const baseDir = dirname(resolve(cfgPath));
  if (!cfg.archive && (o.rebuild || o.forget)) throw new Error('“--rebuild-years” and “--forget” need the “archive” key in the configuration.');
  const keeps = cfg.demo ? undefined : cfg.archive;
  const archiveDir = keeps && resolve(baseDir, keeps.dir);
  if (archiveDir && (isInside(archiveDir, o.out) || isInside(o.out, archiveDir))) throw new Error(`The archive (${archiveDir}) and the site (${o.out}) must be in separate folders.`);
  if (archiveDir && cfg.encrypt && !env.WRAPPED_MASTER_KEY) throw new Error('An encrypted instance needs WRAPPED_MASTER_KEY to keep an archive: with a random key it could not be read again.');
  // In a repository everyone can read, a plain archive holds only what the site already publishes of public data.
  const publicOnly = !!archiveDir && !cfg.encrypt && env.GITHUB_ACTIONS === 'true' && env.GW_REPOSITORY_VISIBILITY !== 'private';
  if (publicOnly && !onlyPublic(cfg)) throw new Error('This repository can be read by others and the archive would be in plain text with data that is not only public. Turn on “encrypt: true”, run from a private repository, or remove “archive”.');
  const archive = archiveDir ? await openArchive(archiveDir, { encrypt: cfg.encrypt, master: cfg.encrypt ? env.WRAPPED_MASTER_KEY! : '', previous: cfg.encrypt ? env.WRAPPED_MASTER_KEY_PREVIOUS : undefined, log }) : undefined;
  const mods = await loadModules(allModuleRefs(cfg, o.modules), { cwd, baseDir, log });
  const pack = loadPack(cfg, baseDir, modulePack(mods), parsed.rules);
  const unknown = unknownMetrics(pack ?? DEFAULT_PACK);
  const missing = missingImages(pack ?? DEFAULT_PACK);
  if (missing.length) log(`warning: the rules name ${missing.map((m) => `the image “${m}”`).join(', ')}, which “images” does not have: the icon or the figure is drawn instead.`);
  if (unknown.length) log(`warning: the rules use ${unknown.map((m) => `the metric “${m}”`).join(', ')}, which does not exist: those conditions are not evaluated. If a module brings it, enable it in “modules”.`);
  // One GitHub App access to collect and to identify accounts. Its tokens stay in “minted”, which cannot appear in the site.
  const minted = new Set<string>();
  const tokens = appTokens(env, { fetch: o.fetch, minted, log });
  const dataset = o.fromCache && o.cache && existsSync(o.cache) ? loadDataset(o.cache) : await collectDataset(cfg, env, log, now, { fetch: o.fetch, tokens, statuses }).catch(async (e: unknown) => { await reportFailure(); throw e; });
  if (o.cache && !o.fromCache) saveDataset(o.cache, dataset);
  reportDataset(dataset, log);
  const people: Person[] = cfg.people;
  const bots: string[] = [];
  const assembled = assemblePeople(dataset.events, people, { mode: cfg.people_mode, exclude: cfg.exclude, names: dataset.names, onBot: (a) => bots.push(a) });
  reportBots(bots, log);
  const moduleData = attachModuleData(mods, cfg, { cwd, baseDir }, assembled, now, log);
  // Asked a second time, about every year, only where an administrator can preview a hidden one.
  const previewData = cfg.years && (archive || (cfg.encrypt && cfg.admins.length)) ? attachModuleData(mods, cfg, { cwd, baseDir }, assembled, now, () => {}, true) : undefined;
  // So that the administrator knows which account_id to put in “login”: the Bitbucket accounts no configured person has.
  const listed = new Set(people.flatMap((p) => p.accounts.map((a) => accountKey(a.platform, a.login, a.host))));
  for (const [k, n] of dataset.names) {
    if (parseAccountKey(k).platform === 'bitbucket' && !listed.has(k)) log(`Bitbucket account without a configured person: “${maskEmails(n)}”, login: ${parseAccountKey(k).login}`);
  }
  // A demonstration that reads nothing is built with the invented team.
  const showcase = cfg.demo && !cfg.sources.length;
  if (showcase) assembled.splice(0, assembled.length, ...showcaseAssembled(now));
  else if (cfg.demo_user) assembled.unshift(demoAssembled(now));
  await writeSite({ texts: { config: parsed.text, rules: parsed.rules }, cfg, assembled, out: o.out, webDir: o.webDir, now, env, keysOut: o.keysOut, demoId: showcase || cfg.demo_user ? 'demo' : undefined, pack, log, csp: o.csp, modules: mods, moduleData, previewData, labels: accountLabels(dataset.names), fetch: o.fetch, tokens, secrets: minted, ids: dataset.ids, lang, statuses, archive: archive && { data: archive, rebuild: o.rebuild, force: o.force, forget: o.forget, publicOnly, incomplete: (dataset.notices ?? []).some((n) => !n.harmless) } });
}

/** The demonstration person. It is invented up to 31 December and cut at the time of the build: nothing happens after "now". */
export function demoAssembled(now: Date): Assembled {
  const year = now.getUTCFullYear();
  const { events } = eventsUntil(syntheticEvents(7, DEMO_PERSONA, `${year - 3}-01-01`, `${year}-12-31`), now);
  return { person: { id: 'demo', name: 'Demo Persona', accounts: [{ platform: 'github', login: 'demo-user' }] }, events, sources: ['demo'] };
}

/** The invented team of a demonstration, cut at the time of the build like the demonstration person. */
export function showcaseAssembled(now: Date): Assembled[] {
  const year = Number(resolvePeriod({ mode: 'calendar-year' }, now).start.slice(0, 4));
  return showcaseTeam(year).map((p) => ({
    person: { id: p.id, name: p.name, accounts: [{ platform: 'gitea' as const, host: SHOWCASE_HOST, login: p.login }] },
    events: eventsUntil(p.events, now).events, sources: ['demo'],
  }));
}

/** Demonstration site with synthetic data: a fictional person and an example organisation. With modules, their demonstration data too. */
export async function buildDemo(o: { out: string; webDir?: string; now?: Date; title?: string; log?: Log; domain?: string; modules?: string[]; cwd?: string }): Promise<void> {
  const now = o.now ?? new Date();
  // The current year by the change-of-year rule: in January it is still the one that has just ended, which is the one with data.
  const year = Number(resolvePeriod({ mode: 'calendar-year' }, now).start.slice(0, 4));
  const from = `${year - 3}-01-01`; const to = `${year}-12-31`;
  const log = o.log ?? console.log;
  const cfg = parseConfig(`title: ${JSON.stringify(o.title ?? 'git-wrapped demo')}\ndemo: true\n${o.domain ? `domain: ${o.domain}\n` : ''}period:\n  mode: calendar-year\n  year: ${year}\n`);
  const cwd = o.cwd ?? process.cwd();
  const mods = await loadModules(allModuleRefs(cfg, o.modules), { cwd, log });
  const assembled: Assembled[] = [demoAssembled(now)];
  for (const p of syntheticOrg(21, from, to)) assembled.push({ person: { id: p.id, name: p.name, accounts: [{ platform: 'github', login: p.name.split(' ')[0]!.toLowerCase() }] }, events: eventsUntil(p.events, now).events, sources: ['demo'] });
  await writeSite({ cfg, assembled, out: o.out, webDir: o.webDir, now, env: {}, demoId: 'demo', pack: modulePack(mods) === DEFAULT_PACK ? undefined : modulePack(mods), log, modules: mods });
}
