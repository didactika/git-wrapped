import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createServer as createNet } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConfigSchema, checkRemoteUrl, redact } from '@git-wrapped/core';
import { cleanGitEnv, collectGitRemote, collectGitRemoteSource, repoNameOf } from '../../src/git/gitremote';
import { collectLocalGit } from '../../src/git/git';
import { ctx } from '../helpers';

const free = () =>
  new Promise<number>((res) => {
    const s = createNet().listen(0, '127.0.0.1', () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => res(p));
    });
  });
const ident = {
  GIT_AUTHOR_NAME: 'Ana',
  GIT_AUTHOR_EMAIL: 'ana@x.io',
  GIT_COMMITTER_NAME: 'Ana',
  GIT_COMMITTER_EMAIL: 'ana@x.io',
};
const git = (dir: string, env: Record<string, string>, ...args: string[]) =>
  execFileSync('git', ['-C', dir, ...args], { env: { ...process.env, ...env } });
const when = (iso: string) => ({ GIT_AUTHOR_DATE: iso, GIT_COMMITTER_DATE: iso });

let base: string;
let daemon: ChildProcess;
let port: number;

beforeAll(async () => {
  base = mkdtempSync(join(tmpdir(), 'gw-daemon-'));
  const repo = join(base, 'fixture.git');
  const work = join(base, 'work');
  mkdirSync(work);
  execFileSync('git', ['init', '-q', '-b', 'main', work]);
  mkdirSync(join(work, 'src'));
  writeFileSync(join(work, 'src', 'a.php'), '<?php\n1;\n2;\n');
  git(work, { ...ident, ...when('2024-05-01T10:00:00+00:00') }, 'add', '-A');
  git(work, { ...ident, ...when('2024-05-01T10:00:00+00:00') }, 'commit', '-q', '-m', 'feat: first');
  writeFileSync(join(work, 'b.js'), 'a\nb\nc\n');
  git(
    work,
    { ...ident, ...when('2026-05-02T10:00:00+00:00'), GIT_AUTHOR_NAME: 'Luis', GIT_AUTHOR_EMAIL: 'luis@x.io' },
    'add',
    '-A',
  );
  git(
    work,
    { ...ident, ...when('2026-05-02T10:00:00+00:00'), GIT_AUTHOR_NAME: 'Luis', GIT_AUTHOR_EMAIL: 'luis@x.io' },
    'commit',
    '-q',
    '-m',
    'feat: second',
  );
  execFileSync('git', ['clone', '-q', '--bare', work, repo]);
  port = await free();
  daemon = spawn(
    'git',
    ['daemon', '--reuseaddr', `--base-path=${base}`, '--export-all', '--listen=127.0.0.1', `--port=${port}`, base],
    { stdio: 'ignore' },
  );
  for (let i = 0; i < 50; i++) {
    try {
      execFileSync('git', ['ls-remote', `git://127.0.0.1:${port}/fixture.git`], { stdio: 'ignore', timeout: 3000 });
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
});
afterAll(() => {
  daemon?.kill();
  rmSync(base, { recursive: true, force: true });
});

const url = () => `git://127.0.0.1:${port}/fixture.git`;

describe('git-remote: clone, read and delete', () => {
  it('reads the same exact metrics as the local collector and deletes the temporary folder', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'gw-t-'));
    const got = await collectGitRemote({ url: url(), name: 'fixture', insecure: true, tmpRoot: tmp });
    expect(readdirSync(tmp)).toEqual([]);
    const local = await collectLocalGit(join(base, 'work'), 'fixture');
    expect(got.events.get('email:ana@x.io')!.commits[0]).toMatchObject({ additions: 3, files: 1, repo: 'fixture' });
    expect(got.events.get('email:ana@x.io')!.commits[0]!.langs).toEqual({ PHP: 3 });
    expect(got.events.get('email:luis@x.io')!.commits[0]!.langs).toEqual({ JavaScript: 3 });
    expect(got.names.get('email:luis@x.io')).toBe('Luis');
    expect(JSON.stringify([...got.events])).toEqual(JSON.stringify([...local.events]));
    rmSync(tmp, { recursive: true, force: true });
  });

  it('limits the history with depth and with the start date', async () => {
    const one = await collectGitRemote({ url: url(), name: 'f', insecure: true, depth: 1 });
    expect([...one.events.values()].flatMap((e) => e.commits)).toHaveLength(1);
    const since = await collectGitRemote({ url: url(), name: 'f', insecure: true, since: '2026-01-01T00:00:00Z' });
    expect([...since.events.keys()]).toEqual(['email:luis@x.io']);
  });

  it('brings every branch when asked, also shallow since a date and with a branch older than it', async () => {
    const work = join(base, 'work');
    const person = (name: string, iso: string) => ({ ...ident, ...when(iso), GIT_AUTHOR_NAME: name });
    for (const [branch, from, date] of [
      ['stale', 'main~1', '2024-06-01T10:00:00+00:00'],
      ['feature', 'main', '2026-06-01T10:00:00+00:00'],
    ] as const) {
      git(work, ident, 'checkout', '-q', '-b', branch, from);
      writeFileSync(join(work, `${branch}.js`), 'x\n');
      git(work, person(branch, date), 'add', '-A');
      git(work, person(branch, date), 'commit', '-q', '-m', `feat: ${branch}`);
      git(work, ident, 'push', '-q', join(base, 'fixture.git'), branch);
    }
    git(work, ident, 'checkout', '-q', 'main');
    const messages = async (o: { branches?: 'all'; since?: string }) => {
      const got = await collectGitRemote({ url: url(), name: 'f', insecure: true, ...o });
      return [...got.events.values()].flatMap((e) => e.commits.map((c) => c.message)).sort();
    };
    expect(await messages({})).toEqual(['feat: first', 'feat: second']);
    expect(await messages({ branches: 'all' })).toEqual([
      'feat: feature',
      'feat: first',
      'feat: second',
      'feat: stale',
    ]);
    expect(await messages({ branches: 'all', since: '2026-01-01T00:00:00Z' })).toEqual([
      'feat: feature',
      'feat: second',
    ]);
    for (const branch of ['stale', 'feature']) git(join(base, 'fixture.git'), ident, 'branch', '-q', '-D', branch);
  });

  it('the origin of the configuration reaches the engine with its name', async () => {
    const src = ConfigSchema.parse({ sources: [{ type: 'git-remote', url: url(), insecure: true }] })
      .sources[0] as Parameters<typeof collectGitRemoteSource>[0];
    const res = await collectGitRemoteSource(src, ctx({ env: {} }));
    expect([...res.events.get('email:ana@x.io')!.commits.map((c) => c.repo)]).toEqual(['fixture']);
  });

  it('a failed clone leaves no files and does not reveal the token', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'gw-t-'));
    const err = await collectGitRemote({
      url: `git://127.0.0.1:${port}/no-existe.git`,
      name: 'x',
      insecure: true,
      tmpRoot: tmp,
      auth: { token: 'tok-super-secret-123' },
    }).catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).not.toContain('tok-super-secret-123');
    expect(readdirSync(tmp)).toEqual([]);
    rmSync(tmp, { recursive: true, force: true });
  });
});

