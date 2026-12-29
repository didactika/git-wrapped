/**
 * The archive of closed years: what was computed about each person and year, kept so that a Wrapped survives a repository that is
 * deleted, a lost credential or a changed account. Once a year is archived the archive wins over the sources, until it is rebuilt
 * on request. On an encrypted instance every entry is encrypted with a key of its own and the files have opaque names.
 *
 * What is read back is untrusted input: it is authenticated, size-limited and validated, and a broken file stops the build.
 * It is never taken for “there is no archive”.
 */
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import {
  DEFAULT_ROLLOVER, STATS_VERSION, assertKey, dayOf, decryptJSON, deriveKey, emptyEvents, encryptJSON, hasActivity, isSafeId, publicLogin, resolvePeriod,
  type ArchivedYear, type Person, type ResolvedPeriod, type RulePack, type WrappedBundle, type WrappedConfig,
} from '@git-wrapped/core';
import { accountKey, type Assembled } from '@git-wrapped/collect/node';
import type { SummaryRow } from './pipeline';

export const ARCHIVE_SCHEMA = 1;
const MAX_ENTRY_BYTES = 4 * 1024 * 1024;
const MAX_INDEX_BYTES = 8 * 1024 * 1024;
const INDEX_NAME = 'archive-index';

export interface Kept { bundle: WrappedBundle; row: SummaryRow }
export type Rebuild = 'all' | number[];

/** `all` or years separated by commas, as `--rebuild-years` takes them. */
export function parseRebuild(value: string): Rebuild {
  if (value === 'all') return 'all';
  const years = value.split(',').map((x) => x.trim()).filter(Boolean);
  if (!years.length || years.some((y) => !/^(19|20)\d\d$/.test(y))) throw new Error('“--rebuild-years” takes “all” or years separated by commas, for example 2024,2025.');
  return years.map(Number);
}

const account = z.object({ platform: z.string(), login: z.string(), host: z.string().optional() });
const count = z.number().int().min(0);
const EntrySchema = z.object({
  schema: z.literal(ARCHIVE_SCHEMA),
  stats: count,
  digest: z.string().regex(/^[0-9a-f]{16}$/),
  archivedAt: z.string(),
  id: z.string().refine(isSafeId),
  /** A person found in the sources, not one written in `people`. */
  auto: z.boolean(),
  year: z.number().int(),
  accounts: z.array(account),
  bundle: z.looseObject({
    v: z.literal(1),
    person: z.object({ id: z.string(), name: z.string(), login: z.string().optional() }),
    generatedAt: z.string(),
    period: z.looseObject({ start: z.string(), end: z.string(), label: z.string() }),
    tz: z.string(),
    stats: z.looseObject({ 'volume.commits': count }),
    profile: z.looseObject({ badges: z.array(z.unknown()) }),
    slides: z.array(z.string()),
    years: z.array(z.object({ year: z.number(), commits: count, additions: z.number(), deletions: z.number() })),
    sources: z.array(z.string()),
  }),
  row: z.looseObject({
    id: z.string(), name: z.string(), first: z.string().nullable(), last: z.string().nullable(), prs: count, reviews: count,
    repos: z.record(z.string(), z.object({ commits: count, additions: z.number(), deletions: z.number(), months: z.record(z.string(), count) })),
  }),
});
type Entry = Omit<z.infer<typeof EntrySchema>, 'bundle' | 'row'> & Kept;

const IndexSchema = z.object({
  schema: z.literal(ARCHIVE_SCHEMA),
  /** Written where everyone can read it, so it holds only what was published. */
  public: z.boolean().optional(),
  /** Every closed year up to this one was collected in full for the people of `covered`: a build may collect from here on. */
  through: z.number().int().optional(),
  covered: z.array(z.string()).optional(),
  entries: z.array(z.object({ id: z.string().refine(isSafeId), year: z.number().int(), file: z.string().regex(/^entries\/(?:[0-9a-f]{16}\.enc|[A-Za-z0-9][A-Za-z0-9._-]*\/\d{4}\.json)$/) })),
});

export interface Archive {
  dir: string;
  entries: Map<string, Entry>;
  through?: number;
  covered: string[];
  /** It was written where everyone can read it, or there was nothing yet. */
  public: boolean;
  master: string;
  /** Files of the folder as they were read, by entry. */
  files: Map<string, string>;
  /** Entries to write again: all of them after a change of key or when encryption is turned on. */
  dirty: Set<string>;
  rewrite: boolean;
}

const keyOf = (id: string, year: number): string => `${id}/${year}`;
const hash = (s: string): string => createHash('sha256').update(s).digest('hex').slice(0, 16);

