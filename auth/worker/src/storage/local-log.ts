/**
 * Settings kept in a folder of a volume (container service only):
 *   history/000000001/   settings.yml, rules.yml and revision.json of each save, never changed afterwards
 *   current              link to the newest revision
 *   settings.yml, rules.yml   links through “current”: what a build reads
 *   credentials/<NAME>.json   the sealed credentials, outside the revisions: a replaced or removed one is gone
 * A revision is written aside and renamed into place, and “current” moves in one rename: a failure half way leaves the earlier
 * settings, whole. No name in the folder comes from a request.
 */
import { chmod, lstat, mkdir, mkdtemp, open, readFile, readdir, readlink, rename, rm, symlink } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { join, resolve } from 'node:path';
import { CREDENTIALS_FOLDER, parseSealed, type SealedCredential } from '../../../../packages/core/src/sealed';
import type { RevisionLog, Row } from './store.types';

const SETTINGS = 'settings.yml';
const RULES = 'rules.yml';
const META = 'revision.json';
/** The group reads (the build runs as another user) and nobody else; new files and folders take the group of the folder. */
const DIR_MODE = 0o2770;
const REVISION_MODE = 0o2750;
const FILE_MODE = 0o640;

const code = (e: unknown): string | undefined => (e as { code?: string }).code;
const missing =
  <T>(value: T) =>
  (e: unknown): T => {
    if (code(e) === 'ENOENT') return value;
    throw e;
  };
const name = (revision: number): string => String(revision).padStart(9, '0');

async function writeSynced(path: string, text: string): Promise<void> {
  const file = await open(path, 'wx', FILE_MODE);
  try {
    await file.writeFile(text);
    // Whatever the umask of the process says.
    await file.chmod(FILE_MODE);
    await file.sync();
  } finally {
    await file.close();
  }
}
async function syncFolder(path: string): Promise<void> {
  const folder = await open(path, 'r');
  try {
    await folder.sync();
  } finally {
    await folder.close();
  }
}

export function localLog(dir: string): RevisionLog {
  const root = resolve(dir);
  const history = join(root, 'history');

  const numbers = async (): Promise<number[]> =>
    (await readdir(history).catch(missing<string[]>([])))
      .filter((n) => /^\d{9}$/.test(n))
      .map(Number)
      .sort((a, b) => b - a);

  async function at(revision: number): Promise<Row | null> {
    const folder = join(history, name(revision));
    const meta = await readFile(join(folder, META), 'utf8').catch(missing(null));
    if (meta === null) return null;
    const { date, message } = JSON.parse(meta) as { date: string; message: string };
    const [settings, rules] = await Promise.all([
      readFile(join(folder, SETTINGS), 'utf8'),
      readFile(join(folder, RULES), 'utf8').catch(missing(null)),
    ]);
    return { revision, date, message, settings, rules };
  }

  /** Replaces whatever is at `path` with a link, in one step. */
  async function link(path: string, target: string): Promise<void> {
    if ((await readlink(path).catch(() => null)) === target) return;
    const aside = join(root, `.link-${randomBytes(8).toString('hex')}`);
    await symlink(target, aside);
    try {
      await rename(aside, path);
    } catch (e) {
      await rm(aside, { force: true });
      throw e;
    }
  }

  /** Puts the newest revision in use; again if another save arrived meanwhile. */
  async function point(): Promise<void> {
    for (let newest = (await numbers())[0]; newest !== undefined;) {
      await link(join(root, 'current'), `history/${name(newest)}`);
      await link(join(root, SETTINGS), `current/${SETTINGS}`);
      await link(join(root, RULES), `current/${RULES}`);
      const now = (await numbers())[0];
      if (now === newest) return;
      newest = now;
    }
  }

  async function append(row: Row): Promise<boolean> {
    if (
      await mkdir(history).then(
        () => true,
        (e) => {
          if (code(e) === 'EEXIST') return false;
          throw e;
        },
      )
    )
      await chmod(history, DIR_MODE);
    const aside = await mkdtemp(join(history, '.new-'));
    try {
      await writeSynced(join(aside, SETTINGS), row.settings);
      if (row.rules !== null) await writeSynced(join(aside, RULES), row.rules);
      await writeSynced(join(aside, META), JSON.stringify({ date: row.date, message: row.message }));
      await chmod(aside, REVISION_MODE);
      await syncFolder(aside);
      // A folder cannot be renamed over one with files: of two writers of the same number, only one succeeds.
      await rename(aside, join(history, name(row.revision)));
    } catch (e) {
      await rm(aside, { recursive: true, force: true });
      if (code(e) === 'EEXIST' || code(e) === 'ENOTEMPTY') return false;
      throw e;
    }
    await syncFolder(history);
    await point();
    return true;
  }

  /** The files that `git-wrapped settings export` writes into an empty folder are the first revision. */
  async function adopt(): Promise<void> {
    const first = await lstat(join(root, SETTINGS)).catch(missing(null));
    if (!first?.isFile()) return;
    const [settings, rules] = await Promise.all([
      readFile(join(root, SETTINGS), 'utf8'),
      readFile(join(root, RULES), 'utf8').catch(missing(null)),
    ]);
    await append({
      revision: 1,
      date: first.mtime.toISOString(),
      message: 'Settings: first settings',
      settings,
      rules,
    });
  }

  const credentials = join(root, CREDENTIALS_FOLDER);

  return {
    async credentials() {
      const out: SealedCredential[] = [];
      for (const file of (await readdir(credentials).catch(missing<string[]>([]))).sort()) {
        const of = /^([A-Za-z_][A-Za-z0-9_]*)\.json$/.exec(file)?.[1];
        if (!of) continue;
        const text = await readFile(join(credentials, file), 'utf8').catch(missing(null));
        const sealed = text === null ? undefined : parseSealed(text, of);
        if (sealed) out.push(sealed);
      }
      return out;
    },
    async putCredential(sealed) {
      if (
        await mkdir(credentials).then(
          () => true,
          (e) => {
            if (code(e) === 'EEXIST') return false;
            throw e;
          },
        )
      )
        await chmod(credentials, DIR_MODE);
      // Written aside and renamed over: a build never reads half of one.
      const aside = join(credentials, `.new-${randomBytes(8).toString('hex')}`);
      try {
        await writeSynced(aside, `${JSON.stringify(sealed)}\n`);
        await rename(aside, join(credentials, `${sealed.name}.json`));
      } catch (e) {
        await rm(aside, { force: true });
        throw e;
      }
      await syncFolder(credentials);
    },
    async removeCredential(name) {
      await rm(join(credentials, `${name}.json`), { force: true });
      await syncFolder(credentials).catch(missing(undefined));
    },
    async latest() {
      if (!(await numbers()).length) await adopt();
      // After a failure between a save and its links, they are put right here.
      await point();
      const newest = (await numbers())[0];
      return newest === undefined ? null : at(newest);
    },
    at,
    append,
    async list(limit) {
      const rows: Row[] = [];
      for (const n of (await numbers()).slice(0, limit)) {
        const row = await at(n);
        if (row) rows.push(row);
      }
      return rows;
    },
  };
}