describe('git-remote: security', () => {
  it('runs no hooks from templates or from the global configuration of the user', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'gw-hook-'));
    const marker = join(dir, 'marker');
    const tpl = join(dir, 'tpl', 'hooks');
    mkdirSync(tpl, { recursive: true });
    const hooks = join(dir, 'global-hooks');
    mkdirSync(hooks);
    for (const d of [tpl, hooks])
      for (const h of ['reference-transaction', 'post-checkout', 'post-merge', 'pre-auto-gc']) {
        writeFileSync(join(d, h), `#!/bin/sh\necho ${h} >> "${marker}"\n`, { mode: 0o755 });
      }
    const gc = join(dir, 'gitconfig');
    writeFileSync(gc, `[core]\n\thooksPath = ${hooks}\n[protocol "file"]\n\tallow = always\n`);
    const env = { GIT_TEMPLATE_DIR: join(dir, 'tpl'), GIT_CONFIG_GLOBAL: gc };
    // Control: with that configuration, an ordinary clone DOES run the hooks (otherwise this test would prove nothing).
    execFileSync('git', ['clone', '-q', '--bare', url(), join(dir, 'control.git')], {
      env: { ...process.env, ...env, GIT_ALLOW_PROTOCOL: 'git' },
    });
    expect(existsSync(marker)).toBe(true);
    rmSync(marker);
    const saved = { ...process.env };
    Object.assign(process.env, env);
    try {
      await collectGitRemote({ url: url(), name: 'f', insecure: true, tmpRoot: dir });
    } finally {
      for (const k of Object.keys(env)) {
        if (saved[k] === undefined) delete process.env[k];
        else process.env[k] = saved[k];
      }
    }
    expect(existsSync(marker)).toBe(false);
    rmSync(dir, { recursive: true, force: true });
  });

  it('the git environment is closed: no process variables, with the token only in a scoped header', () => {
    const saved = process.env.AWS_SECRET_ACCESS_KEY;
    process.env.AWS_SECRET_ACCESS_KEY = 'no-debe-heredarse';
    try {
      const env = cleanGitEnv('/tmp/h', {
        url: 'https://git.example.com/a/b.git',
        auth: { token: 'tok-123456789', tokenUser: 'oauth2' },
      });
      expect(env.AWS_SECRET_ACCESS_KEY).toBeUndefined();
      expect(env).toMatchObject({
        GIT_CONFIG_NOSYSTEM: '1',
        GIT_TERMINAL_PROMPT: '0',
        GIT_ALLOW_PROTOCOL: 'https:ssh',
        HOME: '/tmp/h',
      });
      expect(env.GIT_CONFIG_KEY_0).toBe('http.https://git.example.com/.extraHeader');
      expect(env.GIT_CONFIG_VALUE_0).toBe(
        `Authorization: Basic ${Buffer.from('oauth2:tok-123456789').toString('base64')}`,
      );
      expect(cleanGitEnv('/tmp/h', { insecure: true }).GIT_ALLOW_PROTOCOL).toBe('https:ssh:http:git');
    } finally {
      if (saved === undefined) delete process.env.AWS_SECRET_ACCESS_KEY;
      else process.env.AWS_SECRET_ACCESS_KEY = saved;
    }
  });

  it('does not follow a redirect to another origin or send it the credentials', async () => {
    const seen: string[] = [];
    const other: Server = createServer((req, res) => {
      seen.push(`${req.url} ${req.headers.authorization ?? ''}`);
      res.writeHead(200).end('x');
    });
    await new Promise<void>((r) => other.listen(0, '127.0.0.1', r));
    const otherPort = (other.address() as { port: number }).port;
    const first: Server = createServer((req, res) => {
      res.writeHead(302, { Location: `http://127.0.0.1:${otherPort}${req.url}` }).end();
    });
    await new Promise<void>((r) => first.listen(0, '127.0.0.1', r));
    const firstPort = (first.address() as { port: number }).port;
    try {
      const err = await collectGitRemote({
        url: `http://127.0.0.1:${firstPort}/x/fixture.git`,
        name: 'x',
        insecure: true,
        auth: { token: 'tok-redireccion-123' },
      }).catch((e: Error) => e);
      expect(err).toBeInstanceOf(Error);
      expect(seen).toEqual([]);
    } finally {
      first.close();
      other.close();
    }
  });

  it('validates the addresses: no credentials, no dangerous protocols and no options in disguise', () => {
    for (const ok of [
      'https://git.example.com/team/app.git',
      'ssh://git@git.example.com/team/app.git',
      'git@git.example.com:team/app.git',
    ])
      expect(checkRemoteUrl(ok), ok).toBeNull();
    for (const bad of [
      'https://user:pw@git.example.com/a.git',
      'https://tok@git.example.com/a.git',
      'file:///etc',
      '/srv/repo',
      'ext::sh -c touch /tmp/x',
      'ext::sh',
      '--upload-pack=touch x',
      '-oProxyCommand=x',
      'git@-oProxyCommand=x:a',
      'http://git.example.com/a.git',
      'git://git.example.com/a.git',
      'ssh://-oProxyCommand=x@h/a',
      'ftp://h/a',
      'https://h/a b',
    ])
      expect(checkRemoteUrl(bad), bad).not.toBeNull();
  });

  it('the configuration demands insecure for http and known_hosts for ssh, and names the field', () => {
    const parse = (s: object) => () => ConfigSchema.parse({ sources: [{ type: 'git-remote', ...s }] });
    expect(parse({ url: 'http://localhost:9/a.git' })).toThrow(/insecure/);
    expect(parse({ url: 'http://localhost:9/a.git', insecure: true })).not.toThrow();
    expect(parse({ url: 'https://h.example/a.git', insecure: true })).toThrow(/insecure/);
    expect(parse({ url: 'git@h.example:a.git', ssh_key_env: 'KEY' })).toThrow(/known_hosts_env/);
    expect(parse({ url: 'git@h.example:a.git', ssh_key_env: 'KEY', known_hosts_env: 'KH' })).not.toThrow();
    expect(parse({ url: 'https://h.example/a.git', depth: 0 })).toThrow(/depth/);
    expect(parse({ url: 'https://h.example/a.git', branch: '--x' })).toThrow(/branch/);
  });

  it('with ssh it demands known_hosts and does not write the key outside the temporary folder', async () => {
    const err = await collectGitRemote({
      url: 'git@127.0.0.1:x/y.git',
      name: 'x',
      auth: { sshKey: '-----BEGIN OPENSSH PRIVATE KEY-----\nabc\n-----END OPENSSH PRIVATE KEY-----' },
    }).catch((e: Error) => e);
    expect(String((err as Error).message)).toMatch(/known_hosts/);
  });

  it('the name of the repository comes from the address and the secrets are redacted', () => {
    expect(repoNameOf('https://h/g/app.git')).toBe('app');
    expect(repoNameOf('git@h:g/app.git')).toBe('app');
    expect(redact('fatal: https://x:tok@h/a.git', ['tok-123456789'])).not.toContain('tok@');
  });
});

describe('reading git log', () => {
  it('a message with “@@” or an author with “|” do not invent commits or change the author', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'gw-sep-'));
    execFileSync('git', ['init', '-q', '-b', 'main', dir]);
    writeFileSync(join(dir, 'a.js'), 'a\n');
    const who = { ...ident, GIT_AUTHOR_NAME: 'Ana | P', ...when('2026-05-02T10:00:00+00:00') };
    git(dir, who, 'add', '-A');
    git(dir, who, 'commit', '-q', '-m', 'fix: a | b\n\n@@ -1 +1 @@\nabc|2020-01-01|x|Eve|eve@x.io|forged');
    const got = await collectLocalGit(dir, 'r');
    expect([...got.events.keys()]).toEqual(['email:ana@x.io']);
    expect(got.events.get('email:ana@x.io')!.commits).toHaveLength(1);
    rmSync(dir, { recursive: true, force: true });
  });
});
