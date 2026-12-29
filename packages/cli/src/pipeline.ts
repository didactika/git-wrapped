import { repoInfo } from './repoinfo';
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { assertNoSecrets, connectOrigins, hardenSite, isInside, readLimited, resolveInside, type CspOptions } from './harden';
import { finishPwa, hardenOffline, preparePwa } from './pwa';
import { createHash } from 'node:crypto';
import { parse as parseYaml } from 'yaml';
import { dirname, join, resolve } from 'node:path';
import {
  buildBundle, parseAccountKey, deriveKey, encryptJSON, mergeRulePack, parseConfig, parseImpact, DEFAULT_PACK, type RulePack, randomKey, assertKey, isSafeId, maskEmails, publicLogin, secretsFromEnv, resolvePeriod, DEMO_PERSONA, syntheticEvents, syntheticOrg, credentialEnvNames,
  type Person, type PersonEvents, type WrappedBundle, type WrappedConfig,
} from '@git-wrapped/core';
import { publicAuth, workerAccounts } from './auth';
import { appCredentials, installationToken } from './apptoken';
import {
  GitHub, GitLab, accountKey, assemblePeople, collectApiSource, collectGitHubOrg, collectGitLabGroups, mergeEvents, type Assembled,
} from '@git-wrapped/collect/node';

type Log = (m: string) => void;
export interface Dataset { events: Map<string, PersonEvents>; names: Map<string, string>; unmatched: string[] }

export interface PersonFile { v: 1; id: string; name: string; login?: string; current: string; bundles: Record<string, WrappedBundle> }

/** Usuario de cada nombre, alias y correo de `people` para una plataforma y servidor: los commits de algunas plataformas no llevan usuario. */
export function aliasesFor(cfg: WrappedConfig, platform: string, host?: string): Map<string, string> {
  const aliases = new Map<string, string>();
  const want = accountKey(platform, '', host);
  for (const p of cfg.people) {
    const acc = p.accounts.find((a) => accountKey(a.platform, '', a.host) === want);
    if (!acc) continue;
    aliases.set(p.name.toLowerCase(), acc.login);
    for (const al of p.aliases ?? []) aliases.set(al.toLowerCase().replace(/^email:/, ''), acc.login);
  }
  return aliases;
}

export async function collectDataset(cfg: WrappedConfig, env: Record<string, string | undefined>, log: Log, now = new Date(), opts: { fetch?: typeof fetch; sleep?: (ms: number) => Promise<void> } = {}): Promise<Dataset> {
  const period = resolvePeriod(cfg.period, now);
  const since = cfg.history === 'period' ? `${period.start}T00:00:00Z` : undefined;
  const events = new Map<string, PersonEvents>();
  const names = new Map<string, string>();
  const unmatched: string[] = [];
  const add = (k: string, v: PersonEvents) => { const prev = events.get(k); events.set(k, prev ? mergeEvents(prev, v) : v); };
  for (const src of cfg.sources) {
    if (src.type === 'github') {
      let token = env[src.token_env];
      // La GitHub App es de github.com: nunca se usa con un GitHub Enterprise Server.
      const app = token || src.host ? null : appCredentials(env);
      if (app) { token = await installationToken(app, src.org); log('token de instalación de la GitHub App obtenido'); }
      if (!token) throw new Error(`Falta la variable ${src.token_env} con un token de solo lectura de GitHub (o GITHUB_APP_ID y la clave privada de una GitHub App).`);
      const gh = new GitHub({ token, fetch: opts.fetch, ...(src.host ? { apiUrl: `https://${src.host}/api/v3`, graphqlUrl: `https://${src.host}/api/graphql` } : {}) });
      const got = await collectGitHubOrg(gh, src, { visibility: cfg.visibility, since, onProgress: log });
      for (const [login, ev] of got) add(accountKey('github', login, src.host), ev);
      for (const login of [...got.keys()].slice(0, 400)) {
        try { const u = await gh.rest<{ name: string | null }>(`/users/${login}`); if (u.name) names.set(accountKey('github', login, src.host), u.name); } catch { /* sin nombre público */ }
      }
    } else if (src.type === 'gitlab') {
      const token = env[src.token_env];
      if (!token) throw new Error(`Falta la variable ${src.token_env} con un token de solo lectura de GitLab.`);
      const aliases = aliasesFor(cfg, 'gitlab', src.host);
      const { people, unmatched: um } = await collectGitLabGroups(new GitLab({ host: src.host, token, fetch: opts.fetch }), src, { visibility: cfg.visibility, since, aliases, onProgress: log });
      for (const [login, ev] of people) add(accountKey('gitlab', login, src.host), ev);
      for (const [k, n] of um) unmatched.push(`${k} (${n})`);
    } else {
      const got = await collectApiSource(src, { visibility: cfg.visibility, since, env, onProgress: log, aliases: aliasesFor(cfg, src.type, 'host' in src ? src.host : undefined), fetch: opts.fetch, sleep: opts.sleep });
      for (const [k, v] of got.events) add(k, v);
      for (const [k, v] of got.names) names.set(k, v);
      for (const [k, n] of got.unmatched) unmatched.push(`${k} (${n})`);
    }
  }
  return { events, names, unmatched };
}

