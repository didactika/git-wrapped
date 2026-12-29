import { repoInfo } from './repoinfo';
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { assertNoSecrets, connectOrigins, hardenSite, isInside, readLimited, resolveInside, type CspOptions } from './harden';
import { finishPwa, hardenOffline, preparePwa } from './pwa';
import { createHash } from 'node:crypto';
import { parse as parseYaml } from 'yaml';
import { dirname, join, resolve } from 'node:path';
import {
  buildBundle, eventsUntil, offeredBundles, renderMessage, type MessageLang, DEFAULT_ROLLOVER, parseAccountKey, deriveKey, encryptJSON, mergeRulePack, parseConfig, parseConfigDetailed, moduleRefs, DEFAULT_PACK, type RulePack, randomKey, assertKey, isSafeId, maskEmails, publicLogin, secretsFromEnv, resolvePeriod, DEMO_PERSONA, syntheticEvents, syntheticOrg, credentialEnvNames, getMetric, type Cond,
  type Person, type PersonEvents, type ResolvedPeriod, type WrappedBundle, type WrappedConfig,
  localTime, dayOf, inPeriod, startOfDay, deploymentOf, type SourceStatus,
} from '@git-wrapped/core';
import { accountsWithoutRole, adminIdentities, identifiable, publicAuth, publicIdentity, workerAccounts } from './auth';
import { identify, numericId } from './identity';
import { demoData, loadModules, modulePack, runProviders, writeModuleAssets, type CompiledModules } from './modules';
import { appTokens, type AppTokens } from './apptoken';
import {
  credentialReport, gitlabExpiry, isRejection, noteExpiry, readCredentials, resolveEnv, rewriteAdminReports, sourceStatuses, writeAdminReports, writeStatusFile,
} from './credentials';
import {
  CONCURRENCY, GitHub, GitLab, HttpError, accountKey, assemblePeople, collectApiSource, collectGitHubOrg, collectGitLabGroups, mapLimit, mergeEvents, type Assembled, type Notice, type TokenProvider,
} from '@git-wrapped/collect/node';

type Log = (m: string) => void;
export interface Dataset {
  events: Map<string, PersonEvents>; names: Map<string, string>; unmatched: string[];
  /** Lo que no se ha podido leer. No se publica: se resume en el registro. */
  notices?: Notice[];
  /** Identificador numérico que la recolección ya ha leído, por cuenta. No se guarda en la caché: se vuelve a preguntar. */
  ids?: Map<string, string>;
}

/** Datos de los módulos: persona → periodo → módulo. */
export type ModuleDataByPeriod = Map<string, Map<string, Record<string, unknown>>>;

export interface PersonFile { v: 1; id: string; name: string; login?: string; current: string; bundles: Record<string, WrappedBundle> }

/** Usuario de cada nombre, alias y correo de `people` para una plataforma y servidor: los commits de algunas plataformas no llevan usuario. */
export function aliasesFor(cfg: WrappedConfig, platform: string, host?: string, warn?: (n: Notice) => void): Map<string, string> {
  const aliases = new Map<string, string>();
  const repeated = new Set<string>();
  /** Un nombre o correo que reclaman dos personas no es de ninguna. */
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
    warn?.({ source: `${platform}${host ? ` ${host}` : ''}`, step: 'autores', reason: `el alias «${maskEmails(key)}» está en varias personas de «people» y no se usa` });
  }
  return aliases;
}

