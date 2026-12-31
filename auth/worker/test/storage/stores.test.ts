import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { pullStore, readEffective } from '../../../../packages/cli/src/settings-store';
import { revisionStore } from '../../src/storage/revision-store';
import type { Row } from '../../src/storage/store.types';
import { createAuthServer } from '../../src/container/create-server';
import { forgetTokens, githubStore } from '../../src/storage/github-store';
import type { SettingsFiles } from '../../src/storage/store.types';
import { localLog } from '../../src/storage/local-log';
import { configuredStore } from '../../src/storage/configured-store';
import { PKCS8, fakeRepository, strictFetch } from '../github-fake';
import { FIRST, envelope, storeContract } from '../store-contract';

const made: string[] = [];
const folder = () => {
  const d = mkdtempSync(join(tmpdir(), 'gw-store-'));
  made.push(d);
  return d;
};
afterAll(() => {
  for (const d of made) rmSync(d, { recursive: true, force: true });
});
afterEach(() => {
  forgetTokens();
  vi.restoreAllMocks();
});

/** As “git-wrapped settings export” leaves an empty folder. */
function seeded(first: SettingsFiles | null): string {
  const dir = folder();
  if (first) writeFileSync(join(dir, 'settings.yml'), first.settings);
  if (first?.rules) writeFileSync(join(dir, 'rules.yml'), first.rules);
  return dir;
}

storeContract('a folder', async (first) => revisionStore(localLog(seeded(first))));
storeContract('a repository of GitHub', async (first) => {
  const repo = fakeRepository(first ? { 'config/settings.yml': first.settings } : {});
  const f = strictFetch((input, init) => repo.handle(new URL(String(input)), init));
  return githubStore({ repository: 'team/settings', appId: '1', privateKey: PKCS8, fetch: f as typeof fetch });
});

const save = async (dir: string, settings: string, rules: string | null = null) => {
  const store = revisionStore(localLog(dir));
  const current = (await store.read())!;
  return store.write(current.version, { settings, rules }, 'Settings: title');
};
const mode = (path: string) => (statSync(path).mode & 0o7777).toString(8);

describe('the folder of a local store', () => {
  it('shows the newest settings as the files a build reads, rules included only when there are', async () => {
    const dir = seeded(FIRST);
    await save(dir, 'title: Two\n', 'badges: []\n');
    expect(readFileSync(join(dir, 'settings.yml'), 'utf8')).toBe('title: Two\n');
    expect(readFileSync(join(dir, 'rules.yml'), 'utf8')).toBe('badges: []\n');
    await save(dir, 'title: Three\n');
    expect(() => readFileSync(join(dir, 'rules.yml'))).toThrow(/ENOENT/);
    expect(readlinkSync(join(dir, 'current'))).toBe('history/000000003');

    const config = join(folder(), 'wrapped.yml');
    writeFileSync(config, `title: Base\nsources: []\nsettings: { dir: ${dir} }\n`);
    expect(() => readEffective(config, {})).toThrow(/outside/);
    expect(readEffective(config, { SETTINGS_DIR: dir }).config.title).toBe('Three');
  });
  it('keeps the files of a revision from whoever is not of its group', async () => {
    const dir = seeded(FIRST);
    await save(dir, 'title: Two\n');
    expect(mode(join(dir, 'history'))).toBe('2770');
    expect(mode(join(dir, 'history/000000002'))).toBe('2750');
    for (const file of readdirSync(join(dir, 'history/000000002')))
      expect(mode(join(dir, 'history/000000002', file)), file).toBe('640');
  });
  it('removes a replaced or removed credential for good and lets its group read the rest', async () => {
    const dir = seeded(FIRST);
    const store = revisionStore(localLog(dir));
    await store.putCredential(envelope('A_TOKEN', 'old-ciphertext'), 'x');
    await store.putCredential(envelope('A_TOKEN', 'new-ciphertext'), 'x');
    expect(readdirSync(join(dir, 'credentials'))).toEqual(['A_TOKEN.json']);
    expect(readFileSync(join(dir, 'credentials/A_TOKEN.json'), 'utf8')).not.toContain('old-ciphertext');
    expect([mode(join(dir, 'credentials')), mode(join(dir, 'credentials/A_TOKEN.json'))]).toEqual(['2770', '640']);
    await store.removeCredential('A_TOKEN', 'x');
    expect(readdirSync(join(dir, 'credentials'))).toEqual([]);
  });
  it('stays on the earlier settings, whole, after a save cut half way, and finishes one that was only not linked', async () => {
    const dir = seeded(FIRST);
    await save(dir, 'title: Two\n');
    // Cut before the revision was in place.
    mkdirSync(join(dir, 'history/.new-abc'));
    writeFileSync(join(dir, 'history/.new-abc/settings.yml'), 'title: Half\n');
    expect((await revisionStore(localLog(dir)).read())?.settings).toBe('title: Two\n');
    // Cut after it: “current” still says the first one.
    unlinkSync(join(dir, 'current'));
    symlinkSync('history/000000001', join(dir, 'current'));
    expect((await revisionStore(localLog(dir)).read())?.settings).toBe('title: Two\n');
    expect(readFileSync(join(dir, 'settings.yml'), 'utf8')).toBe('title: Two\n');
  });
  it('a failure of the file system names the step, never a path', async () => {
    const dir = folder();
    writeFileSync(join(dir, 'history'), 'not a folder');
    await expect(revisionStore(localLog(dir)).read()).rejects.toThrow(/^settings store: reading failed \(ENOTDIR\)$/);
    await expect(revisionStore(localLog(dir)).read()).rejects.toMatchObject({ step: 'read' });
  });
});