/** Lee las reglas propias (YAML) y las une con las de serie. */
export function loadPack(cfg: WrappedConfig, baseDir: string): RulePack | undefined {
  if (!cfg.rules) return undefined;
  const raw = parseYaml(readLimited(resolveInside(baseDir, cfg.rules, undefined, 'El archivo de reglas'), 1024 * 1024, 'El archivo de reglas')) as Partial<RulePack> & { replace_defaults?: boolean };
  return mergeRulePack(DEFAULT_PACK, raw ?? {});
}

/** Lee el archivo de impacto y lo asocia a cada persona. Si el archivo no existe, no hace nada. */
export function attachImpact(cfg: WrappedConfig, baseDir: string, assembled: Assembled[], log: Log): number {
  if (!cfg.impact) return 0;
  const path = resolve(baseDir, cfg.impact);
  if (!existsSync(path)) { log(`aviso: no existe el archivo de impacto ${path}; se omiten las pantallas de impacto`); return 0; }
  resolveInside(baseDir, cfg.impact, undefined, 'El archivo de impacto');
  const impact = parseImpact(readLimited(path, 8 * 1024 * 1024, 'El archivo de impacto'));
  const ids = new Set(assembled.map((a) => a.person.id));
  const unknown = Object.keys(impact).filter((k) => !ids.has(k));
  if (unknown.length) log(`aviso: el archivo de impacto incluye ${unknown.length} identificadores que no son personas de esta instancia`);
  let n = 0;
  for (const a of assembled) {
    const d = impact[a.person.id];
    if (d) { a.events.impact = d; n++; }
  }
  log(`impacto asociado a ${n} personas`);
  return n;
}

export function saveDataset(path: string, d: Dataset): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify({ events: [...d.events], names: [...d.names], unmatched: d.unmatched }));
}
export function loadDataset(path: string): Dataset {
  const j = JSON.parse(readFileSync(path, 'utf8')) as { events: [string, PersonEvents][]; names: [string, string][]; unmatched: string[] };
  return { events: new Map(j.events), names: new Map(j.names), unmatched: j.unmatched ?? [] };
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

export function summarize(a: Assembled, now: Date): SummaryRow {
  const repos: SummaryRow['repos'] = {};
  let first: string | null = null; let last: string | null = null;
  for (const c of a.events.commits) {
    if (c.merge) continue;
    const r = (repos[c.repo] ??= { commits: 0, additions: 0, deletions: 0, months: {} });
    r.commits++; r.additions += c.additions; r.deletions += c.deletions;
    const m = c.date.slice(0, 7); r.months[m] = (r.months[m] ?? 0) + 1;
    const d = c.date.slice(0, 10);
    if (!first || d < first) first = d;
    if (!last || d > last) last = d;
  }
  const total = a.events.commits.length;
  const idleDays = last ? (now.getTime() - Date.parse(last)) / 86400000 : 9999;
  const status = total <= 30 ? 'puntual' : idleDays > 120 ? 'pasada' : 'activa';
  return { id: a.person.id, name: a.person.name, login: shownLogin(a.person), status, first, last, prs: a.events.pulls.length, reviews: a.events.reviews.length, repos };
}

const slug = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16);

