/**
 * The store of settings kept as numbered revisions that are only ever added: a folder or a table. Saving is adding the revision
 * that follows the one read, which only one of two writers can do, so no lock is needed and nothing saved is ever changed.
 */
import { StoreError, type CredentialShelf, type SettingsFiles, type SettingsStore, type Snapshot, type StoreStep } from './store';

export interface Row extends SettingsFiles { revision: number; date: string; message: string }

export interface RevisionLog extends CredentialShelf {
  /** The revision with the highest number. */
  latest(): Promise<Row | null>;
  at(revision: number): Promise<Row | null>;
  /** false if a revision with that number exists: nothing is written. */
  append(row: Row): Promise<boolean>;
  /** The newest first. */
  list(limit: number): Promise<Pick<Row, 'revision' | 'date' | 'message'>[]>;
}

const HISTORY = 50;
const ID = /^[1-9]\d{0,8}$/;

/** Number and content: a store that was emptied and filled again does not pass for the one that was read. */
async function snapshotOf(row: Row): Promise<Snapshot> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([row.settings, row.rules]))));
  const version = `${row.revision}.${[...digest.slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
  return { version, settings: row.settings, rules: row.rules };
}

export function revisionStore(log: RevisionLog, now: () => number = Date.now): SettingsStore {
  // What a driver or the file system says may name an address or a path: only the step that failed goes on.
  const step = async <T>(at: StoreStep, what: string, run: () => Promise<T>): Promise<T> => {
    try { return await run(); } catch (e) { throw e instanceof StoreError ? e : new StoreError(`${what} failed (${(e as { code?: unknown }).code ?? (e as Error).name})`, at); }
  };
  return {
    credentials: () => step('read', 'reading the credentials', () => log.credentials()),
    putCredential: (sealed, message) => step('write', 'writing a credential', () => log.putCredential(sealed, message)),
    removeCredential: (name, message) => step('write', 'removing a credential', () => log.removeCredential(name, message)),
    async read(id) {
      if (id !== undefined && !ID.test(id)) return null;
      const row = await step('read', 'reading', () => (id === undefined ? log.latest() : log.at(Number(id))));
      return row && snapshotOf(row);
    },
    async write(expected, next, message) {
      const current = await step('read', 'reading', () => log.latest());
      if (!current) return 'conflict';
      const was = await snapshotOf(current);
      if (was.version !== expected) return 'conflict';
      if (next.settings === current.settings && next.rules === current.rules) return was;
      const row: Row = { revision: current.revision + 1, date: new Date(now()).toISOString(), message: message.slice(0, 500), settings: next.settings, rules: next.rules };
      return (await step('write', 'writing', () => log.append(row))) ? snapshotOf(row) : 'conflict';
    },
    async history() {
      const rows = await step('read', 'reading the history', () => log.list(HISTORY));
      return rows.map((r) => ({ id: String(r.revision), date: r.date, message: r.message.split('\n')[0] ?? '' }));
    },
  };
}
