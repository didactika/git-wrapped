/**
 * The personal key of an encrypted instance, kept while the session lasts as a non-extractable `CryptoKey` in IndexedDB:
 * the page can decrypt with it, also after a reload, but no script can read its bytes back. Signing out removes every key.
 */
import { importKey } from '@git-wrapped/core';
import type { Access } from './session';

interface Entry { key: CryptoKey; expiresAt: number }
export interface Vault {
  put(file: string, key: CryptoKey, expiresAt: number): Promise<void>;
  get(file: string, now?: number): Promise<CryptoKey | null>;
  /** Removes the keys whose session has ended. */
  prune(now?: number): Promise<void>;
  clear(): Promise<void>;
}

const DB = 'gw-keys';
const STORE = 'keys';

function open(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = factory.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE); };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function run<T>(factory: IDBFactory, mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open(factory);
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = work(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onabort = tx.onerror = () => reject(tx.error);
    });
  } finally { db.close(); }
}

/** Without IndexedDB (or when it refuses) the keys live only as long as the page: a reload asks to open the link or sign in again. */
export function createVault(factory: IDBFactory | undefined = globalThis.indexedDB): Vault {
  const memory = new Map<string, Entry>();
  const idb = async <T,>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> => {
    try { return factory ? await run(factory, mode, work) : undefined; } catch { return undefined; }
  };
  return {
    async put(file, key, expiresAt) {
      memory.set(file, { key, expiresAt });
      await idb('readwrite', (s) => { s.put({ key, expiresAt } satisfies Entry, file); });
    },
    async get(file, now = Date.now()) {
      const e = memory.get(file) ?? await idb<Entry>('readonly', (s) => s.get(file) as IDBRequest<Entry>);
      if (!e || e.expiresAt <= now) return null;
      return e.key;
    },
    async prune(now = Date.now()) {
      for (const [file, e] of memory) if (e.expiresAt <= now) memory.delete(file);
      await idb('readwrite', (s) => {
        const c = s.openCursor();
        c.onsuccess = () => { const at = c.result; if (!at) return; if (!((at.value as Entry).expiresAt > now)) at.delete(); at.continue(); };
      });
    },
    async clear() {
      memory.clear();
      await idb('readwrite', (s) => { s.clear(); });
    },
  };
}

export const vault = createVault();

/** Puts the key of an access away and returns what the session may keep: the file and the role, never the key. */
export async function sealAccess(access: Access, expiresAt: number, into: Vault = vault): Promise<Access> {
  const { key, ...rest } = access;
  if (key) await into.put(access.file, await importKey(key), expiresAt);
  return rest;
}
