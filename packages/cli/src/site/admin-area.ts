import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decryptJSON, encryptJSON, randomKey, type CredentialReport } from '@git-wrapped/core';

/**
 * The administration area of an encrypted instance. `data/admin/<file>.enc` exists for every person with the same size: the one of
 * an administrator holds the key of the shared files and the state of the credentials, and the others are filler no key opens. So
 * neither the content nor the list of files says who administers. The shared files are written once, whoever administers.
 */
export interface AdminKey {
  file: string;
  key: string;
}

/** The size, in UTF-8 bytes as it is encrypted, is rounded up so that a report that grows or shrinks does not stand out. */
const BLOCK = 4096;
const bytes = (value: object): number => Buffer.byteLength(JSON.stringify(value));
const sized = (value: object, length?: number): object => {
  const bare = bytes({ ...value, pad: '' });
  return { ...value, pad: 'x'.repeat((length ?? Math.ceil(bare / BLOCK) * BLOCK) - bare) };
};

async function writeEncrypted(path: string, value: unknown, key: string, name: string): Promise<void> {
  writeFileSync(`${path}.tmp`, await encryptJSON(value, key, name));
  renameSync(`${path}.tmp`, path);
}

export async function writeAdminArea(
  data: string,
  o: {
    admins: readonly AdminKey[];
    /** The files of everybody who is not an administrator. */
    others: readonly string[];
    report?: CredentialReport;
    /** What an open instance publishes in the clear (index and summary) and what only the repository holds (configuration and rules). */
    site: unknown;
    /** The figures of each person, for the previews of the administration. */
    stats: unknown;
  },
): Promise<string> {
  const dir = join(data, 'admin');
  mkdirSync(dir, { recursive: true });
  const dataKey = randomKey();
  const entry = sized({ ...o.report, dataKey });
  const length = bytes(entry);
  for (const { file, key } of o.admins) await writeEncrypted(join(dir, `${file}.enc`), entry, key, `admin/${file}`);
  const real = new Set(o.admins.map((a) => a.file));
  for (const file of o.others)
    if (!real.has(file))
      await writeEncrypted(join(dir, `${file}.enc`), sized({}, length), randomKey(), `admin/${file}`);
  await writeEncrypted(join(dir, 'site.enc'), o.site, dataKey, 'admin/site');
  await writeEncrypted(join(dir, 'stats.enc'), o.stats, dataKey, 'admin/stats');
  return dataKey;
}

/**
 * After a failed build: the copies of the published site get the new state of the credentials, with the keys left by the build
 * that wrote it. Every personal file is rewritten, the fillers with new random content and the same size as the report, so that
 * comparing two moments of the site does not say which ones are of administrators. None is created, and nothing is touched when
 * no key opens any of them.
 */
export async function rewriteAdminReports(data: string, keysFile: string, report: CredentialReport): Promise<void> {
  if (!existsSync(join(data, 'admin')) || !existsSync(keysFile)) return;
  const { people = {}, admins = {} } = JSON.parse(readFileSync(keysFile, 'utf8')) as {
    people?: Record<string, AdminKey>;
    admins?: Record<string, AdminKey>;
  };
  const dir = join(data, 'admin');
  const files = new Set(
    readdirSync(dir)
      .filter((f) => f.endsWith('.enc') && f !== 'site.enc' && f !== 'stats.enc')
      .map((f) => f.slice(0, -4)),
  );
  const real: { file: string; key: string; entry: object }[] = [];
  for (const { file, key } of [...Object.values(people), ...Object.values(admins)]) {
    if (!files.has(file)) continue;
    let dataKey: string | undefined;
    try {
      dataKey = (
        await decryptJSON<{ dataKey?: string }>(readFileSync(join(dir, `${file}.enc`), 'utf8'), key, `admin/${file}`)
      ).dataKey;
    } catch {
      continue;
    }
    real.push({ file, key, entry: sized({ ...report, dataKey }) });
  }
  if (!real.length) return;
  const length = Math.max(...real.map((r) => bytes(r.entry)));
  for (const { file, key, entry } of real) {
    await writeEncrypted(join(dir, `${file}.enc`), entry, key, `admin/${file}`);
    files.delete(file);
  }
  for (const file of files)
    await writeEncrypted(join(dir, `${file}.enc`), sized({}, length), randomKey(), `admin/${file}`);
}

/**
 * The text of a configuration file as the administration may carry it: it names environment variables, never their values.
 * null when something in it looks like a credential: a secret of the environment, or a password written inside an address.
 */
export function shareableText(text: string, secrets: Iterable<string | undefined>): string | null {
  if (/[a-z][a-z0-9+.-]*:\/\/[^\/\s"'@]+:[^\/\s"'@]+@/i.test(text)) return null;
  return [...secrets].some((s) => !!s && s.length >= 8 && text.includes(s)) ? null : text;
}
