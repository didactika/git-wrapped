import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  deriveKey,
  encryptJSON,
  isSafeId,
  publicLogin,
  resolvePeriod,
  type Person,
  type StoredPerson,
  type StoredSummary,
  type WrappedBundle,
  type YearRef,
  packSummary,
  summarizeBundle,
  totalsOf,
} from '@git-wrapped/core';
import { administers, publicIdentity } from '../../access/auth';
import { mergeRows } from '../../archive';
import type { Shown } from '../pipeline.types';
import type { SummaryRow } from '../../archive/summary.types';
import { visibleEvents, yearOf } from '../periods';
import { summarize } from '../people';
import { bundlesFor } from '../bundles';
import { slug } from './keys';
import type { PeopleWritten, SiteContext } from './write-site.types';

/** The files of each person, encrypted or in the open, and what the rest of the site needs to know about them. */
export async function writePeople(ctx: SiteContext, next: StoredPerson['next']): Promise<PeopleWritten> {
  const { o, data, files, shown, master, domain, synced, everybody, who, designs } = ctx;
  const { cfg, now } = o;
  const seenIds = new Set<string>();
  const keys: Record<string, { file: string; key: string; link?: string }> = {};
  const index: {
    id: string;
    name: string;
    login?: string;
    accounts?: { platform: string; host?: string; login: string; uid?: string }[];
    commits: number;
    years: number[];
    demo?: boolean;
  }[] = [];
  const workerPeople: { accounts: Person['accounts']; file: string; key: string }[] = [];
  const summary: SummaryRow[] = [];
  /** Who administers with the personal link alone (`admin_by_link`). */
  const linkAdmins: { id: string; file: string; key: string }[] = [];
  /** The figures of each person for the previews of the administration of an encrypted instance. */
  const adminStats: {
    id: string;
    name: string;
    stats: WrappedBundle['stats'];
    slides: WrappedBundle['slides'];
    commits: number;
  }[] = [];
  const sizes: number[] = [];
  let previews = 0;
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
    const counted: Shown =
      a.person.id === 'demo' ? null : kept ? (year) => (!shown || shown(year)) && !kept.has(year) : shown;
    const row = summarize(
      visible,
      now,
      cfg.timezone,
      cfg.history === 'period' ? resolvePeriod(cfg.period, now, cfg.timezone) : undefined,
      counted,
    );
    const archived = [...(kept ?? [])].filter(([year]) => !shown || shown(year)).map(([, k]) => k.row);
    summary.push(archived.length ? mergeRows([row, ...archived], now) : row);
    const cur = pf.bundles[pf.current] as WrappedBundle | undefined;
    const accounts = await Promise.all(
      a.person.accounts.map(async (x) => {
        const uid = who && a.person.id !== 'demo' ? await publicIdentity(x, who) : undefined;
        return {
          platform: x.platform,
          ...(x.host ? { host: x.host } : {}),
          login: publicLogin(x.login),
          ...(uid ? { uid } : {}),
        };
      }),
    );
    index.push({
      id: a.person.id,
      name: a.person.name,
      login: pf.login,
      accounts,
      commits: cur?.stats['volume.commits'] ?? 0,
      years: Object.values(pf.bundles).map((b) => yearOf(b.period)),
      demo: a.person.id === o.demoId || undefined,
    });
    const bundles = Object.values(pf.bundles);
    const ref = (b: WrappedBundle, file: string): YearRef<StoredSummary> => ({
      key: b.period.label,
      year: yearOf(b.period),
      start: b.period.start,
      end: b.period.end,
      file,
      summary: packSummary(summarizeBundle(b.period.label, b)),
    });
    const light = (years: YearRef<StoredSummary>[]): StoredPerson => ({
      v: 2,
      id: pf.id,
      name: pf.name,
      login: pf.login,
      current: pf.current || null,
      years,
      next,
      totals: totalsOf(years),
    });
    if (cfg.encrypt) {
      if (cur && adminStats.length < 60)
        adminStats.push({
          id: pf.id,
          name: pf.name,
          stats: cur.stats,
          slides: cur.slides,
          commits: cur.stats['volume.commits'],
        });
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
      for (const b of built.hidden) preview.push({ ...(await seal(b, 'preview')), design: designs[yearOf(b.period)] });
      previews += preview.length;
      // The role travels only inside the encrypted file: nothing readable on the site says who has it.
      const linkAdmin = cfg.admin_by_link && administers(a.person.accounts, cfg.admins);
      if (linkAdmin) linkAdmins.push({ id: a.person.id, file, key });
      const own: StoredPerson = {
        ...light(years),
        ...(preview.length ? { preview } : {}),
        ...(linkAdmin ? { admin: true as const } : {}),
      };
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
  return { keys, index, workerPeople, summary, linkAdmins, adminStats, sizes, previews };
}
