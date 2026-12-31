/** Credentials: where they are read from, what is said about them and that their value shows nowhere. */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CredentialFileError,
  credentialValue,
  decryptJSON,
  deploymentOf,
  parseConfig,
  redact,
  secretsFromEnv,
  type CredentialReport,
} from '@git-wrapped/core';
import { noteExpiry, readSecretFile, secretValues, sourceStatuses } from '../../src/access/credentials';
import { buildFromConfig } from '../../src/pipeline';
import { rewriteAdminReports } from '../../src/site/admin-area';

const now = new Date('2026-12-28T10:00:00Z');
const tmp = () => mkdtempSync(join(tmpdir(), 'gw-cred-'));
/** No known token shape: if it does not show it is because it is treated as a secret, not because a pattern recognises it. */
const MARKER = 'marker-credential-7f3a9c2e51';
const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
const YAML =
  'timezone: UTC\nperiod: { year: 2026 }\nsources:\n  - type: gitea\n    host: git.example.com\n    owners: [acme]\n    token_env: ACME_TOKEN\n';

function setup(yaml = YAML): { dir: string; cfg: string; out: string; status: string } {
  const dir = tmp();
  const cfg = join(dir, 'wrapped.yml');
  writeFileSync(cfg, yaml);
  mkdirSync(join(dir, 'published', 'data'), { recursive: true });
  return { dir, cfg, out: join(dir, 'site'), status: join(dir, 'published', 'data', 'credentials.json') };
}
const report = (path: string): CredentialReport => JSON.parse(readFileSync(path, 'utf8')) as CredentialReport;
const everyFile = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? everyFile(p) : [readFileSync(p, 'utf8')];
  });
async function withFetch<T>(fake: (url: string) => Response, run: () => Promise<T>): Promise<T> {
  const real = globalThis.fetch;
  globalThis.fetch = (async (u: string) => fake(String(u))) as typeof fetch;
  try {
    return await run();
  } finally {
    globalThis.fetch = real;
  }
}

describe('NAME and NAME_FILE', () => {
  const dir = tmp();
  const file = join(dir, 'token');
  writeFileSync(file, 'from-file\r\n');
  const empty = join(dir, 'empty');
  writeFileSync(empty, '\n');
  it('the file takes precedence and does not drag the line break', () => {
    expect(credentialValue({ X: 'direct', X_FILE: file }, 'X', readSecretFile)).toBe('from-file');
  });
  it('the unreadable file error has a code and text in both languages', () => {
    const error = new CredentialFileError('ACME_TOKEN');
    expect(error).toMatchObject({ code: 'credential.unreadable', params: { variable: 'ACME_TOKEN' } });
    expect(error.text('es')).toMatch(/No se puede leer el archivo que señala ACME_TOKEN_FILE/);
    expect(error.text('en')).toBe('The file named by ACME_TOKEN_FILE cannot be read: check its permissions.');
  });

  it('an empty or missing file does not count', () => {
    for (const f of [empty, join(dir, 'missing')]) {
      expect(credentialValue({ X: 'direct', X_FILE: f }, 'X', readSecretFile)).toBe('direct');
      expect(credentialValue({ X_FILE: f }, 'X', readSecretFile)).toBeUndefined();
    }
  });
  it('an unreadable file is an error that names the variable and nothing else', () => {
    const read = () => {
      throw Object.assign(new Error(`EACCES: ${MARKER}`), { code: 'EACCES' });
    };
    expect(() => credentialValue({ X: 'direct', X_FILE: '/run/x' }, 'X', read)).toThrow(CredentialFileError);
    expect(() => credentialValue({ X_FILE: '/run/x' }, 'X', read)).toThrow(
      /^The file named by X_FILE cannot be read: check its permissions\.$/,
    );
  });
});

