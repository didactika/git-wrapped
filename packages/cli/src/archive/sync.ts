/**
 * The archive of closed years: what was computed about each person and year, kept so that a Wrapped survives a repository that is
 * deleted, a lost credential or a changed account. Once a year is archived the archive wins over the sources, until it is rebuilt
 * on request. On an encrypted instance every entry is encrypted with a key of its own and the files have opaque names.
 *
 * What is read back is untrusted input: it is authenticated, size-limited and validated, and a broken file stops the build.
 * It is never taken for “there is no archive”.
 */
import {
  DEFAULT_ROLLOVER,
  STATS_VERSION,
  dayOf,
  emptyEvents,
  hasActivity,
  publicLogin,
  resolvePeriod,
  type Person,
  type RulePack,
  type WrappedConfig,
} from '@git-wrapped/core';
import { accountKey, type Assembled } from '@git-wrapped/collect/node';
import type { SummaryRow } from './summary.types';
import { type Kept, type Entry, ARCHIVE_SCHEMA } from './archive.schema';
import type { Rebuild, Archive, SyncOptions, Synced } from './archive.types';
import { hash, keyOf, saveArchive } from './store';

/** `all` or years separated by commas, as `--rebuild-years` takes them. */
export function parseRebuild(value: string): Rebuild {
  if (value === 'all') return 'all';
  const years = value
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  if (!years.length || years.some((y) => !/^(19|20)\d\d$/.test(y)))
    throw new Error('“--rebuild-years” takes “all” or years separated by commas, for example 2024,2025.');
  return years.map(Number);
}

/** The year of the current Wrapped. Every year before it that has ended is closed. */
function closedBefore(cfg: WrappedConfig, now: Date): number {
  const main = resolvePeriod(
    { mode: 'calendar-year', rollover: cfg.period.rollover ?? DEFAULT_ROLLOVER },
    now,
    cfg.timezone,
  );
  return Math.min(Number(main.start.slice(0, 4)), Number(dayOf(now.toISOString(), cfg.timezone).slice(0, 4)));
}

/** What changes the figures of a person besides the sources: their accounts and aliases, the exclusions, the rules and the zone. */
function digestOf(
  accounts: Person['accounts'],
  aliases: string[] | undefined,
  cfg: WrappedConfig,
  pack: RulePack,
): string {
  return hash(
    JSON.stringify({
      accounts: accounts.map((a) => accountKey(a.platform, publicLogin(a.login), a.host)).sort(),
      aliases: (aliases ?? []).map((x) => x.toLowerCase()).sort(),
      exclude: cfg.exclude.map((x) => x.toLowerCase()).sort(),
      rules: pack,
      timezone: cfg.timezone,
    }),
  );
}

/** A rebuild that would leave less than the archive holds. */
const loses = (now: Kept, before: Kept): boolean => {
  const commits = (k: Kept) => Object.values(k.row.repos).reduce((n, r) => n + r.commits, 0);
  return commits(now) < commits(before) || now.row.prs < before.row.prs || now.row.reviews < before.row.reviews;
};