describe('one store only', () => {
  const database = 'postgresql://wrapped:s3cret@localhost/wrapped';
  it('none, or the repository alone, leaves the service to itself', () => {
    expect(configuredStore({}, undefined)).toBeUndefined();
    expect(configuredStore({ SETTINGS_DIR: '', SETTINGS_DATABASE_URL: '' }, 'team/settings')).toBeUndefined();
    expect(configuredStore({ SETTINGS_DIR: folder() }, undefined)).toBeDefined();
    expect(configuredStore({ SETTINGS_DATABASE_URL: database }, undefined)).toBeDefined();
  });
  it('two stop the start, naming the variables and never the address', () => {
    for (const [env, repository] of [
      [{ SETTINGS_DIR: '/s' }, 'team/settings'],
      [{ SETTINGS_DATABASE_URL: database }, 'team/settings'],
      [{ SETTINGS_DIR: '/s', SETTINGS_DATABASE_URL: database }, undefined],
    ] as const) {
      expect(() => configuredStore(env, repository)).toThrow(/^Only one place(?!.*s3cret).*SETTINGS_/);
    }
  });
  it('reads the address from a file, demands encryption away from this machine and repeats no address', () => {
    const file = join(folder(), 'url');
    writeFileSync(file, `${database}\n`);
    expect(configuredStore({ SETTINGS_DATABASE_URL_FILE: file }, undefined)).toBeDefined();
    for (const url of [
      'redis://:s3cret@db/x',
      'mysql://wrapped:s3cret@db/wrapped?ssl=false',
      'postgresql://wrapped:s3cret@db',
    ]) {
      expect(() => configuredStore({ SETTINGS_DATABASE_URL: url }, undefined), url).toThrow(/^(?!.*s3cret)/);
    }
  });
});