function readFile(path: string, max: number, name: string): string {
  if (!existsSync(path)) throw new Error(`The archive is broken: ${name} is missing. Restore it from a copy; nothing is overwritten.`);
  const st = lstatSync(path);
  if (!st.isFile()) throw new Error(`The archive is broken: ${name} is not a file.`);
  if (st.size > max) throw new Error(`The archive is broken: ${name} takes ${st.size} bytes; the maximum is ${max}.`);
  return readFileSync(path, 'utf8');
}

function validate<T>(schema: z.ZodType<T>, text: () => unknown, name: string): T {
  let value: unknown;
  try { value = text(); } catch { throw new Error(`The archive is broken: ${name} cannot be read.`); }
  const got = schema.safeParse(value);
  if (!got.success) throw new Error(`The archive is broken: ${name} does not have the expected content.`);
  return got.data;
}

/** Reads the whole archive. A folder that is missing or empty is an archive that has not been written yet. */
export async function openArchive(dir: string, o: { encrypt: boolean; master: string; previous?: string; log: (m: string) => void }): Promise<Archive> {
  const { log } = o;
  const archive: Archive = { dir, entries: new Map(), covered: [], public: true, master: o.master, files: new Map(), dirty: new Set(), rewrite: false };
  if (o.previous) assertKey(o.previous, 'WRAPPED_MASTER_KEY_PREVIOUS');
  const sealed = join(dir, 'index.enc');
  const plain = join(dir, 'index.json');
  if (!existsSync(sealed) && !existsSync(plain)) {
    if (existsSync(join(dir, 'entries'))) throw new Error('The archive is broken: it has entries and no index. Restore it from a copy; nothing is overwritten.');
    return archive;
  }
  const encrypted = existsSync(sealed);
  if (encrypted && !o.encrypt) throw new Error('The archive is encrypted and “encrypt” is off: nothing is written in plain text. Turn “encrypt: true” on again, or remove the archive (the archived years are lost).');
  let key = o.master;
  let index: z.infer<typeof IndexSchema>;
  if (encrypted) {
    const blob = readFile(sealed, MAX_INDEX_BYTES, 'index.enc');
    const open = async (master: string) => decryptJSON<unknown>(blob, await deriveKey(master, 'archive:index'), INDEX_NAME);
    let raw: unknown;
    try {
      raw = await open(o.master);
      if (o.previous) log('WRAPPED_MASTER_KEY_PREVIOUS is not needed: the archive opens with WRAPPED_MASTER_KEY. You can remove it.');
    } catch {
      try {
        if (!o.previous) throw new Error('no previous key');
        raw = await open(o.previous);
      } catch {
        throw new Error('The archive was written with another master key, or index.enc has been altered: nothing is overwritten. To change the key, give the earlier one in WRAPPED_MASTER_KEY_PREVIOUS for one build.');
      }
      key = o.previous;
      archive.rewrite = true;
      log('the archive is encrypted again with the new master key');
    }
    index = validate(IndexSchema, () => raw, 'index.enc');
  } else {
    index = validate(IndexSchema, () => JSON.parse(readFile(plain, MAX_INDEX_BYTES, 'index.json')), 'index.json');
    if (o.encrypt) { archive.rewrite = true; log('the archive is encrypted from now on'); }
  }
  archive.through = index.through;
  archive.covered = index.covered ?? [];
  archive.public = !!index.public;
  for (const ref of index.entries) {
    const file = join(dir, ref.file);
    const text = readFile(file, MAX_ENTRY_BYTES, ref.file);
    if (encrypted !== ref.file.endsWith('.enc')) throw new Error(`The archive is broken: ${ref.file} does not have the expected content.`);
    let raw: unknown;
    if (encrypted) {
      const name = ref.file.slice('entries/'.length, -'.enc'.length);
      try { raw = await decryptJSON(text, await deriveKey(key, `archive:${ref.id}:${ref.year}`), name); }
      catch { throw new Error(`The archive is broken: ${ref.file} cannot be decrypted: it has been altered or is not the file it says.`); }
    }
    const entry = validate(EntrySchema, () => (encrypted ? raw : JSON.parse(text)), ref.file) as unknown as Entry;
    if (entry.id !== ref.id || entry.year !== ref.year) throw new Error(`The archive is broken: ${ref.file} is of another person or year.`);
    archive.entries.set(keyOf(ref.id, ref.year), entry);
    archive.files.set(keyOf(ref.id, ref.year), ref.file);
    if (archive.rewrite) archive.dirty.add(keyOf(ref.id, ref.year));
  }
  return archive;
}