describe('deployment', () => {
  it('GW_DEPLOYMENT says it or it is recognised; nothing else leaves the environment', () => {
    expect(deploymentOf({ GW_DEPLOYMENT: 'compose', GITHUB_ACTIONS: 'true' })).toBe('compose');
    expect(deploymentOf({ GITHUB_ACTIONS: 'true' })).toBe('github-actions');
    expect(deploymentOf({ GITLAB_CI: 'true' })).toBe('gitlab-ci');
    expect(deploymentOf({ KUBERNETES_SERVICE_HOST: '10.0.0.1' })).toBe('kubernetes');
    expect(deploymentOf({ GW_DEPLOYMENT: MARKER })).toBe('manual');
  });
});

describe('state of the credentials', () => {
  const site = (url: string) => (url.includes('/orgs/') ? reply([]) : reply([]));

  it('present: published with the build, with the word of the deployment and without the value', async () => {
    const { dir, cfg, out } = setup();
    const token = join(dir, 'token');
    writeFileSync(token, `${MARKER}\n`);
    const logs: string[] = [];
    await withFetch(site, () =>
      buildFromConfig(cfg, {
        out,
        now,
        env: { ACME_TOKEN_FILE: token, GW_DEPLOYMENT: 'compose' },
        log: (m) => logs.push(m),
      }),
    );
    expect(report(join(out, 'data/credentials.json')).sources).toEqual([
      {
        source: 0,
        type: 'gitea',
        label: 'git.example.com',
        credentials: [{ field: 'token_env', name: 'ACME_TOKEN', state: 'present' }],
      },
    ]);
    expect(JSON.parse(readFileSync(join(out, 'data/config.json'), 'utf8')).deployment).toBe('compose');
    expect([...logs, ...everyFile(out)].join('\n')).not.toContain(MARKER);
  });

  it('missing: the build stops and the report stays in the site that is still published', async () => {
    const { cfg, out, status } = setup();
    await expect(
      withFetch(site, () => buildFromConfig(cfg, { out, now, env: {}, statusFile: status, log: () => {} })),
    ).rejects.toThrow(/ACME_TOKEN/);
    expect(report(status).sources[0]!.credentials).toEqual([
      { field: 'token_env', name: 'ACME_TOKEN', state: 'missing' },
    ]);
    expect(existsSync(out)).toBe(false);
  });

  it('rejected: neither the report, the log nor the printed error carry the value, even if the server returns it', async () => {
    const { cfg, out, status } = setup();
    const env = { ACME_TOKEN: MARKER };
    const logs: string[] = [];
    const error = await withFetch(
      () => reply({ message: `bad token ${MARKER}` }, 401),
      () => buildFromConfig(cfg, { out, now, env, statusFile: status, log: (m) => logs.push(m) }),
    ).catch((e: Error) => e);
    expect(report(status).sources[0]!.credentials[0]!.state).toBe('rejected');
    // This is how the command line prints errors.
    const printed = redact((error as Error).message, secretsFromEnv(env, ['ACME_TOKEN']));
    expect([...logs, printed, readFileSync(status, 'utf8')].join('\n')).not.toContain(MARKER);
  });

  it('an unreadable file stops the build without showing its contents', async () => {
    const { dir, cfg, out, status } = setup();
    await expect(
      buildFromConfig(cfg, { out, now, env: { ACME_TOKEN_FILE: dir }, statusFile: status, log: () => {} }),
    ).rejects.toThrow(/ACME_TOKEN_FILE/);
    expect(report(status).sources[0]!.credentials[0]!.state).toBe('missing');
  });

  it('an encrypted site does not name the organisations', () => {
    const cfg = parseConfig(`encrypt: true\n${YAML}`);
    expect(sourceStatuses(cfg, {})[0]).not.toHaveProperty('label');
  });

  it('warns about the expiry the provider says', async () => {
    const { cfg, out } = setup('timezone: UTC\nperiod: { year: 2026 }\nsources:\n  - type: github\n    org: acme\n');
    const fake = (url: string) =>
      url.includes('/graphql')
        ? reply({ data: {} })
        : reply([], 200, { 'github-authentication-token-expiration': '2027-01-03 10:00:00 UTC' });
    await withFetch(fake, () => buildFromConfig(cfg, { out, now, env: { GITHUB_TOKEN: MARKER }, log: () => {} }));
    expect(report(join(out, 'data/credentials.json')).sources[0]!.credentials[0]).toMatchObject({
      state: 'expiring',
      expires: '2027-01-03',
    });
    const far = sourceStatuses(parseConfig(YAML), { ACME_TOKEN: MARKER })[0]!;
    noteExpiry(far, '2027-06-01', now);
    expect(far.credentials[0]).toMatchObject({ state: 'present', expires: '2027-06-01' });
  });

  it('the token the Action makes with the App counts as of the App', () => {
    const cfg = parseConfig('sources:\n  - type: github\n    org: acme\n');
    expect(sourceStatuses(cfg, { GITHUB_TOKEN: MARKER, GW_APP_TOKEN: MARKER })[0]!.credentials[0]!.state).toBe('app');
    expect(sourceStatuses(cfg, { GITHUB_TOKEN: MARKER, GW_APP_TOKEN: '' })[0]!.credentials[0]!.state).toBe('present');
  });

  it('with the GitHub App and without token, the source says so', () => {
    const cfg = parseConfig('sources:\n  - type: github\n    org: acme\n');
    expect(sourceStatuses(cfg, { GITHUB_APP_ID: '1' })[0]!.credentials[0]!.state).toBe('app');
  });
});