export async function syncArchive(archive: Archive, o: SyncOptions): Promise<Synced> {
  const { cfg, log } = o;
  if (o.publicOnly && !archive.public && archive.entries.size)
    throw new Error(
      'This repository can be read by others and the archive was written in plain text for a private one: it is not published. Turn on “encrypt: true”, make the repository private again, or remove the branch of the archive (the archived years are lost).',
    );
  const last = closedBefore(cfg, o.now) - 1;
  const configured = new Map(cfg.people.map((p) => [p.id, p]));
  const excluded = new Set(cfg.exclude.map((x) => x.toLowerCase()));
  const keys = (accounts: Person['accounts']) =>
    accounts.map((a) => accountKey(a.platform, publicLogin(a.login), a.host));
  const removed = new Set<string>();
  const drop = (k: string) => {
    archive.entries.delete(k);
    archive.dirty.delete(k);
    removed.add(k);
  };
  const real = o.assembled.filter((a) => a.person.id !== 'demo');

  let forgotten: Set<string> | undefined;
  if (o.forget) {
    forgotten = new Set(
      keys(configured.get(o.forget)?.accounts ?? real.find((a) => a.person.id === o.forget)?.person.accounts ?? []),
    );
    let n = 0;
    for (const [k, e] of archive.entries) {
      if (e.id !== o.forget && !keys(e.accounts).some((x) => forgotten!.has(x))) continue;
      keys(e.accounts).forEach((x) => forgotten!.add(x));
      drop(k);
      n++;
    }
    log(`--forget: ${n} archived years deleted`);
  }
  const isForgotten = (a: Assembled) =>
    !!o.forget && (a.person.id === o.forget || keys(a.person.accounts).some((x) => forgotten!.has(x)));
  if (real.some((a) => isForgotten(a) && (a.events.commits.length || a.events.pulls.length)))
    log(
      'warning: the person of “--forget” is still read from the sources: add them to “exclude”, or a later build archives them again',
    );

  // Who each entry is of: by the accounts, or by the identifier written in “people”.
  const owner = new Map<string, Assembled>();
  const byAccount = new Map<string, Assembled>();
  const byId = new Map(real.map((a) => [a.person.id, a]));
  for (const a of real) for (const x of keys(a.person.accounts)) byAccount.set(x, a);
  const people = [...o.assembled];
  const gone = new Set<string>();
  for (const [k, e] of archive.entries) {
    if (e.accounts.some((a) => excluded.has(a.login.toLowerCase()) || excluded.has(publicLogin(a.login).toLowerCase())))
      continue;
    let who =
      (!e.auto && configured.has(e.id) ? byId.get(e.id) : undefined) ??
      keys(e.accounts)
        .map((x) => byAccount.get(x))
        .find(Boolean);
    if (!who) {
      // Somebody found in the sources who is no longer there is still published; somebody taken out of “people” is not.
      if (!e.auto || cfg.people_mode !== 'all-contributors' || byId.has(e.id)) {
        gone.add(e.id);
        continue;
      }
      who = {
        person: { id: e.id, name: e.bundle.person.name, accounts: e.accounts as Person['accounts'] },
        events: emptyEvents(),
        sources: e.bundle.sources,
      };
      people.push(who);
      byId.set(e.id, who);
      for (const x of keys(e.accounts)) byAccount.set(x, who);
    }
    owner.set(k, who);
  }
  if (gone.size)
    log(
      `warning: the archive holds years of ${gone.size} people who are no longer in the configuration: they are neither published nor counted. “--forget” deletes them`,
    );

  const older = new Map<number, number>();
  const changed = new Map<number, number>();
  const incomplete = new Map<number, number>();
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
      const computed = period ? o.compute(a, period) : undefined;
      const fresh = computed && hasActivity(computed.bundle) ? computed : undefined;
      let use: Kept | undefined = found?.[1];
      let entry = found?.[1];
      if (found && asked(year)) {
        if (!o.force && (!fresh || loses(fresh, found[1]))) held++;
        else {
          drop(found[0]);
          use = fresh;
          entry = undefined;
        }
      } else if (found && fresh && found[1].incomplete && !loses(fresh, found[1]) && (!o.publicOnly || o.shown(year))) {
        // It was never whole: what is read now, being no less, takes its place without being asked.
        drop(found[0]);
        use = fresh;
        entry = undefined;
      } else if (found && fresh && (loses(fresh, found[1]) || loses(found[1], fresh))) differ++;
      if (!entry && fresh && (!found || use === fresh)) {
        use = fresh;
        if (!o.publicOnly || o.shown(year)) {
          const k = keyOf(a.person.id, year);
          entry = {
            schema: ARCHIVE_SCHEMA,
            stats: STATS_VERSION,
            digest,
            archivedAt: o.now.toISOString(),
            id: a.person.id,
            auto: !configured.has(a.person.id),
            year,
            ...(o.incomplete ? { incomplete: true } : {}),
            accounts: a.person.accounts.map((x) => ({
              platform: x.platform,
              ...(x.host ? { host: x.host } : {}),
              login: publicLogin(x.login),
            })),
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
        if (entry.incomplete) bump(incomplete, year);
        bump(published, year);
      }
      kept.set(a.person.id, (kept.get(a.person.id) ?? new Map()).set(year, use));
    }
  }
  const list = (m: Map<number, number>) =>
    [...m]
      .sort((x, y) => x[0] - y[0])
      .map(([y, n]) => `${y} (${n})`)
      .join(', ');
  if (added) log(`archived: ${added} years of people`);
  if (differ)
    log(
      `warning: ${differ} archived years differ from what the sources give now: the archive is published. “--rebuild-years” computes them again`,
    );
  if (held)
    log(
      `warning: ${held} archived years were not rebuilt because the sources give less than the archive holds: the archive is kept. “--force” rebuilds them anyway`,
    );
  if (older.size)
    log(
      `warning: years archived with an earlier version of the statistics: ${list(older)}. Rebuild them with “--rebuild-years” while the sources exist`,
    );
  if (changed.size)
    log(
      `warning: years archived with other accounts, aliases, exclusions or rules: ${list(changed)}. They are not rebuilt by themselves: use “--rebuild-years”`,
    );
  if (incomplete.size)
    log(
      `warning: archived years that are incomplete, because not everything could be read: ${list(incomplete)}. A later build replaces each one when it reads no less`,
    );

  // The index says who it was written for, also when no entry changes.
  if (removed.size || (archive.files.size && o.publicOnly !== archive.public)) archive.rewrite = true;
  return {
    people,
    kept,
    state: [...published]
      .map(([year, n]) => ({
        year,
        people: n,
        older: older.get(year) ?? 0,
        changed: changed.get(year) ?? 0,
        incomplete: incomplete.get(year) ?? 0,
      }))
      .sort((a, b) => b.year - a.year),
    save: () => saveArchive(archive, { publicOnly: o.publicOnly, encrypt: cfg.encrypt }),
  };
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
      t.commits += v.commits;
      t.additions += v.additions;
      t.deletions += v.deletions;
      for (const [m, n] of Object.entries(v.months)) t.months[m] = (t.months[m] ?? 0) + n;
    }
  }
  const total = Object.values(out.repos).reduce((n, v) => n + v.commits, 0);
  const idle = out.last ? (now.getTime() - Date.parse(out.last)) / 86400000 : 9999;
  out.status = total <= 30 ? 'puntual' : idle > 120 ? 'pasada' : 'activa';
  return out;
}