/** The first year a build has to collect, or undefined to collect everything. */
export function collectFrom(archive: Archive, cfg: WrappedConfig, o: { rebuild?: Rebuild; forget?: string; publicOnly: boolean }): number | undefined {
  // Where only published years are kept, the hidden ones are still needed from the sources; a database export wants everything.
  if (o.rebuild || o.forget || o.publicOnly || cfg.analytics || archive.through === undefined) return undefined;
  return cfg.people.every((p) => archive.covered.includes(p.id)) ? archive.through : undefined;
}

/** The year of the current Wrapped. Every year before it that has ended is closed. */
function closedBefore(cfg: WrappedConfig, now: Date): number {
  const main = resolvePeriod({ mode: 'calendar-year', rollover: cfg.period.rollover ?? DEFAULT_ROLLOVER }, now, cfg.timezone);
  return Math.min(Number(main.start.slice(0, 4)), Number(dayOf(now.toISOString(), cfg.timezone).slice(0, 4)));
}

/** What changes the figures of a person besides the sources: their accounts and aliases, the exclusions, the rules and the zone. */
function digestOf(accounts: Person['accounts'], aliases: string[] | undefined, cfg: WrappedConfig, pack: RulePack): string {
  return hash(JSON.stringify({
    accounts: accounts.map((a) => accountKey(a.platform, publicLogin(a.login), a.host)).sort(),
    aliases: (aliases ?? []).map((x) => x.toLowerCase()).sort(),
    exclude: cfg.exclude.map((x) => x.toLowerCase()).sort(),
    rules: pack,
    timezone: cfg.timezone,
  }));
}

/** A rebuild that would leave less than the archive holds. */
const loses = (now: Kept, before: Kept): boolean => {
  const commits = (k: Kept) => Object.values(k.row.repos).reduce((n, r) => n + r.commits, 0);
  return commits(now) < commits(before) || now.row.prs < before.row.prs || now.row.reviews < before.row.reviews;
};

export interface SyncOptions {
  cfg: WrappedConfig; pack: RulePack; now: Date; log: (m: string) => void;
  assembled: Assembled[];
  rebuild?: Rebuild; force?: boolean; forget?: string;
  /** Keep only the years `shown` says: the archive can be read by anyone. */
  publicOnly: boolean;
  shown: (year: number) => boolean;
  /** The first year the sources were read from; undefined when everything was read. */
  from?: number;
  /** The years a person has something in, according to what was read. */
  periods: (a: Assembled) => ResolvedPeriod[];
  compute: (a: Assembled, period: ResolvedPeriod) => Kept;
}

export interface Synced {
  /** The people of the sources and, with them, those only the archive still knows. */
  people: Assembled[];
  /** Archived years of each person, which replace whatever the sources give. */
  kept: Map<string, Map<number, Kept>>;
  state: ArchivedYear[];
  save: () => Promise<void>;
}

