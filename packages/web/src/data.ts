import { decryptJSON } from '@git-wrapped/core';
import { fetchAccess } from './auth/access';
import { sealAccess, vault, type Vault } from './auth/keystore';
import { findRow } from './auth/roles';
import type { Session } from './auth/session';
import type { IndexRow, PersonFile, PublicConfig, SummaryRow } from './types';

export async function load<T>(path: string, text = false): Promise<T> {
  const res = await fetch(`./${path}`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return (text ? await res.text() : await res.json()) as T;
}
export const tryLoad = async <T,>(p: string): Promise<T | null> => { try { return await load<T>(p); } catch { return null; } };

const safeId = (s: string) => encodeURIComponent(s);
let indexCache: IndexRow[] | null | undefined;
let summaryCache: SummaryRow[] | null | undefined;
export const loadIndex = async (): Promise<IndexRow[] | null> => (indexCache ??= await tryLoad<IndexRow[]>('data/index.json'));
export const loadSummary = async (): Promise<SummaryRow[] | null> => (summaryCache ??= await tryLoad<SummaryRow[]>('data/summary.json'));

export type PersonResult =
  | { ok: true; file: PersonFile; access?: Session['access'] }
  | { ok: false; reason: 'none' | 'denied' | 'error' | 'nokey' };

/**
 * The state of the credentials. On an encrypted instance there is a copy for each administrator, encrypted with the key of their
 * own Wrapped.
 */
export async function loadCredentials(cfg: Pick<PublicConfig, 'encrypted'>, s: Pick<Session, 'access'>, keys: Pick<Vault, 'get'> = vault): Promise<unknown> {
  if (!cfg.encrypted) return tryLoad('data/credentials.json');
  try {
    const file = s.access?.file;
    const key = file ? await keys.get(file) : undefined;
    if (!file || !key) return null;
    return await decryptJSON(await load<string>(`data/admin/${safeId(file)}.enc`, true), key, `admin/${file}`);
  } catch { return null; }
}

/** The Wrapped of the signed-in account: the demo user, the file of an encrypted instance, or the public file found through the index. */
export async function loadPerson(cfg: PublicConfig, s: Session): Promise<PersonResult> {
  try {
    if (s.provider === 'demo') {
      return cfg.demoId ? { ok: true, file: await load<PersonFile>(`data/people/${safeId(cfg.demoId)}.json`) } : { ok: false, reason: 'none' };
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
      return { ok: true, file: await decryptJSON<PersonFile>(blob, key, access.file), access };
    }
    const rows = await loadIndex();
    const row = rows ? findRow(rows, s) : null;
    if (!row) return { ok: false, reason: 'none' };
    return { ok: true, file: await load<PersonFile>(`data/people/${safeId(row.id)}.json`) };
  } catch {
    return { ok: false, reason: 'error' };
  }
}