describe('the service with a store of its own', () => {
  it('saves what the administration sends and refuses the version that was replaced', async () => {
    const dir = seeded(FIRST);
    const accounts = JSON.stringify({ 'github:ana': { admin: true, id: '5' } });
    const f = vi.fn(
      async () => new Response(JSON.stringify({ app: { client_id: 'Iv1' }, user: { login: 'Ana', id: 5 } })),
    );
    const server = createAuthServer(
      { ALLOWED_ORIGINS: 'https://w.example', GITHUB_CLIENT_ID: 'Iv1', GITHUB_CLIENT_SECRET: 's', ACCOUNTS: accounts },
      { fetch: f as unknown as typeof fetch, store: revisionStore(localLog(dir)) },
    );
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const call = async (path: string, body: unknown = {}) => {
      const r = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, {
        method: 'POST',
        headers: { Origin: 'https://w.example', Authorization: 'Bearer t', 'X-Provider': 'github' },
        body: JSON.stringify(body),
      });
      return { status: r.status, body: (await r.json()) as Record<string, any> };
    };
    try {
      const { version } = (await call('/admin/read')).body;
      const ops = [{ k: 'set', file: 'config', key: 'title', value: 'Saved' }];
      expect((await call('/admin/settings', { version, ops })).status).toBe(200);
      expect(readFileSync(join(dir, 'settings.yml'), 'utf8')).toContain('title: Saved');
      expect((await call('/admin/settings', { version, ops })).status).toBe(409);
      const { entries } = (await call('/admin/history')).body;
      expect(entries.map((e: { message: string }) => e.message)).toEqual([
        'Settings: title (by github:ana)',
        'Settings: first settings',
      ]);
      const latest = (await call('/admin/read')).body.version as string;
      expect((await call('/admin/restore', { version: latest, id: entries[1].id })).status).toBe(200);
      expect(readFileSync(join(dir, 'settings.yml'), 'utf8')).toBe(FIRST.settings);
    } finally {
      server.close();
    }
  });
});

describe('settings pull', () => {
  const memory = () => {
    const rows: Row[] = [];
    const db = {
      secrets: ['s3cret-password'],
      create: async () => {},
      latest: async () => rows.at(-1) ?? null,
      at: async (n: number) => rows[n - 1] ?? null,
      append: async (r: Row) => (rows[r.revision - 1] ? false : (rows.push(r), true)),
      list: async () => [],
      credentials: async () => [...saved.values()],
    };
    const saved = new Map<string, ReturnType<typeof envelope>>();
    const load = async () => ({
      settingsDatabase: () => db,
      safeMessage: (e: Error) => e.message.replaceAll('s3cret-password', '***'),
    });
    return { rows, db, saved, o: { load: load as never, log: () => {} } };
  };
  it('writes the first settings from the configuration once and brings the newest into a folder', async () => {
    const { rows, o } = memory();
    const base = folder();
    writeFileSync(join(base, 'rules.yml'), 'badges: []\n');
    writeFileSync(join(base, 'wrapped.yml'), 'title: Team\nsources: []\nrules: rules.yml\n');
    const config = join(base, 'wrapped.yml');
    const out = join(folder(), 'out');
    await expect(pullStore(out, o)).rejects.toThrow(/--config/);
    const cwd = vi.spyOn(process, 'cwd').mockReturnValue(base);
    await pullStore(out, { ...o, config });
    await pullStore(out, { ...o, config });
    cwd.mockRestore();
    expect(rows).toHaveLength(1);
    expect(readFileSync(join(out, 'settings.yml'), 'utf8')).toBe('title: Team\n');
    expect(readFileSync(join(out, 'rules.yml'), 'utf8')).toBe('badges: []\n');
    rows.push({ revision: 2, date: '', message: '', settings: 'title: Two\n', rules: null });
    await pullStore(out, o);
    expect(readdirSync(out)).toEqual(['settings.yml']);
  });
  it('carries the credentials, still sealed, and drops the removed ones', async () => {
    const { rows, saved, o } = memory();
    rows.push({ revision: 1, date: '', message: '', settings: 'title: Team\n', rules: null });
    const out = join(folder(), 'out');
    saved.set('A_TOKEN', envelope('A_TOKEN')).set('B_TOKEN', envelope('B_TOKEN'));
    await pullStore(out, o);
    expect(readdirSync(join(out, 'credentials')).sort()).toEqual(['A_TOKEN.json', 'B_TOKEN.json']);
    expect(JSON.parse(readFileSync(join(out, 'credentials/A_TOKEN.json'), 'utf8'))).toEqual(envelope('A_TOKEN'));
    saved.clear();
    await pullStore(out, o);
    expect(readdirSync(join(out, 'credentials'))).toEqual([]);
  });
  it('a failure of the database carries no password', async () => {
    const { db, o } = memory();
    db.latest = async () => {
      throw new Error('password s3cret-password refused');
    };
    await expect(pullStore(folder(), o)).rejects.toThrow('The database of the settings failed: password *** refused');
  });
});