describe('messages', () => {
  it('neither do they repeat those of the database or the App key, whether given by variable or file', () => {
    const dir = tmp();
    const file = (name: string, value: string) => {
      const p = join(dir, name);
      writeFileSync(p, `${value}\n`);
      return p;
    };
    const env = {
      DB_URL_FILE: file('url', `postgresql://reader:url%40${MARKER}@db.example.com/wrapped`),
      DB_PASSWORD_FILE: file('password', `password-${MARKER}`),
      DB_USER: `user-${MARKER}`,
      GITHUB_APP_PRIVATE_KEY_FILE: file('key', `key-${MARKER}`),
      ACME_TOKEN_FILE: file('token', `token-${MARKER}`),
    };
    const cfg = parseConfig(
      `${YAML}analytics:\n  instance: acme\n  url_env: DB_URL\n  user_env: DB_USER\n  password_env: DB_PASSWORD\n`,
    );
    const message = [
      env.DB_USER,
      `url@${MARKER}`,
      `url%40${MARKER}`,
      `password-${MARKER}`,
      `key-${MARKER}`,
      `token-${MARKER}`,
    ].join(' | ');
    expect(redact(message, secretValues(cfg, env))).not.toContain(MARKER);
  });
});

describe('encrypted instance', () => {
  const MASTER = 'm'.repeat(43);
  const ENCRYPTED = `encrypt: true\npeople_mode: list\n${YAML}people:\n  - { id: ana, name: Ana, accounts: [{ platform: gitea, host: git.example.com, login: ana, id: "7" }] }\n  - { id: bea, name: Bea, accounts: [{ platform: gitea, host: git.example.com, login: bea, id: "8" }] }\nadmins: [git.example.com/ana]\n`;
  const date = '2026-03-02T10:00:00Z';
  const commit = (login: string) => ({
    sha: login.repeat(14).slice(0, 40),
    commit: { message: 'feat: x', author: { name: login, email: `${login}@example.com`, date }, committer: { date } },
    author: { login },
    stats: { additions: 1, deletions: 0 },
    files: [{ filename: 'a.ts' }],
  });
  const gitea = (url: string) =>
    url.includes('/orgs/')
      ? reply([
          {
            name: 'app',
            full_name: 'acme/app',
            owner: { login: 'acme' },
            private: false,
            archived: false,
            fork: false,
            has_issues: false,
            has_pull_requests: false,
          },
        ])
      : url.includes('/commits')
        ? reply([commit('ana'), commit('bea')])
        : reply([]);

  async function built() {
    const s = setup(ENCRYPTED);
    const keysOut = join(s.dir, 'keys', 'keys.json');
    const published = join(s.dir, 'published');
    await withFetch(gitea, () =>
      buildFromConfig(s.cfg, {
        out: published,
        now,
        keysOut,
        env: { ACME_TOKEN: MARKER, WRAPPED_MASTER_KEY: MASTER },
        log: () => {},
      }),
    );
    const keys = (
      JSON.parse(readFileSync(keysOut, 'utf8')) as { people: Record<string, { file: string; key: string }> }
    ).people;
    const read = async (who: { file: string; key: string }, of = who.file) =>
      decryptJSON<CredentialReport>(
        readFileSync(join(published, 'data/admin', `${of}.enc`), 'utf8'),
        who.key,
        `admin/${of}`,
      );
    return { ...s, keysOut, published, keys, read };
  }

  it('does not publish the report in clear: only an administrator can open it', async () => {
    const { published, keys, read } = await built();
    expect(existsSync(join(published, 'data/credentials.json'))).toBe(false);
    // One file per person, all of the same size: the listing does not say which is the administrator's.
    const own = [keys.ana!.file, keys.bea!.file].map((f) => `${f}.enc`);
    expect(readdirSync(join(published, 'data/admin')).sort()).toEqual([...own, 'site.enc', 'stats.enc'].sort());
    expect(new Set(own.map((f) => readFileSync(join(published, 'data/admin', f), 'utf8').length)).size).toBe(1);
    expect((await read(keys.ana!)).sources[0]!.credentials[0]).toMatchObject({ name: 'ACME_TOKEN', state: 'present' });
    await expect(read(keys.bea!, keys.ana!.file)).rejects.toThrow();
    await expect(read(keys.bea!)).rejects.toThrow();
    expect(everyFile(published).join('\n')).not.toContain('ACME_TOKEN');
  });

  it('every file of the administration has the same size, also with a report that is not ASCII and after a failed build', async () => {
    // Messages with typographic quotes and accents take more bytes than characters.
    const { cfg, out, published, keysOut, keys } = await built();
    const names = [keys.ana!.file, keys.bea!.file].map((f) => `${f}.enc`);
    const dir = join(published, 'data/admin');
    const sizes = () => names.map((f) => statSync(join(dir, f)).size);
    const texts = () => names.map((f) => readFileSync(join(dir, f), 'utf8'));
    const report = {
      generatedAt: now.toISOString(),
      sources: [{ id: 'gitea', note: '“Ñandú” — acción é'.repeat(400), credentials: [] }],
    } as unknown as CredentialReport;
    const before = texts();
    await rewriteAdminReports(join(published, 'data'), keysOut, report);
    expect(new Set(sizes()).size).toBe(1);
    // It needs more than one block, and the filler grows with it.
    expect(sizes()[0]).toBeGreaterThan(before[0]!.length);
    texts().forEach((t, i) => expect(t).not.toBe(before[i]));
    const again = texts();
    await expect(
      withFetch(gitea, () =>
        buildFromConfig(cfg, {
          out,
          now,
          keysOut,
          statusFile: join(published, 'data/credentials.json'),
          env: { WRAPPED_MASTER_KEY: MASTER },
          log: () => {},
        }),
      ),
    ).rejects.toThrow(/ACME_TOKEN/);
    expect(new Set(sizes()).size).toBe(1);
    texts().forEach((t, i) => expect(t).not.toBe(again[i]));
  });

  it('a failed build with keys that open nothing leaves the administration as it was', async () => {
    const { published, keys } = await built();
    const dir = join(published, 'data/admin');
    const stale = join(published, 'stale.json');
    writeFileSync(stale, JSON.stringify({ people: { ana: { file: keys.ana!.file, key: 'x'.repeat(43) } } }));
    const before = everyFile(dir);
    await rewriteAdminReports(join(published, 'data'), stale, { sources: [] } as unknown as CredentialReport);
    expect(everyFile(dir)).toEqual(before);
  });

  it('the role belongs to the account written in admins: only the entry of the Wrapped that account opens can be read', async () => {
    // Bea has two accounts and “admins” names the one of a server where Ana is not: the other account of Bea gives the role to nobody else.
    const yaml = ENCRYPTED.replace(
      'accounts: [{ platform: gitea, host: git.example.com, login: bea, id: "8" }]',
      'accounts: [{ platform: gitea, host: git.example.com, login: bea, id: "8" }, { platform: gitlab, host: gitlab.com, login: bea, id: "9" }]',
    ).replace('admins: [git.example.com/ana]', 'admins: [gitlab.com/bea]');
    const s = setup(yaml);
    const keysOut = join(s.dir, 'keys', 'keys.json');
    const published = join(s.dir, 'published');
    await withFetch(gitea, () =>
      buildFromConfig(s.cfg, {
        out: published,
        now,
        keysOut,
        env: { ACME_TOKEN: MARKER, WRAPPED_MASTER_KEY: MASTER },
        log: () => {},
      }),
    );
    const { people } = JSON.parse(readFileSync(keysOut, 'utf8')) as {
      people: Record<string, { file: string; key: string }>;
    };
    const map = JSON.parse(readFileSync(join(s.dir, 'keys', 'worker-accounts.json'), 'utf8')) as Record<
      string,
      { file?: string; admin: boolean }
    >;
    expect(map['gitea:git.example.com:bea']).toMatchObject({ file: people.bea!.file, admin: false });
    expect(map['gitlab:gitlab.com:bea']).toMatchObject({ file: people.bea!.file, admin: true });
    const open = (who: { file: string; key: string }) =>
      decryptJSON(readFileSync(join(published, 'data/admin', `${who.file}.enc`), 'utf8'), who.key, `admin/${who.file}`);
    await expect(open(people.bea!)).resolves.toHaveProperty('dataKey');
    await expect(open(people.ana!)).rejects.toThrow();
  });

  it('a failed build redoes the encrypted copy; without the master key it writes nothing', async () => {
    const { cfg, out, published, keysOut, keys, read } = await built();
    const statusFile = join(published, 'data/credentials.json');
    const file = join(published, 'data/admin', `${keys.ana!.file}.enc`);
    const before = readFileSync(file, 'utf8');
    await expect(
      buildFromConfig(cfg, { out, now, keysOut, statusFile, env: {}, requireMasterKey: true, log: () => {} }),
    ).rejects.toThrow(/WRAPPED_MASTER_KEY/);
    await expect(
      withFetch(gitea, () => buildFromConfig(cfg, { out, now, keysOut, statusFile, env: {}, log: () => {} })),
    ).rejects.toThrow(/ACME_TOKEN/);
    expect(readFileSync(file, 'utf8')).toBe(before);
    await expect(
      withFetch(gitea, () =>
        buildFromConfig(cfg, { out, now, keysOut, statusFile, env: { WRAPPED_MASTER_KEY: MASTER }, log: () => {} }),
      ),
    ).rejects.toThrow(/ACME_TOKEN/);
    expect((await read(keys.ana!)).sources[0]!.credentials[0]!.state).toBe('missing');
    // The key of the shared files survives the rewrite.
    const { dataKey } = (await read(keys.ana!)) as CredentialReport & { dataKey: string };
    await expect(
      decryptJSON(readFileSync(join(published, 'data/admin/site.enc'), 'utf8'), dataKey, 'admin/site'),
    ).resolves.toHaveProperty('index');
    expect(existsSync(statusFile)).toBe(false);
  });
});