export interface WriteOptions {
  cfg: WrappedConfig; assembled: Assembled[]; out: string; webDir?: string; now: Date; env: Record<string, string | undefined>;
  keysOut?: string; team?: boolean; demoId?: string; pack?: RulePack; log: Log;
  /** Véase `accountLabels`. */
  labels?: ReadonlyMap<string, string>;
  /** Política de seguridad de contenido del sitio: orígenes extra y opciones. Los de `auth` en la configuración se añaden solos. */
  csp?: CspOptions;
}

/** Secreto maestro: el de WRAPPED_MASTER_KEY (de al menos 256 bits) o uno nuevo aleatorio. */
function masterKey(v: string | undefined, log: Log): string {
  if (!v) {
    log('aviso: falta WRAPPED_MASTER_KEY: se usa una clave maestra aleatoria que no se guarda, así que las claves y los enlaces personales cambian en cada compilación. Cree la variable una vez con «node -p "require(\'crypto\').randomBytes(32).toString(\'base64url\')"» y guárdela como secreto.');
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

function bundlesFor(a: Assembled, cfg: WrappedConfig, now: Date, team: boolean, demo: boolean, pack?: RulePack, labels?: ReadonlyMap<string, string>): PersonFile | null {
  demo = demo || a.person.id === 'demo';
  const login = shownLogin(a.person);
  const me = a.person.accounts.map((x) => x.login);
  const common = { person: { id: a.person.id, name: a.person.name, login }, events: a.events, tz: cfg.timezone, me, team, sources: a.sources, now, demo, pack, labels };
  const bundles: Record<string, WrappedBundle> = {};
  const main = resolvePeriod(cfg.period, now);
  bundles[main.label] = buildBundle({ ...common, period: main });
  if (cfg.period.mode === 'calendar-year' && cfg.history === 'all') {
    const years = new Set(a.events.commits.map((c) => Number(c.date.slice(0, 4))));
    for (const y of [...years].sort().slice(-12)) {
      const p = resolvePeriod({ mode: 'calendar-year', year: y }, now);
      if (!bundles[p.label]) bundles[p.label] = buildBundle({ ...common, period: p });
    }
  }
  if (!a.events.commits.length && !a.events.pulls.length && !a.events.reviews.length) return null;
  return { v: 1, id: a.person.id, name: a.person.name, login, current: main.label, bundles };
}

export async function writeSite(o: WriteOptions): Promise<{ people: number; files: string[] }> {
  const { cfg, out, now, log } = o;
  const files: string[] = [];
  const data = join(out, 'data');
  mkdirSync(join(data, 'people'), { recursive: true });
  const demoMode = cfg.demo;
  const master = cfg.encrypt ? masterKey(o.env.WRAPPED_MASTER_KEY, log) : '';
  if (o.keysOut && isInside(o.keysOut, out)) throw new Error(`El archivo de claves (${o.keysOut}) está dentro del sitio (${out}) y se publicaría. Escríbalo fuera de la carpeta de salida.`);
  const seenIds = new Set<string>();
  const keys: Record<string, { file: string; key: string; link: string }> = {};
  const index: { id: string; name: string; login?: string; accounts?: { platform: string; host?: string; login: string }[]; commits: number; years: number[]; demo?: boolean }[] = [];
  const workerPeople: { accounts: Person['accounts']; file: string; key: string }[] = [];
  const summary: SummaryRow[] = [];
  for (const a of o.assembled) {
    if (!isSafeId(a.person.id)) throw new Error(`Identificador de persona no válido: «${a.person.id}».`);
    if (seenIds.has(a.person.id.toLowerCase())) throw new Error(`Identificador de persona repetido: «${a.person.id}».`);
    seenIds.add(a.person.id.toLowerCase());
    const pf = bundlesFor(a, cfg, now, !!o.team, demoMode, o.pack, o.labels);
    if (!pf) continue;
    summary.push(summarize(a, now));
    const cur = pf.bundles[pf.current] as WrappedBundle;
    index.push({ id: a.person.id, name: a.person.name, login: pf.login, accounts: a.person.accounts.map((x) => ({ platform: x.platform, ...(x.host ? { host: x.host } : {}), login: publicLogin(x.login) })), commits: cur.stats['volume.commits'], years: Object.values(pf.bundles).map((b) => Number(b.period.start.slice(0, 4))), demo: a.person.id === o.demoId || undefined });
    if (cfg.encrypt) {
      const key = await deriveKey(master, a.person.id);
      const file = slug(a.person.id + master);
      writeFileSync(join(data, 'people', `${file}.enc`), await encryptJSON(pf, key));
      files.push(`data/people/${file}.enc`);
      keys[a.person.id] = { file, key, link: `#u=${file}&k=${key}` };
      workerPeople.push({ accounts: a.person.accounts, file, key });
    } else {
      writeFileSync(join(data, 'people', `${a.person.id}.json`), JSON.stringify(pf));
      files.push(`data/people/${a.person.id}.json`);
    }
  }
  const period = resolvePeriod(cfg.period, now);
  const pub = {
    v: 1, title: cfg.title, edition: cfg.edition, languages: cfg.languages, timezone: cfg.timezone, period: period.label,
    publishOn: cfg.publish_on ?? null, encrypted: cfg.encrypt, demo: demoMode, generatedAt: now.toISOString(), people: index.length,
    demoId: o.demoId ?? null, ...repoInfo(o.env),
  };
  // Un sitio cifrado no nombra a nadie: allí el rol de administración lo da solo el servicio de claves.
  Object.assign(pub, { auth: publicAuth(cfg), admins: cfg.encrypt ? [] : publicAdmins(cfg.admins) });
  if (cfg.encrypt && cfg.admins.length && !cfg.auth.key_proxy) log('aviso: hay «admins» en una instancia cifrada sin «auth.key_proxy»: nadie podrá entrar en la administración');
  writeFileSync(join(data, 'config.json'), JSON.stringify(pub));
  if (!cfg.encrypt) {
    writeFileSync(join(data, 'index.json'), JSON.stringify(index));
    writeFileSync(join(data, 'summary.json'), JSON.stringify(summary));
  }
  const web = o.webDir ?? resolve(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'web');
  if (existsSync(web)) cpSync(web, out, { recursive: true });
  else log(`aviso: no encuentro la web en ${web}; solo se han escrito los datos`);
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
  if (cfg.encrypt && o.keysOut) {
    mkdirSync(dirname(o.keysOut), { recursive: true });
    writePrivate(o.keysOut, { people: keys });
    log(`claves personales escritas en ${o.keysOut} (no se publican)`);
    const accountsFile = join(dirname(o.keysOut), 'worker-accounts.json');
    const { accounts, unresolved } = workerAccounts(workerPeople, cfg.admins, { known: cfg.people.flatMap((x) => x.accounts), providers: publicAuth(cfg).providers });
    writePrivate(accountsFile, accounts);
    for (const a of unresolved) log(`aviso: el servicio de claves no puede reconocer al administrador «${maskEmails(a)}»: añada en «people» su cuenta (en Azure DevOps, con «tenant» y «subject»)`);
    log(`cuentas para el Worker de claves escritas en ${accountsFile} (no se publican)`);
    for (const p of workerPeople) {
      for (const a of p.accounts) {
        if (a.platform === 'azure-devops' && !(a.tenant && a.subject)) log(`aviso: la cuenta de Azure DevOps «${maskEmails(a.login)}» no tiene «tenant» y «subject»: no podrá obtener su clave al iniciar sesión`);
      }
    }
  }
  assertNoSecrets(out, [...secretsFromEnv(o.env, credentialEnvNames(cfg.sources)), master, ...Object.values(keys).map((k) => k.key)]);
  log(`sitio escrito en ${out}: ${index.length} personas`);
  return { people: index.length, files };
}

export async function buildFromConfig(cfgPath: string, o: { out: string; webDir?: string; cache?: string; fromCache?: boolean; keysOut?: string; env?: Record<string, string | undefined>; now?: Date; log?: Log; csp?: CspOptions }): Promise<void> {
  const log = o.log ?? console.log;
  const env = o.env ?? process.env;
  const now = o.now ?? new Date();
  const cfg = parseConfig(readLimited(cfgPath, 1024 * 1024, 'El archivo de configuración'));
  if (o.cache && isInside(o.cache, o.out)) throw new Error(`La caché (${o.cache}) está dentro del sitio (${o.out}) y se publicaría. Use otra ruta con --cache.`);
  const pack = loadPack(cfg, dirname(resolve(cfgPath)));
  const dataset = o.fromCache && o.cache && existsSync(o.cache) ? loadDataset(o.cache) : await collectDataset(cfg, env, log, now);
  if (o.cache && !o.fromCache) saveDataset(o.cache, dataset);
  if (dataset.unmatched.length) log(`aviso: ${dataset.unmatched.length} autores sin cuenta asociada, por ejemplo ${maskEmails(dataset.unmatched.slice(0, 3).join(', '))}`);
  const people: Person[] = cfg.people;
  const assembled = assemblePeople(dataset.events, people, { mode: cfg.people_mode, exclude: cfg.exclude, names: dataset.names });
  attachImpact(cfg, dirname(resolve(cfgPath)), assembled, log);
  // Para que quien administra sepa qué account_id poner en «login»: las cuentas de Bitbucket que ninguna persona configurada tiene.
  const listed = new Set(people.flatMap((p) => p.accounts.map((a) => accountKey(a.platform, a.login, a.host))));
  for (const [k, n] of dataset.names) {
    if (parseAccountKey(k).platform === 'bitbucket' && !listed.has(k)) log(`cuenta de Bitbucket sin persona configurada: «${maskEmails(n)}», login: ${parseAccountKey(k).login}`);
  }
  if (cfg.demo_user) assembled.unshift(demoAssembled(now, cfg.edition === 'team'));
  await writeSite({ cfg, assembled, out: o.out, webDir: o.webDir, now, env, keysOut: o.keysOut, team: cfg.edition === 'team', demoId: cfg.demo_user ? 'demo' : undefined, pack, log, csp: o.csp, labels: accountLabels(dataset.names) });
}

export function demoAssembled(now: Date, team: boolean): Assembled {
  const year = now.getUTCFullYear();
  return { person: { id: 'demo', name: 'Demo Persona', accounts: [{ platform: 'github', login: 'demo-user' }] }, events: syntheticEvents(7, DEMO_PERSONA, `${year - 3}-01-01`, `${year}-12-31`, team), sources: ['demo'] };
}

/** Sitio de demostración con datos sintéticos: una persona ficticia y una organización de ejemplo. */
export async function buildDemo(o: { out: string; webDir?: string; now?: Date; title?: string; team?: boolean; log?: Log; domain?: string }): Promise<void> {
  const now = o.now ?? new Date();
  const year = now.getUTCFullYear();
  const from = `${year - 3}-01-01`; const to = `${year}-12-31`;
  const cfg = parseConfig(`title: ${JSON.stringify(o.title ?? 'git-wrapped demo')}\nedition: ${o.team ? 'team' : 'community'}\ndemo: true\n${o.domain ? `domain: ${o.domain}\n` : ''}period:\n  mode: calendar-year\n  year: ${year}\n`);
  const demoEvents = syntheticEvents(7, DEMO_PERSONA, from, to, !!o.team);
  const assembled: Assembled[] = [{ person: { id: 'demo', name: 'Demo Persona', accounts: [{ platform: 'github', login: 'demo-user' }] }, events: demoEvents, sources: ['demo'] }];
  for (const p of syntheticOrg(21, from, to)) assembled.push({ person: { id: p.id, name: p.name, accounts: [{ platform: 'github', login: p.name.split(' ')[0]!.toLowerCase() }] }, events: p.events, sources: ['demo'] });
  await writeSite({ cfg, assembled, out: o.out, webDir: o.webDir, now, env: {}, team: !!o.team, demoId: 'demo', log: o.log ?? console.log });
}