export async function syncArchive(archive: Archive, o: SyncOptions): Promise<Synced> {
  const { cfg, log } = o;
  if (o.publicOnly && !archive.public && archive.entries.size) throw new Error('This repository can be read by others and the archive was written in plain text for a private one: it is not published. Turn on “encrypt: true”, make the repository private again, or remove the branch of the archive (the archived years are lost).');
  const last = closedBefore(cfg, o.now) - 1;
  const configured = new Map(cfg.people.map((p) => [p.id, p]));
  const excluded = new Set(cfg.exclude.map((x) => x.toLowerCase()));
  const keys = (accounts: Person['accounts']) => accounts.map((a) => accountKey(a.platform, publicLogin(a.login), a.host));
  const removed = new Set<string>();
  const drop = (k: string) => { archive.entries.delete(k); archive.dirty.delete(k); removed.add(k); };
  const real = o.assembled.filter((a) => a.person.id !== 'demo');

  let forgotten: Set<string> | undefined;
  if (o.forget) {
    forgotten = new Set(keys(configured.get(o.forget)?.accounts ?? real.find((a) => a.person.id === o.forget)?.person.accounts ?? []));
    let n = 0;
    for (const [k, e] of archive.entries) {
      if (e.id !== o.forget && !keys(e.accounts).some((x) => forgotten!.has(x))) continue;
      keys(e.accounts).forEach((x) => forgotten!.add(x));
      drop(k); n++;
    }
    log(`--forget: ${n} archived years deleted`);
  }
  const isForgotten = (a: Assembled) => !!o.forget && (a.person.id === o.forget || keys(a.person.accounts).some((x) => forgotten!.has(x)));
  if (real.some((a) => isForgotten(a) && (a.events.commits.length || a.events.pulls.length))) log('warning: the person of “--forget” is still read from the sources: add them to “exclude”, or a later build archives them again');

  // Who each entry is of: by the accounts, or by the identifier written in “people”.
  const owner = new Map<string, Assembled>();
  const byAccount = new Map<string, Assembled>();
  const byId = new Map(real.map((a) => [a.person.id, a]));
  for (const a of real) for (const x of keys(a.person.accounts)) byAccount.set(x, a);
  const people = [...o.assembled];
  const gone = new Set<string>();
  for (const [k, e] of archive.entries) {
    if (e.accounts.some((a) => excluded.has(a.login.toLowerCase()) || excluded.has(publicLogin(a.login).toLowerCase()))) continue;
    let who = (!e.auto && configured.has(e.id) ? byId.get(e.id) : undefined) ?? keys(e.accounts).map((x) => byAccount.get(x)).find(Boolean);
    if (!who) {
      // Somebody found in the sources who is no longer there is still published; somebody taken out of “people” is not.
      if (!e.auto || cfg.people_mode !== 'all-contributors' || byId.has(e.id)) { gone.add(e.id); continue; }
      who = { person: { id: e.id, name: e.bundle.person.name, accounts: e.accounts as Person['accounts'] }, events: emptyEvents(), sources: e.bundle.sources };
      people.push(who);
      byId.set(e.id, who);
      for (const x of keys(e.accounts)) byAccount.set(x, who);
    }
    owner.set(k, who);
  }
  if (gone.size) log(`warning: the archive holds years of ${gone.size} people who are no longer in the configuration: they are neither published nor counted. “--forget” deletes them`);

  const older = new Map<number, number>();
  const changed = new Map<number, number>();
  const bump = (m: Map<number, number>, y: number) => m.set(y, (m.get(y) ?? 0) + 1);
  const kept = new Map<string, Map<number, Kept>>();
  const published = new Map<number, number>();
  let differ = 0;
  let held = 0;
  let added = 0;
  const asked = (year: number) => o.rebuild === 'all' || (!!o.rebuild && o.rebuild.includes(year));
  for (const a of people) {
    if (a.person.id === 'demo' || isForgotten(a)) continue;
    const mine = new Map<number, [string, Entry]>();
    for (const [k, e] of archive.entries) if (owner.get(k) === a) mine.set(e.year, [k, e]);
    const periods = new Map(o.periods(a).map((p) => [Number(p.start.slice(0, 4)), p]));
    const digest = digestOf(a.person.accounts, configured.get(a.person.id)?.aliases, cfg, o.pack);
    for (const year of [...new Set([...periods.keys(), ...mine.keys()])].sort((x, y) => x - y)) {
      if (year > last) continue;
      const found = mine.get(year);
      const period = periods.get(year);
      // Before the first year that was read there is nothing to compare with.
      const read = o.from === undefined || year >= o.from;
      const computed = period && read ? o.compute(a, period) : undefined;
      const fresh = computed && hasActivity(computed.bundle) ? computed : undefined;
      let use: Kept | undefined = found?.[1];
      let entry = found?.[1];
      if (found && asked(year)) {
        if (!o.force && (!fresh || loses(fresh, found[1]))) held++;
        else { drop(found[0]); use = fresh; entry = undefined; }
      } else if (found && fresh && (loses(fresh, found[1]) || loses(found[1], fresh))) differ++;
      if (!entry && fresh && (!found || use === fresh)) {
        use = fresh;
        if (!o.publicOnly || o.shown(year)) {
          const k = keyOf(a.person.id, year);
          entry = {
            schema: ARCHIVE_SCHEMA, stats: STATS_VERSION, digest, archivedAt: o.now.toISOString(), id: a.person.id, auto: !configured.has(a.person.id), year,
            accounts: a.person.accounts.map((x) => ({ platform: x.platform, ...(x.host ? { host: x.host } : {}), login: publicLogin(x.login) })),
            ...fresh,
          };
          archive.entries.set(k, entry);
          archive.dirty.add(k);
          removed.delete(k);
          added++;
        }
      }
      if (!use) continue;
      if (entry) {
        if (entry.stats < STATS_VERSION) bump(older, year);
        if (entry.digest !== digest) bump(changed, year);
        bump(published, year);
      }
      kept.set(a.person.id, (kept.get(a.person.id) ?? new Map()).set(year, use));
    }
  }
  const list = (m: Map<number, number>) => [...m].sort((x, y) => x[0] - y[0]).map(([y, n]) => `${y} (${n})`).join(', ');
  if (added) log(`archived: ${added} years of people`);
  if (differ) log(`warning: ${differ} archived years differ from what the sources give now: the archive is published. “--rebuild-years” computes them again`);
  if (held) log(`warning: ${held} archived years were not rebuilt because the sources give less than the archive holds: the archive is kept. “--force” rebuilds them anyway`);
  if (older.size) log(`warning: years archived with an earlier version of the statistics: ${list(older)}. Rebuild them with “--rebuild-years” while the sources exist`);
  if (changed.size) log(`warning: years archived with other accounts, aliases, exclusions or rules: ${list(changed)}. They are not rebuilt by themselves: use “--rebuild-years”`);

  // Collected in full up to the last closed year: the next build may start there, unless something was left out.
  const through = o.publicOnly ? undefined : last;
  const covered = cfg.people.map((p) => p.id).filter((id) => id !== o.forget);
  if (through !== archive.through || covered.join() !== archive.covered.join() || removed.size) archive.rewrite = true;
  return {
    people,
    kept,
    state: [...published].map(([year, n]) => ({ year, people: n, older: older.get(year) ?? 0, changed: changed.get(year) ?? 0 })).sort((a, b) => b.year - a.year),
    save: () => saveArchive(archive, { through, covered, publicOnly: o.publicOnly, encrypt: cfg.encrypt }),
  };
}

