import { createHash } from 'node:crypto';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { assertKey, decryptJSON, deriveKey, encryptJSON } from '@git-wrapped/core';
import {
  IndexSchema,
  MAX_INDEX_BYTES,
  INDEX_NAME,
  MAX_ENTRY_BYTES,
  EntrySchema,
  type Entry,
  ARCHIVE_SCHEMA,
} from './archive.schema';
import type { Archive } from './archive.types';

export const keyOf = (id: string, year: number): string => `${id}/${year}`;
export const hash = (s: string): string => createHash('sha256').update(s).digest('hex').slice(0, 16);

function readFile(path: string, max: number, name: string): string {
  if (!existsSync(path))
    throw new Error(`The archive is broken: ${name} is missing. Restore it from a copy; nothing is overwritten.`);
  const st = lstatSync(path);
  if (!st.isFile()) throw new Error(`The archive is broken: ${name} is not a file.`);
  if (st.size > max) throw new Error(`The archive is broken: ${name} takes ${st.size} bytes; the maximum is ${max}.`);
  return readFileSync(path, 'utf8');
}

function validate<T>(schema: z.ZodType<T>, text: () => unknown, name: string): T {
  let value: unknown;
  try {
    value = text();
  } catch {
    throw new Error(`The archive is broken: ${name} cannot be read.`);
  }
  const got = schema.safeParse(value);
  if (!got.success) throw new Error(`The archive is broken: ${name} does not have the expected content.`);
  return got.data;
}

/** Reads the whole archive. A folder that is missing or empty is an archive that has not been written yet. */
export async function openArchive(
  dir: string,
  o: { encrypt: boolean; master: string; previous?: string; log: (m: string) => void },
): Promise<Archive> {
  const { log } = o;
  const archive: Archive = {
    dir,
    entries: new Map(),
    public: true,
    master: o.master,
    files: new Map(),
    dirty: new Set(),
    rewrite: false,
    designs: {},
  };
  if (o.previous) assertKey(o.previous, 'WRAPPED_MASTER_KEY_PREVIOUS');
  const sealed = join(dir, 'index.enc');
  const plain = join(dir, 'index.json');
  if (!existsSync(sealed) && !existsSync(plain)) {
    if (existsSync(join(dir, 'entries')))
      throw new Error(
        'The archive is broken: it has entries and no index. Restore it from a copy; nothing is overwritten.',
      );
    return archive;
  }
  const encrypted = existsSync(sealed);
  if (encrypted && !o.encrypt)
    throw new Error(
      'The archive is encrypted and “encrypt” is off: nothing is written in plain text. Turn “encrypt: true” on again, or remove the archive (the archived years are lost).',
    );
  let key = o.master;
  let index: z.infer<typeof IndexSchema>;
  if (encrypted) {
    const blob = readFile(sealed, MAX_INDEX_BYTES, 'index.enc');
    const open = async (master: string) =>
      decryptJSON<unknown>(blob, await deriveKey(master, 'archive:index'), INDEX_NAME);
    let raw: unknown;
    try {
      raw = await open(o.master);
      if (o.previous)
        log('WRAPPED_MASTER_KEY_PREVIOUS is not needed: the archive opens with WRAPPED_MASTER_KEY. You can remove it.');
    } catch {
      try {
        if (!o.previous) throw new Error('no previous key');
        raw = await open(o.previous);
      } catch {
        throw new Error(
          'The archive was written with another master key, or index.enc has been altered: nothing is overwritten. To change the key, give the earlier one in WRAPPED_MASTER_KEY_PREVIOUS for one build.',
        );
      }
      key = o.previous;
      archive.rewrite = true;
      log('the archive is encrypted again with the new master key');
    }
    index = validate(IndexSchema, () => raw, 'index.enc');
  } else {
    index = validate(IndexSchema, () => JSON.parse(readFile(plain, MAX_INDEX_BYTES, 'index.json')), 'index.json');
    if (o.encrypt) {
      archive.rewrite = true;
      log('the archive is encrypted from now on');
    }
  }
  archive.public = !!index.public;
  archive.designs = index.designs ?? {};
  for (const ref of index.entries) {
    const file = join(dir, ref.file);
    const text = readFile(file, MAX_ENTRY_BYTES, ref.file);
    if (encrypted !== ref.file.endsWith('.enc'))
      throw new Error(`The archive is broken: ${ref.file} does not have the expected content.`);
    let raw: unknown;
    if (encrypted) {
      const name = ref.file.slice('entries/'.length, -'.enc'.length);
      try {
        raw = await decryptJSON(text, await deriveKey(key, `archive:${ref.id}:${ref.year}`), name);
      } catch {
        throw new Error(
          `The archive is broken: ${ref.file} cannot be decrypted: it has been altered or is not the file it says.`,
        );
      }
    }
    const entry = validate(EntrySchema, () => (encrypted ? raw : JSON.parse(text)), ref.file) as unknown as Entry;
    if (entry.id !== ref.id || entry.year !== ref.year)
      throw new Error(`The archive is broken: ${ref.file} is of another person or year.`);
    archive.entries.set(keyOf(ref.id, ref.year), entry);
    archive.files.set(keyOf(ref.id, ref.year), ref.file);
    if (archive.rewrite) archive.dirty.add(keyOf(ref.id, ref.year));
  }
  return archive;
}

/** Writes a file whole or not at all. */
function write(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(`${path}.tmp`, text, { mode: 0o600 });
  renameSync(`${path}.tmp`, path);
}

export async function saveArchive(archive: Archive, o: { publicOnly: boolean; encrypt: boolean }): Promise<void> {
  if (!archive.dirty.size && !archive.rewrite) return;
  const { dir, master } = archive;
  const refs: { id: string; year: number; file: string }[] = [];
  for (const [k, entry] of [...archive.entries].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const name = o.encrypt ? hash(`archive:${entry.id}:${entry.year}${master}`) : '';
    const file = o.encrypt ? `entries/${name}.enc` : `entries/${entry.id}/${entry.year}.json`;
    refs.push({ id: entry.id, year: entry.year, file });
    if (!archive.dirty.has(k) && archive.files.get(k) === file) continue;
    write(
      join(dir, file),
      o.encrypt
        ? await encryptJSON(entry, await deriveKey(master, `archive:${entry.id}:${entry.year}`), name)
        : JSON.stringify(entry),
    );
  }
  const index = {
    schema: ARCHIVE_SCHEMA,
    ...(o.publicOnly ? { public: true } : {}),
    ...(Object.keys(archive.designs).length ? { designs: archive.designs } : {}),
    entries: refs,
  };
  write(
    join(dir, o.encrypt ? 'index.enc' : 'index.json'),
    o.encrypt ? await encryptJSON(index, await deriveKey(master, 'archive:index'), INDEX_NAME) : JSON.stringify(index),
  );
  rmSync(join(dir, o.encrypt ? 'index.json' : 'index.enc'), { force: true });
  // Only what the index names stays: a deleted or replaced year leaves no file behind.
  const wanted = new Set(refs.map((r) => r.file));
  const sweep = (rel: string) => {
    if (!existsSync(join(dir, rel))) return;
    for (const d of readdirSync(join(dir, rel), { withFileTypes: true })) {
      const child = `${rel}/${d.name}`;
      if (d.isDirectory()) {
        sweep(child);
        if (!readdirSync(join(dir, child)).length) rmSync(join(dir, child), { recursive: true });
      } else if (!wanted.has(child)) rmSync(join(dir, child), { force: true });
    }
  };
  sweep('entries');
}
