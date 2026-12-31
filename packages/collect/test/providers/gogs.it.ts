import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { ConfigSchema, type SourceOf } from '@git-wrapped/core';
import { collectGogs } from '../../src/node';

/** Against a real Gogs (see scripts/ci/integration.sh): the API lists the repositories and the engine reads them by cloning them with the token. */
const HOST = process.env.GW_IT_GOGS;
const B = `http://${HOST}`;
const PASS = 'Contrasena-1234';
let token = '';

describe.skipIf(!HOST)('Gogs real', () => {
  beforeAll(async () => {
    await fetch(`${B}/install`, {
      method: 'POST',
      redirect: 'manual',
      body: new URLSearchParams({
        db_type: 'SQLite3',
        db_path: 'data/gogs.db',
        app_name: 'Gogs',
        repo_root_path: '/data/git/gogs-repositories',
        run_user: 'git',
        domain: 'localhost',
        ssh_port: '22',
        http_port: '3000',
        app_url: `${B}/`,
        log_root_path: '/app/gogs/log',
        default_branch: 'main',
        admin_name: 'root',
        admin_passwd: PASS,
        admin_confirm_passwd: PASS,
        admin_email: 'root@example.org',
      }),
    });
    for (let i = 0; i < 60; i++) {
      try {
        if ((await fetch(`${B}/api/v1/users/root`)).ok) break;
      } catch {
        /* still starting */
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
    const basic = `Basic ${Buffer.from(`root:${PASS}`).toString('base64')}`;
    const t = await fetch(`${B}/api/v1/users/root/tokens`, {
      method: 'POST',
      headers: { Authorization: basic, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'it' }),
    });
    token = ((await t.json()) as { sha1: string }).sha1;
    for (const [name, priv] of [
      ['app', true],
      ['pub', false],
    ] as const) {
      await fetch(`${B}/api/v1/user/repos`, {
        method: 'POST',
        headers: { Authorization: `token ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, private: priv }),
      });
      const d = mkdtempSync(join(tmpdir(), 'gw-gogs-'));
      const env = {
        ...process.env,
        GIT_AUTHOR_NAME: 'Ana',
        GIT_AUTHOR_EMAIL: 'ana@example.org',
        GIT_COMMITTER_NAME: 'Ana',
        GIT_COMMITTER_EMAIL: 'ana@example.org',
        GIT_TERMINAL_PROMPT: '0',
      };
      execFileSync('git', ['init', '-q', '-b', 'main', d]);
      mkdirSync(join(d, 'src'));
      writeFileSync(join(d, 'src', 'a.php'), '<?php\n1;\n2;\n');
      execFileSync('git', ['-C', d, 'add', '-A']);
      execFileSync('git', ['-C', d, 'commit', '-q', '-m', `feat: ${name}`], { env });
      execFileSync(
        'git',
        ['-C', d, '-c', `http.extraHeader=Authorization: ${basic}`, 'push', '-q', `${B}/root/${name}.git`, 'main'],
        { env },
      );
    }
  });
  const src = () =>
    ConfigSchema.parse({
      sources: [{ type: 'gogs', host: HOST, owners: ['root'], insecure: true, token_env: 'IT_TOKEN' }],
    }).sources[0] as SourceOf<'gogs'>;

  it('lists through the API and reads by cloning: exact lines and languages, no pull requests', async () => {
    const res = await collectGogs(src(), { visibility: 'all', env: { IT_TOKEN: token } });
    const ana = res.events.get('email:ana@example.org')!;
    expect(ana.commits.map((c) => c.repo).sort()).toEqual(['app', 'pub']);
    expect(ana.commits[0]).toMatchObject({ additions: 3, files: 1 });
    expect(ana.commits[0]!.langs).toEqual({ PHP: 3 });
    expect(ana.pulls).toHaveLength(0);
  });
  it('with public visibility it does not clone the private repository', async () => {
    const res = await collectGogs(src(), { visibility: 'public', env: { IT_TOKEN: token } });
    expect(res.events.get('email:ana@example.org')!.commits.map((c) => c.repo)).toEqual(['pub']);
  });
  it('an invalid token gives an error and does not show it', async () => {
    const err = await collectGogs(src(), { visibility: 'all', env: { IT_TOKEN: 'invalid-1234567890' } }).catch(
      (e: Error) => e,
    );
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).not.toContain('invalid-1234567890');
  });
});
