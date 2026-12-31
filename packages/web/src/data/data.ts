import {
  decryptJSON,
  importKey,
  unpackPerson,
  type ArchivedYear,
  type DesignChoice,
  type LightPerson,
  type StoredPerson,
  type WrappedBundle,
} from '@git-wrapped/core';
import { fetchAccess } from '../features/auth/access';
import { sealAccess, vault } from '../features/auth/keystore';
import type { Vault } from '../features/auth/keystore.types';
import { findRow } from '../features/auth/roles';
import type { Session } from '../features/auth/session.types';
import type { IndexRow, PersonFile, PublicConfig, SummaryRow } from './site.types';
import type { PersonStats } from './data.types';

export async function load<T>(path: string, text = false): Promise<T> {
  const res = await fetch(`./${path}`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return (text ? await res.text() : await res.json()) as T;
}
export const tryLoad = async <T>(p: string): Promise<T | null> => {
  try {
    return await load<T>(p);
  } catch {
    return null;
  }
};

const safeId = (s: string) => encodeURIComponent(s);
let indexCache: IndexRow[] | null | undefined;
let summaryCache: SummaryRow[] | null | undefined;
export const loadIndex = async (): Promise<IndexRow[] | null> =>
  (indexCache ??= await tryLoad<IndexRow[]>('data/index.json'));
export const loadSummary = async (): Promise<SummaryRow[] | null> =>
  (summaryCache ??= await tryLoad<SummaryRow[]>('data/summary.json'));

export type PersonResult =
  | { ok: true; file: PersonFile; access?: Session['access'] }
  | { ok: false; reason: 'none' | 'denied' | 'error' | 'nokey' };

/** What the administration reads besides the published configuration. `config` and `rules` only come from an encrypted instance. */
export interface SiteData {
  index: IndexRow[] | null;
  summary: SummaryRow[] | null;
  config: string | null;
  rules: string | null;
  /** Only from an encrypted instance: every year with something in it, published or not, and for how many people. */ years?: {
    year: number;
    people: number;
  }[];
  /** Only where closed years are archived. */ archive?: ArchivedYear[];
  /** Only from an encrypted instance: the design of every year, published or not. */ designs?: Record<
    string,
    DesignChoice
  >;
}

/**
 * Opens the entry of this session in the administration area of an encrypted instance. Every person has one; only the key of an
 * administrator opens theirs. null: there is nothing this session can read.
 */
async function adminEntry(
  s: Pick<Session, 'access'>,
  keys: Pick<Vault, 'get'>,
): Promise<Record<string, unknown> | null> {
  try {
    const file = s.access?.file;
    const key = file ? await keys.get(file) : undefined;
    if (!file || !key) return null;
    return await decryptJSON<Record<string, unknown>>(
      await load<string>(`data/admin/${safeId(file)}.enc`, true),
      key,
      `admin/${file}`,
    );
  } catch {
    return null;
  }
}

/** A shared file of the administration area, encrypted with the data key that only the entry of an administrator holds. */
async function adminShared<T>(
  name: 'site' | 'stats',
  s: Pick<Session, 'access'>,
  keys: Pick<Vault, 'get'>,
): Promise<T | null> {
  try {
    const dataKey = (await adminEntry(s, keys))?.dataKey;
    if (typeof dataKey !== 'string') return null;
    return await decryptJSON<T>(
      await load<string>(`data/admin/${name}.enc`, true),
      await importKey(dataKey),
      `admin/${name}`,
    );
  } catch {
    return null;
  }
}

/**
 * The index and the summary of the people: the published files of an open instance, or those of the administration area of an
 * encrypted one. No screen needs to know which. null on an encrypted instance when this session does not administer.
 */
export async function loadSite(
  cfg: Pick<PublicConfig, 'encrypted'>,
  s: Pick<Session, 'provider' | 'access'>,
  keys: Pick<Vault, 'get'> = vault,
): Promise<SiteData | null> {
  if (cfg.encrypted) return s.provider === 'demo' ? null : adminShared<SiteData>('site', s, keys);
  const [index, summary] = await Promise.all([loadIndex(), loadSummary()]);
  return { index, summary, config: null, rules: null };
}

/** The figures of each person on an encrypted instance, where the administrator cannot open the personal files. */
export async function loadAdminStats(
  s: Pick<Session, 'access'>,
  keys: Pick<Vault, 'get'> = vault,
): Promise<PersonStats[]> {
  return (await adminShared<PersonStats[]>('stats', s, keys)) ?? [];
}

/** The state of the credentials. On an encrypted instance it travels in the entry of each administrator. */
export async function loadCredentials(
  cfg: Pick<PublicConfig, 'encrypted'> & { demo?: boolean },
  s: Pick<Session, 'access'>,
  keys: Pick<Vault, 'get'> = vault,
): Promise<unknown> {
  // A demonstration reads nothing, so it publishes no state of credentials to ask for.
  if (!cfg.encrypted) return cfg.demo ? null : tryLoad('data/credentials.json');
  const entry = await adminEntry(s, keys);
  if (!entry) return null;
  const { dataKey: _key, pad: _pad, ...report } = entry;
  return 'sources' in report ? report : null;
}

/** A year of a light file: «<id>/<year>.json», or the opaque «<name>.enc» of an encrypted site. */
const YEAR_FILE = /^(?:[\w-][\w.-]*\/\d{4}\.json|[0-9a-f]{16}\.enc)$/;

/** The Wrapped of one year, loaded when it is needed. An encrypted one opens with the same key as the light file of its person. */
export async function loadYear(ref: { file: string }, key?: string | CryptoKey): Promise<WrappedBundle> {
  if (!YEAR_FILE.test(ref.file)) throw new Error('bad-year-file');
  const path = `data/people/${ref.file.split('/').map(safeId).join('/')}`;
  if (!ref.file.endsWith('.enc')) return load<WrappedBundle>(path);
  if (!key) throw new Error('no-key');
  return decryptJSON<WrappedBundle>(await load<string>(path, true), key, ref.file.slice(0, -4));
}

/**
 * The file of a person. Only the Wrapped of the current year is loaded (the newest when none is current); `load` brings any other
 * one when a screen needs it. `light` keeps what the site says about every year without loading anything.
 */
export async function openPerson(stored: StoredPerson, key?: string | CryptoKey): Promise<PersonFile> {
  const light: LightPerson = unpackPerson(stored);
  const bundles: Record<string, WrappedBundle> = {};
  const pending = new Map<string, Promise<WrappedBundle>>();
  const load = (year: string): Promise<WrappedBundle> => {
    const got = pending.get(year);
    if (got) return got;
    const ref = light.years.find((y) => y.key === year);
    if (!ref) return Promise.reject(new Error('unknown-year'));
    const next = loadYear(ref, key).then(
      (b) => (bundles[year] = b),
      (e: unknown) => {
        pending.delete(year);
        throw e;
      },
    );
    pending.set(year, next);
    return next;
  };
  const first = light.years.find((y) => y.key === light.current) ?? light.years[light.years.length - 1];
  if (first) await load(first.key);
  return {
    v: 1,
    id: light.id,
    name: light.name,
    login: light.login,
    current: first?.key ?? '',
    bundles,
    load,
    light,
    ...(light.admin ? { admin: true as const } : {}),
    ...(light.noWrapped ? { noWrapped: true as const } : {}),
    ...(light.preview ? { loadPreview: (ref: { file: string }) => loadYear(ref, key) } : {}),
  };
}

const publicPerson = async (id: string): Promise<PersonFile> =>
  openPerson(await load<StoredPerson>(`data/people/${safeId(id)}.json`));

/** The Wrapped of the signed-in account: the demo user, the file of an encrypted instance, or the public file found through the index. */
export async function loadPerson(cfg: PublicConfig, s: Session): Promise<PersonResult> {
  try {
    if (s.provider === 'demo') {
      return cfg.demoId ? { ok: true, file: await publicPerson(cfg.demoId) } : { ok: false, reason: 'none' };
    }
    if (cfg.encrypted || s.access) {
      let access = s.access;
      if (!access) {
        if (!cfg.auth?.keyProxy) return { ok: false, reason: 'none' };
        const got = await fetchAccess(cfg.auth.keyProxy, s);
        if (!got?.file) return { ok: false, reason: 'denied' };
        access = await sealAccess(got, s.expiresAt);
      }
      const key = await vault.get(access.file);
      if (!key) return { ok: false, reason: 'nokey' };
      const blob = await load<string>(`data/people/${safeId(access.file)}.enc`, true);
      return { ok: true, file: await openPerson(await decryptJSON<StoredPerson>(blob, key, access.file), key), access };
    }
    const rows = await loadIndex();
    const row = rows ? findRow(rows, s) : null;
    if (!row) return { ok: false, reason: 'none' };
    return { ok: true, file: await publicPerson(row.id) };
  } catch {
    return { ok: false, reason: 'error' };
  }
}