/** Writes a file whole or not at all. */
function write(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(`${path}.tmp`, text, { mode: 0o600 });
  renameSync(`${path}.tmp`, path);
}

async function saveArchive(archive: Archive, o: { through?: number; covered: string[]; publicOnly: boolean; encrypt: boolean }): Promise<void> {
  if (!archive.dirty.size && !archive.rewrite) return;
  const { dir, master } = archive;
  const refs: { id: string; year: number; file: string }[] = [];
  for (const [k, entry] of [...archive.entries].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const name = o.encrypt ? hash(`archive:${entry.id}:${entry.year}${master}`) : '';
    const file = o.encrypt ? `entries/${name}.enc` : `entries/${entry.id}/${entry.year}.json`;
    refs.push({ id: entry.id, year: entry.year, file });
    if (!archive.dirty.has(k) && archive.files.get(k) === file) continue;
    write(join(dir, file), o.encrypt ? await encryptJSON(entry, await deriveKey(master, `archive:${entry.id}:${entry.year}`), name) : JSON.stringify(entry));
  }
  const index = { schema: ARCHIVE_SCHEMA, ...(o.publicOnly ? { public: true } : {}), ...(o.through === undefined ? {} : { through: o.through, covered: o.covered }), entries: refs };
  write(join(dir, o.encrypt ? 'index.enc' : 'index.json'), o.encrypt ? await encryptJSON(index, await deriveKey(master, 'archive:index'), INDEX_NAME) : JSON.stringify(index));
  rmSync(join(dir, o.encrypt ? 'index.json' : 'index.enc'), { force: true });
  // Only what the index names stays: a deleted or replaced year leaves no file behind.
  const wanted = new Set(refs.map((r) => r.file));
  const sweep = (rel: string) => {
    if (!existsSync(join(dir, rel))) return;
    for (const d of readdirSync(join(dir, rel), { withFileTypes: true })) {
      const child = `${rel}/${d.name}`;
      if (d.isDirectory()) { sweep(child); if (!readdirSync(join(dir, child)).length) rmSync(join(dir, child), { recursive: true }); }
      else if (!wanted.has(child)) rmSync(join(dir, child), { force: true });
    }
  };
  sweep('entries');
}

/** The rows of the administration of several years of one person as one. */
export function mergeRows(rows: SummaryRow[], now: Date): SummaryRow {
  const out: SummaryRow = { ...rows[0]!, first: null, last: null, prs: 0, reviews: 0, repos: {} };
  for (const r of rows) {
    if (r.first && (!out.first || r.first < out.first)) out.first = r.first;
    if (r.last && (!out.last || r.last > out.last)) out.last = r.last;
    out.prs += r.prs;
    out.reviews += r.reviews;
    for (const [name, v] of Object.entries(r.repos)) {
      const t = (out.repos[name] ??= { commits: 0, additions: 0, deletions: 0, months: {} });
      t.commits += v.commits; t.additions += v.additions; t.deletions += v.deletions;
      for (const [m, n] of Object.entries(v.months)) t.months[m] = (t.months[m] ?? 0) + n;
    }
  }
  const total = Object.values(out.repos).reduce((n, v) => n + v.commits, 0);
  const idle = out.last ? (now.getTime() - Date.parse(out.last)) / 86400000 : 9999;
  out.status = total <= 30 ? 'puntual' : idle > 120 ? 'pasada' : 'activa';
  return out;
}