export async function collectDataset(cfg: WrappedConfig, env: Record<string, string | undefined>, log: Log, now = new Date(), opts: { fetch?: typeof fetch; sleep?: (ms: number) => Promise<void>; now?: () => number; minted?: Set<string>; tokens?: AppTokens; statuses?: SourceStatus[] } = {}): Promise<Dataset> {
  env = resolveEnv(cfg, env);
  const tokens = opts.tokens ?? appTokens(env, { fetch: opts.fetch, sleep: opts.sleep, now: opts.now, minted: opts.minted, log });
  const ids = new Map<string, string>();
  const period = resolvePeriod(cfg.period, now, cfg.timezone);
  // El periodo empieza a las 00:00 de la zona horaria configurada, no de UTC.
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
        // La GitHub App es de github.com: nunca se usa con un GitHub Enterprise Server.
        if (!token && !src.host) token = tokens.provider(src.org) ?? undefined;
        if (!token) throw new Error(`Falta la variable ${src.token_env} con un token de solo lectura de GitHub (o GITHUB_APP_ID y la clave privada de una GitHub App).`);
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
        if (logins.length > 5000) warn({ ...step, reason: `solo se piden 5 000 nombres: ${logins.length - 5000} cuentas se muestran con su usuario` });
        // El nombre es un adorno: sin él se muestra el usuario, así que un fallo se avisa y no detiene nada.
        await mapLimit(logins.slice(0, 5000), CONCURRENCY, async (login) => {
          try {
            const u = await gh.rest<{ name: string | null; id?: unknown }>(`/users/${login}`);
            const id = numericId(u.id);
            if (id) ids.set(accountKey('github', login, src.host), id);
            if (u.name) names.set(accountKey('github', login, src.host), u.name);
          } catch (e) {
            if (!(e instanceof HttpError && e.status === 404)) warn({ ...step, repo: login, reason: (e as Error).message.slice(0, 120) });
          }
        });
      } else if (src.type === 'gitlab') {
        const token = env[src.token_env];
        if (!token) throw new Error(`Falta la variable ${src.token_env} con un token de solo lectura de GitLab.`);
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

/** La CLI puede esperar a que se reponga un límite de uso (el de GitHub tarda hasta una hora). */
export const MAX_LIMIT_WAIT_SECONDS = 65 * 60;

/** Avisa de que se espera a un límite de uso, una sola vez aunque varias lecturas a la vez esperen a la misma hora. */
export function waitNotice(source: string, timezone: string, log: Log): (until: Date) => void {
  const clock = new Intl.DateTimeFormat('es-ES', { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  let announced = 0;
  return (until) => {
    if (until.getTime() - announced < 60_000) return;
    announced = until.getTime();
    log(`aviso: ${source}: límite de uso de la API; se espera hasta las ${clock.format(until)} (${timezone})`);
  };
}

/** El resumen de lo que no se ha podido leer, agrupado por fuente, dato y motivo. */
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

/** Lo que quien administra debe saber de una recolección: autores sin cuenta y datos que faltan. */
export function reportDataset(d: Dataset, log: Log): void {
  if (d.unmatched.length) log(`aviso: ${d.unmatched.length} autores sin cuenta asociada, por ejemplo ${maskEmails(d.unmatched.slice(0, 3).join(', '))}`);
  const lines = noticeSummary(d.notices ?? []);
  if (lines.length) log(`aviso: no se ha podido leer todo (${lines.length}):\n${lines.map((l) => `  - ${maskEmails(l)}`).join('\n')}`);
}

/** Las cuentas que no reciben Wrapped por parecer automatizaciones. */
export function reportBots(bots: readonly string[], log: Log): void {
  if (bots.length) log(`cuentas tratadas como bots, sin Wrapped (si alguna es una persona, añádela en «people»): ${maskEmails([...bots].sort().join(', '))}`);
}

/** Lee las reglas propias (YAML) y las une con las de serie. */
export function loadPack(cfg: WrappedConfig, baseDir: string, base: RulePack = DEFAULT_PACK): RulePack | undefined {
  if (!cfg.rules) return base === DEFAULT_PACK ? undefined : base;
  const raw = parseYaml(readLimited(resolveInside(baseDir, cfg.rules, undefined, 'El archivo de reglas'), 1024 * 1024, 'El archivo de reglas')) as Partial<RulePack> & { replace_defaults?: boolean };
  return mergeRulePack(base, raw ?? {});
}

/** Métricas que las reglas nombran y que ni el motor ni los módulos cargados conocen. */
export function unknownMetrics(pack: RulePack): string[] {
  const found = new Set<string>();
  const walk = (c: Cond): void => { if ('all' in c) c.all.forEach(walk); else if ('any' in c) c.any.forEach(walk); else if ('metric' in c && !getMetric(c.metric)) found.add(c.metric); };
  for (const r of [...pack.badges, ...pack.modifiers]) if (r.when) walk(r.when);
  for (const a of pack.archetypes) for (const p of a.score ?? []) if (!getMetric(p.metric)) found.add(p.metric);
  return [...found];
}

/** Los periodos de los que una persona puede tener un Wrapped: el actual y, con historia, los años naturales en los que hay actividad. */
export function periodsFor(events: PersonEvents, cfg: WrappedConfig, now: Date): ResolvedPeriod[] {
  const main = resolvePeriod(cfg.period, now, cfg.timezone);
  if (cfg.period.mode !== 'calendar-year' || cfg.history !== 'all') return [main];
  const dates = [...events.commits.map((c) => c.date), ...events.pulls.map((p) => p.createdAt), ...events.pulls.flatMap((p) => (p.mergedAt ? [p.mergedAt] : [])), ...events.reviews.map((r) => r.date), ...events.issues.map((i) => i.createdAt)];
  const years = new Set(dates.filter((d) => !(Date.parse(d) > now.getTime())).map((d) => Number(localTime(d, cfg.timezone).date.slice(0, 4))));
  const others = [...years].sort().slice(-12).map((year) => resolvePeriod({ mode: 'calendar-year', year }, now, cfg.timezone));
  return [main, ...others.filter((p) => p.label !== main.label)];
}

/**
 * Ejecuta los proveedores de datos de los módulos una vez por periodo y guarda el resultado de cada persona en `ext`, por periodo:
 * los datos de un periodo nunca llegan al Wrapped de otro.
 */
export function attachModuleData(mods: CompiledModules | null, cfg: WrappedConfig, dirs: { cwd: string; baseDir: string }, assembled: Assembled[], now: Date, log: Log): ModuleDataByPeriod {
  const out: ModuleDataByPeriod = new Map();
  if (!mods) return out;
  // Los módulos reciben lo mismo que se puede publicar: nunca un correo ni el account_id de Bitbucket.
  const people = assembled.map((a) => ({ id: a.person.id, name: a.person.name, logins: a.person.accounts.filter((x) => x.platform !== 'bitbucket').map((x) => publicLogin(x.login)) }));
  const periods = new Map<string, ResolvedPeriod>();
  for (const a of assembled) for (const p of periodsFor(a.events, cfg, now)) periods.set(p.label, p);
  const list = [...periods.values()].sort((a, b) => a.end.localeCompare(b.end));
  const data = runProviders(mods, { ...dirs, people, periods: list.map((p) => ({ start: p.start, end: p.end, label: p.label })), log });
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

/** El usuario que se muestra de una persona. El account_id de Bitbucket identifica, pero no se muestra. */
const shownLogin = (p: Person): string | undefined => {
  const a = p.accounts[0];
  return a && a.platform !== 'bitbucket' ? publicLogin(a.login) : undefined;
};

/** Los administradores que se publican. Un correo suelto no es un usuario de GitHub: publicar su parte local nombraría a otra persona. */
const publicAdmins = (admins: string[]): string[] => admins.filter((a) => a.includes('/') || !a.includes('@')).map(publicLogin);

/** account_id de Bitbucket → nombre que se muestra. */
export function accountLabels(names: ReadonlyMap<string, string>): Map<string, string> {
  const labels = new Map<string, string>();
  for (const [k, n] of names) {
    const a = parseAccountKey(k);
    if (a.platform === 'bitbucket') labels.set(a.login, publicLogin(n));
  }
  return labels;
}

/** Resumen de una persona para la administración. Los días y los meses son los de la zona horaria; con `window`, solo lo que cae en él. */
export function summarize(a: Assembled, now: Date, tz = 'UTC', window?: { start: string; end: string }): SummaryRow {
  const within = (d: string) => !window || inPeriod(d, window.start, window.end, tz);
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
  /** Credenciales creadas durante la compilación, que no están en el entorno y tampoco pueden aparecer en el sitio. */
  secrets?: Iterable<string>;
  /** El acceso de la GitHub App de la compilación, para no pedir otro token al identificar las cuentas. */
  tokens?: AppTokens;
  /** El estado de las credenciales de cada fuente, que lee la administración. */
  statuses?: SourceStatus[];
  /** Identificadores que la recolección ya ha leído. */
  ids?: Map<string, string>;
  cfg: WrappedConfig; assembled: Assembled[]; out: string; webDir?: string; now: Date; env: Record<string, string | undefined>;
  keysOut?: string; demoId?: string; pack?: RulePack; log: Log;
  /** Módulos compilados: se escriben en el sitio y aportan sus pantallas. */
  modules?: CompiledModules | null;
  /** Datos de los módulos, por persona y periodo (véase `attachModuleData`). */
  moduleData?: ModuleDataByPeriod;
  /** Véase `accountLabels`. */
  labels?: ReadonlyMap<string, string>;
  /** Política de seguridad de contenido del sitio: orígenes extra y opciones. Los de `auth` en la configuración se añaden solos. */
  csp?: CspOptions;
  /** Idioma de los avisos de identidad; en español si no se dice. */
  lang?: MessageLang;
  /** Para preguntar a los proveedores el identificador de las cuentas. Las pruebas lo sustituyen. */
  fetch?: typeof fetch;
}

/** Secreto maestro: el de WRAPPED_MASTER_KEY (de al menos 256 bits) o uno nuevo aleatorio. */
function masterKey(v: string | undefined, log: Log): string {
  if (!v) {
    log('aviso: falta WRAPPED_MASTER_KEY: se usa una clave maestra aleatoria que no se guarda, así que las claves y los enlaces personales cambian en cada compilación. Crea la variable una vez con «node -p "require(\'crypto\').randomBytes(32).toString(\'base64url\')"» y guárdala como secreto.');
    return randomKey();
  }
  assertKey(v, 'WRAPPED_MASTER_KEY');
  return v;
}

/** Un archivo con claves: solo su propietario puede leerlo (también si ya existía). */
function writePrivate(path: string, value: unknown): void {
  writeFileSync(path, JSON.stringify(value, null, 2), { mode: 0o600 });
  chmodSync(path, 0o600);
}

function bundlesFor(a: Assembled, cfg: WrappedConfig, now: Date, demo: boolean, pack?: RulePack, mods?: CompiledModules | null, labels?: ReadonlyMap<string, string>, moduleData?: ModuleDataByPeriod): PersonFile | null {
  demo = demo || a.person.id === 'demo';
  if (!a.events.commits.length && !a.events.pulls.length && !a.events.reviews.length) return null;
  const login = shownLogin(a.person);
  const me = a.person.accounts.map((x) => x.login);
  const common = { person: { id: a.person.id, name: a.person.name, login }, tz: cfg.timezone, me, sources: a.sources, now, demo, pack, extraSlides: mods?.extraSlides, labels };
  const periods = periodsFor(a.events, cfg, now);
  const all = periods.map((period) => {
    // La persona de demostración trae sus datos sintéticos; los de las demás, los del periodo y ningún otro.
    const ext = a.person.id === 'demo' && mods ? demoData(mods, 'demo', Number(period.end.slice(0, 4))) : moduleData?.get(a.person.id)?.get(period.label);
    return buildBundle({ ...common, period, events: { ...a.events, ext: ext ?? a.events.ext } });
  });
  const offered = offeredBundles(all, periods[0]!);
  return offered ? { v: 1, id: a.person.id, name: a.person.name, login, ...offered } : null;
}

/** Whether everything the build reads is public. A repository read from a path or an address may be private whatever «visibility» says. */
const onlyPublic = (cfg: WrappedConfig): boolean => cfg.visibility === 'public' && !cfg.sources.some((s) => s.type === 'git' || s.type === 'git-remote');

export async function writeSite(o: WriteOptions): Promise<{ people: number; files: string[] }> {
  const { cfg, out, now, log } = o;
  // Lo fechado después de esta compilación no se cuenta.
  let future = 0;
  const assembled = o.assembled.map((a) => { const r = eventsUntil(a.events, now); future += r.ignored; return r.ignored ? { ...a, events: r.events } : a; });
  if (future) log(`aviso: ${future} registros con fecha posterior a esta compilación no se cuentan`);
  const files: string[] = [];
  const data = join(out, 'data');
  mkdirSync(join(data, 'people'), { recursive: true });
  const demoMode = cfg.demo;
  const master = cfg.encrypt ? masterKey(o.env.WRAPPED_MASTER_KEY, log) : '';
  if (o.keysOut && isInside(o.keysOut, out)) throw new Error(`El archivo de claves (${o.keysOut}) está dentro del sitio (${out}) y se publicaría. Escríbelo fuera de la carpeta de salida.`);
  const seenIds = new Set<string>();
  const keys: Record<string, { file: string; key: string; link: string }> = {};
  const index: { id: string; name: string; login?: string; accounts?: { platform: string; host?: string; login: string; uid?: string }[]; commits: number; years: number[]; demo?: boolean }[] = [];
  const workerPeople: { accounts: Person['accounts']; file: string; key: string }[] = [];
  const summary: SummaryRow[] = [];
  // Quién es cada cuenta hace falta donde alguien inicia sesión: en el archivo del servicio de claves o en los datos de un sitio abierto.
  const providers = publicAuth(cfg).providers ?? [];
  const known = cfg.people.flatMap((x) => x.accounts);
  const needsIdentity = cfg.encrypt ? !!o.keysOut : !demoMode && providers.length > 0;
  const tokens = o.tokens ?? appTokens(o.env, { fetch: o.fetch, log });
  // Sin servicio de claves nadie lee el archivo de cuentas: no merece esperar a un límite de uso, que puede tardar una hora.
  const unused = cfg.encrypt && !cfg.auth.key_proxy;
  const who = needsIdentity
    ? await identify(identifiable(o.assembled.filter((a) => a.person.id !== 'demo').flatMap((a) => a.person.accounts), cfg.admins, { known, providers }), cfg, {
      env: o.env, log, fetch: o.fetch, tokens, seen: o.ids, lang: o.lang,
      // Con servicio de claves, un archivo de cuentas al que le falta gente la dejaría sin acceso.
      strict: cfg.encrypt && !unused, unused,
      wait: (source) => (unused ? { maxWaitSeconds: 5 } : { maxWaitSeconds: MAX_LIMIT_WAIT_SECONDS, onWait: waitNotice(source, cfg.timezone, log) }),
    })
    : undefined;
  for (const a of assembled) {
    if (!isSafeId(a.person.id)) throw new Error(`Identificador de persona no válido: «${a.person.id}».`);
    if (seenIds.has(a.person.id.toLowerCase())) throw new Error(`Identificador de persona repetido: «${a.person.id}».`);
    seenIds.add(a.person.id.toLowerCase());
    const pf = bundlesFor(a, cfg, now, demoMode, o.pack, o.modules, o.labels, o.moduleData);
    if (!pf) continue;
    summary.push(summarize(a, now, cfg.timezone, cfg.history === 'period' ? resolvePeriod(cfg.period, now, cfg.timezone) : undefined));
    const cur = pf.bundles[pf.current] as WrappedBundle;
    const accounts = cfg.encrypt ? [] : await Promise.all(a.person.accounts.map(async (x) => {
      const uid = who && a.person.id !== 'demo' ? await publicIdentity(x, who) : undefined;
      return { platform: x.platform, ...(x.host ? { host: x.host } : {}), login: publicLogin(x.login), ...(uid ? { uid } : {}) };
    }));
    index.push({ id: a.person.id, name: a.person.name, login: pf.login, accounts, commits: cur.stats['volume.commits'], years: Object.values(pf.bundles).map((b) => Number(b.period.start.slice(0, 4))), demo: a.person.id === o.demoId || undefined });
    if (cfg.encrypt) {
      const key = await deriveKey(master, a.person.id);
      const file = slug(a.person.id + master);
      writeFileSync(join(data, 'people', `${file}.enc`), await encryptJSON(pf, key, file));
      files.push(`data/people/${file}.enc`);
      keys[a.person.id] = { file, key, link: `#u=${file}&k=${key}` };
      workerPeople.push({ accounts: a.person.accounts, file, key });
    } else {
      writeFileSync(join(data, 'people', `${a.person.id}.json`), JSON.stringify(pf));
      files.push(`data/people/${a.person.id}.json`);
    }
  }
  const period = resolvePeriod(cfg.period, now, cfg.timezone);
  const pub = {
    v: 1, title: cfg.title, languages: cfg.languages, timezone: cfg.timezone, period: period.label,
    publishOn: cfg.publish_on ?? null, encrypted: cfg.encrypt, demo: demoMode, generatedAt: now.toISOString(), people: index.length,
    demoId: o.demoId ?? null, ...repoInfo(o.env), deployment: deploymentOf(o.env),
    // Al lado de la persona de ejemplo hay actividad real: solo se puede llamar «pública» si nada privado se ha leído.
    ...(cfg.demo_user && !demoMode && onlyPublic(cfg) ? { publicData: true } : {}),
    ...(cfg.period.compare_previous ? {} : { comparePrevious: false }),
    // La web recalcula en el navegador con la misma regla; solo hace falta decirle el día cuando no es el de siempre.
    ...(cfg.period.rollover !== DEFAULT_ROLLOVER ? { rollover: cfg.period.rollover } : {}),
  };
  if (!publicAuth(cfg).providers?.length && !demoMode && !cfg.demo_user) {
    log(cfg.encrypt
      ? 'aviso: no hay proveedores de acceso en «auth.providers»: en el sitio solo se entra con el enlace personal'
      : 'aviso: no hay proveedores de acceso en «auth.providers»: nadie podrá entrar en el sitio');
  }
  // Un sitio cifrado no nombra a nadie: allí el rol de administración lo da solo el servicio de claves.
  Object.assign(pub, { auth: publicAuth(cfg), admins: cfg.encrypt ? [] : publicAdmins(cfg.admins) });
  if (!cfg.encrypt && who) {
    const adminIds = await adminIdentities(cfg.admins, who, { known, providers });
    if (Object.keys(adminIds).length) Object.assign(pub, { adminIds });
  }
  // Solo en el registro de la compilación: nada de esto se publica.
  const roleless = accountsWithoutRole(o.assembled.filter((a) => a.person.id !== 'demo').map((a) => a.person), cfg.admins);
  if (roleless.length) log(`aviso: el rol de administración es de cada cuenta escrita en «admins», no de la persona; no lo tienen otras cuentas de quien administra: ${roleless.map((x) => `«${maskEmails(x)}»`).join(', ')}. Añádelas a «admins» si también deben administrar`);
  if (cfg.encrypt && cfg.admins.length && !cfg.auth.key_proxy) log('aviso: hay «admins» en una instancia cifrada sin «auth.key_proxy»: nadie podrá entrar en la administración');
  writeFileSync(join(data, 'config.json'), JSON.stringify(pub));
  // Lo que el servicio de claves dará a cada cuenta: su archivo, su clave y si esa cuenta administra.
  const worker = cfg.encrypt ? workerAccounts(workerPeople, cfg.admins, { known, providers, identify: who }) : undefined;
  if (o.statuses?.length) {
    const report = credentialReport(o.statuses, now);
    // Qué credenciales hay y cuáles fallan solo lo leen quienes administran.
    if (worker) {
      // Una copia por cada Wrapped que abre una cuenta con el rol.
      const admins = Object.values(worker.accounts).flatMap((a) => (a.admin && a.file && a.key ? [[a.file, a.key] as const] : []));
      await writeAdminReports(data, [...new Map(admins)].map(([file, key]) => ({ file, key })), report);
    }
    else writeFileSync(join(data, 'credentials.json'), JSON.stringify(report));
  }
  if (!cfg.encrypt) {
    writeFileSync(join(data, 'index.json'), JSON.stringify(index));
    writeFileSync(join(data, 'summary.json'), JSON.stringify(summary));
  }
  const web = o.webDir ?? resolve(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'web');
  if (existsSync(web)) cpSync(web, out, { recursive: true });
  else log(`aviso: no encuentro la web en ${web}; solo se han escrito los datos`);
  if (o.modules) writeModuleAssets(out, o.modules);
  if (cfg.domain) writeFileSync(join(out, 'CNAME'), cfg.domain + '\n');
  writeFileSync(join(out, '.nojekyll'), '');
  // The site as an app: manifest and links first, then the security policy over the final pages, then the worker with the content of the shell.
  const csp: CspOptions = { ...o.csp, connect: [...(o.csp?.connect ?? []), ...connectOrigins(cfg)] };
  const app = preparePwa(out, { title: cfg.title, languages: cfg.languages });
  app.warnings.forEach((w) => log(`aviso: ${w}`));
  const sec = hardenSite(out, csp);
  hardenOffline(out, csp);
  const shell = finishPwa(out);
  if (shell) log(`app instalable: ${shell.files.length} archivos del esqueleto en la caché sin conexión (versión ${shell.version})`);
  sec.warnings.forEach((w) => log(`aviso: ${w}`));
  if (worker && o.keysOut) {
    mkdirSync(dirname(o.keysOut), { recursive: true });
    writePrivate(o.keysOut, { people: keys });
    log(`claves personales escritas en ${o.keysOut} (no se publican)`);
    const accountsFile = join(dirname(o.keysOut), 'worker-accounts.json');
    const { accounts, unresolved } = worker;
    writePrivate(accountsFile, accounts);
    for (const a of unresolved) log(`aviso: el servicio de claves no puede reconocer al administrador «${maskEmails(a)}»: añade en «people» su cuenta (en Azure DevOps, con «tenant» y «subject»)`);
    log(`cuentas para el Worker de claves escritas en ${accountsFile} (no se publican)`);
    for (const p of workerPeople) {
      for (const a of p.accounts) {
        if (a.platform === 'azure-devops' && !(a.tenant && a.subject)) log(`aviso: la cuenta de Azure DevOps «${maskEmails(a.login)}» no tiene «tenant» y «subject»: no podrá obtener su clave al iniciar sesión`);
      }
    }
  }
  assertNoSecrets(out, [...secretsFromEnv(o.env, credentialEnvNames(cfg.sources)), master, ...Object.values(keys).map((k) => k.key), ...(o.secrets ?? []), ...tokens.minted]);
  log(`sitio escrito en ${out}: ${index.length} personas`);
  return { people: index.length, files };
}

export interface BuildOptions {
  out: string; webDir?: string; cache?: string; fromCache?: boolean; keysOut?: string; env?: Record<string, string | undefined>; now?: Date; log?: Log; csp?: CspOptions;
  /** Dónde dejar el estado de las credenciales si la compilación falla por una de ellas (el sitio que sigue publicado). */
  statusFile?: string;
  /** Rechaza una instancia cifrada sin WRAPPED_MASTER_KEY, en vez de usar una clave que no se guarda. */
  requireMasterKey?: boolean;
  /** Idioma de los avisos sobre la configuración. */
  lang?: MessageLang;
  /** Módulos adicionales a los de la configuración (rutas o paquetes), por ejemplo los de la entrada `modules` de la Action. */
  modules?: string[];
  /** Directorio de trabajo: las rutas de módulos y de sus archivos son relativas a él. Por defecto, el actual. */
  cwd?: string;
  /** Sustituye a `fetch` en las consultas a los proveedores. */
  fetch?: typeof fetch;
}

/** Une los módulos de la configuración con los de la línea de órdenes, sin repetir rutas. */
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
  const parsed = parseConfigDetailed(readLimited(cfgPath, 1024 * 1024, 'El archivo de configuración'));
  const cfg = parsed.config;
  const lang = o.lang ?? 'es';
  parsed.notes.forEach((n) => log(`${lang === 'es' ? 'aviso' : 'warning'}: ${renderMessage(n.code, n.params, lang)}`));
  const { env, failed } = readCredentials(cfg, given);
  const statuses = sourceStatuses(cfg, env);
  const reportFailure = async () => {
    if (!o.statusFile || !statuses.some((s) => s.credentials.some((c) => c.state === 'missing' || c.state === 'rejected'))) return;
    const report = credentialReport(statuses, now);
    try {
      if (!cfg.encrypt) writeStatusFile(o.statusFile, report);
      // Sin la clave maestra no se deja nada en un sitio cifrado.
      else if (env.WRAPPED_MASTER_KEY && o.keysOut) await rewriteAdminReports(dirname(o.statusFile), o.keysOut, report);
    } catch {
      // El error que importa es el de la compilación.
      log('aviso: no se ha podido dejar el estado de las credenciales en el sitio publicado');
    }
  };
  if (failed[0]) { await reportFailure(); throw failed[0]; }
  // Antes de recoger nada: una publicación automática con una clave aleatoria cambiaría todos los enlaces en cada compilación.
  if (o.requireMasterKey && cfg.encrypt && !env.WRAPPED_MASTER_KEY) throw new Error('La instancia está cifrada («encrypt: true») y falta WRAPPED_MASTER_KEY (o el archivo de WRAPPED_MASTER_KEY_FILE está vacío): no se compila ni se publica. Crea la clave una sola vez con «node -p "require(\'crypto\').randomBytes(32).toString(\'base64url\')"» y guárdala como secreto.');
  if (o.cache && isInside(o.cache, o.out)) throw new Error(`La caché (${o.cache}) está dentro del sitio (${o.out}) y se publicaría. Usa otra ruta con --cache.`);
  const baseDir = dirname(resolve(cfgPath));
  const mods = await loadModules(allModuleRefs(cfg, o.modules), { cwd, baseDir, log });
  const pack = loadPack(cfg, baseDir, modulePack(mods));
  const unknown = unknownMetrics(pack ?? DEFAULT_PACK);
  if (unknown.length) log(`aviso: las reglas usan ${unknown.map((m) => `la métrica «${m}»`).join(', ')}, que no existe: esas condiciones no se evalúan. Si la aporta un módulo, actívalo en «modules».`);
  // Un solo acceso de la GitHub App para recolectar y para identificar cuentas. Sus tokens quedan en «minted», que no puede salir en el sitio.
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
  // Para que quien administra sepa qué account_id poner en «login»: las cuentas de Bitbucket que ninguna persona configurada tiene.
  const listed = new Set(people.flatMap((p) => p.accounts.map((a) => accountKey(a.platform, a.login, a.host))));
  for (const [k, n] of dataset.names) {
    if (parseAccountKey(k).platform === 'bitbucket' && !listed.has(k)) log(`cuenta de Bitbucket sin persona configurada: «${maskEmails(n)}», login: ${parseAccountKey(k).login}`);
  }
  if (cfg.demo_user) assembled.unshift(demoAssembled(now));
  await writeSite({ cfg, assembled, out: o.out, webDir: o.webDir, now, env, keysOut: o.keysOut, demoId: cfg.demo_user ? 'demo' : undefined, pack, log, csp: o.csp, modules: mods, moduleData, labels: accountLabels(dataset.names), fetch: o.fetch, tokens, secrets: minted, ids: dataset.ids, lang, statuses });
}

/** La persona de demostración. Se inventa hasta el 31 de diciembre y se corta en el momento de compilar: nada ocurre después de "ahora". */
export function demoAssembled(now: Date): Assembled {
  const year = now.getUTCFullYear();
  const { events } = eventsUntil(syntheticEvents(7, DEMO_PERSONA, `${year - 3}-01-01`, `${year}-12-31`), now);
  return { person: { id: 'demo', name: 'Demo Persona', accounts: [{ platform: 'github', login: 'demo-user' }] }, events, sources: ['demo'] };
}

/** Sitio de demostración con datos sintéticos: una persona ficticia y una organización de ejemplo. Con módulos, también sus datos de demostración. */
export async function buildDemo(o: { out: string; webDir?: string; now?: Date; title?: string; log?: Log; domain?: string; modules?: string[]; cwd?: string }): Promise<void> {
  const now = o.now ?? new Date();
  // El año actual según la regla de cambio de año: en enero todavía es el que acaba de terminar, que es el que tiene datos.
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
