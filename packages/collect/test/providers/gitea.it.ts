import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { ConfigSchema, parseConfig, type SourceOf } from '@git-wrapped/core';
import { assemblePeople, collectGitea, collectGitRemote } from '../../src/node';
import { collectDataset } from '../../../cli/src/pipeline';

/**
 * Against a real Gitea (see scripts/ci/integration.sh): users, an organisation, repositories, commits, a branch with its reviewed
 * and merged pull request, an issue, an archived repository, an empty one and a private one are created through the Gitea API;
 * then they are collected with the engine and the result is checked.
 */
const TOKEN = process.env.GW_IT_GITEA_TOKEN;
const HOST = process.env.GW_IT_GITEA ?? 'localhost:3000';
const API = `http://${HOST}/api/v1`;

async function api<T = unknown>(method: string, path: string, body?: unknown, sudo?: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `token ${TOKEN}`, 'Content-Type': 'application/json', ...(sudo ? { Sudo: sudo } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text.slice(0, 300)}`);
  return (text ? JSON.parse(text) : {}) as T;
}
const b64 = (s: string) => Buffer.from(s).toString('base64');
const put = (repo: string, path: string, content: string, message: string, branch: string, sudo?: string) =>
  api('POST', `/repos/acme/${repo}/contents/${path}`, { content: b64(content), message, branch }, sudo);

describe.skipIf(!TOKEN)('Gitea real', () => {
  beforeAll(async () => {
    await api('POST', '/admin/users', {
      username: 'bob',
      email: 'bob@example.org',
      password: 'Contrasena-de-prueba-2',
      must_change_password: false,
      full_name: 'Bob Builder',
    });
    await api('POST', '/orgs', { username: 'acme', visibility: 'public' });
    for (const [name, extra] of [
      ['app', { auto_init: true }],
      ['hidden', { auto_init: true, private: true }],
      ['old', { auto_init: true }],
      ['vacio', {}],
    ] as const) {
      await api('POST', '/orgs/acme/repos', { name, default_branch: 'main', ...extra });
    }
    await api('PUT', '/repos/acme/app/collaborators/bob', { permission: 'write' });
    await put('app', 'src/a.php', '<?php\n$a = 1;\n$b = 2;\n', 'feat: php', 'main');
    await put('app', 'web/b.js', 'let x = 1;\n', 'feat: js', 'main');
    await put('hidden', 'secret.ts', 'export const s = 1;\n', 'feat: private', 'main');
    await put('old', 'o.py', 'print(1)\n', 'feat: old', 'main');
    await api('PATCH', '/repos/acme/old', { archived: true });
    await api('POST', '/repos/acme/app/branches', { new_branch_name: 'feat', old_branch_name: 'main' }, 'bob');
    await put('app', 'lib/c.ts', 'export const c = 3;\nexport const d = 4;\n', 'feat: ts from bob', 'feat', 'bob');
    const pr = await api<{ number: number }>(
      'POST',
      '/repos/acme/app/pulls',
      { head: 'feat', base: 'main', title: 'Add c' },
      'bob',
    );
    await api('POST', `/repos/acme/app/pulls/${pr.number}/reviews`, { event: 'APPROVED', body: 'ok' });
    // Gitea computes in the background whether the PR can be merged; meanwhile it answers 405 “try again later”.
    for (let i = 0; ; i++) {
      try {
        await api('POST', `/repos/acme/app/pulls/${pr.number}/merge`, { Do: 'merge' });
        break;
      } catch (e) {
        if (i >= 30 || !String(e).includes(': 405')) throw e;
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
    await api('POST', '/repos/acme/app/issues', { title: 'Un problema' }, 'bob');
  });

  const source = (over: object = {}) =>
    ConfigSchema.parse({
      sources: [{ type: 'gitea', host: HOST, owners: ['acme'], insecure: true, token_env: 'IT_TOKEN', ...over }],
    }).sources[0] as SourceOf<'gitea'>;
  const key = (u: string) => `gitea:${HOST}:${u}`;

  it('collects commits, lines per language, the merged PR with its review and the issue', async () => {
    const res = await collectGitea(source(), { visibility: 'public', env: { IT_TOKEN: TOKEN } });
    const root = res.events.get(key('root'))!;
    const bob = res.events.get(key('bob'))!;
    expect(root.commits.map((c) => c.message.trim()).sort()).toEqual(expect.arrayContaining(['feat: js', 'feat: php']));
    const php = root.commits.find((c) => c.message.startsWith('feat: php'))!;
    expect(php).toMatchObject({ additions: 3, repo: 'app', files: 1 });
    expect(php.langs).toEqual({ PHP: 3 });
    const ts = bob.commits.find((c) => c.message.startsWith('feat: ts from bob'))!;
    expect(ts.langs).toEqual({ TypeScript: 2 });
    expect(bob.pulls).toHaveLength(1);
    expect(bob.pulls[0]).toMatchObject({ state: 'merged', reviewers: ['root'] });
    expect(bob.pulls[0]!.firstReviewAt).toBeTruthy();
    expect(root.reviews).toMatchObject([{ author: 'bob', state: 'APPROVED' }]);
    expect(bob.issues).toHaveLength(1);
    expect(res.names.get(key('bob'))).toBe('Bob Builder');
    expect(root.commits.some((c) => c.repo === 'hidden' || c.repo === 'old')).toBe(false);
    expect(root.commits.some((c) => c.merge) || bob.commits.some((c) => c.merge)).toBe(true);
  });

  it('with visibility all it also reads the private repository; the archived one is left out unless asked', async () => {
    const all = await collectGitea(source(), { visibility: 'all', env: { IT_TOKEN: TOKEN } });
    expect(all.events.get(key('root'))!.commits.some((c) => c.repo === 'hidden')).toBe(true);
    expect(all.events.get(key('root'))!.commits.some((c) => c.repo === 'old')).toBe(false);
    const withArchived = await collectGitea(source({ repos: { archived: true } }), {
      visibility: 'all',
      env: { IT_TOKEN: TOKEN },
    });
    expect(withArchived.events.get(key('root'))!.commits.some((c) => c.repo === 'old')).toBe(true);
  });

  it('an invalid token gives a clear error without showing the token', async () => {
    const err = await collectGitea(source(), { visibility: 'all', env: { IT_TOKEN: 'invalid-token-123456' } }).catch(
      (e: Error) => e,
    );
    expect(String((err as Error).message)).toMatch(/HTTP 401/);
    expect(String((err as Error).message)).not.toContain('invalid-token-123456');
  });

  it('the whole engine: configuration, collection and joining of accounts by user', async () => {
    const cfg = parseConfig(
      `sources:\n  - { type: gitea, host: "${HOST}", insecure: true, owners: [acme], token_env: IT_TOKEN }\npeople:\n  - { id: roberto, name: Roberto, accounts: [{ platform: gitea, host: "${HOST}", login: bob }] }\nvisibility: all\npublish_private_data_unencrypted: true\n`,
    );
    const d = await collectDataset(cfg, { IT_TOKEN: TOKEN }, () => {});
    const people = assemblePeople(d.events, cfg.people, { mode: 'all-contributors', exclude: [], names: d.names });
    expect(people.map((p) => p.person.id).sort()).toEqual(['roberto', 'root']);
    expect(people.find((p) => p.person.id === 'roberto')!.events.commits.length).toBeGreaterThan(0);
    expect(people.find((p) => p.person.id === 'roberto')!.sources).toEqual(['gitea']);
  });

  it('git-remote clones a private repository with the token (in a header, not in the address) and deletes it afterwards', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'gw-it-'));
    const url = `http://${HOST}/acme/hidden.git`;
    const got = await collectGitRemote({
      url,
      name: 'hidden',
      insecure: true,
      tmpRoot: tmp,
      auth: { token: TOKEN, tokenUser: 'root' },
    });
    const commits = [...got.events.values()].flatMap((e) => e.commits);
    expect(commits.some((c) => c.message.startsWith('feat: private'))).toBe(true);
    expect(commits.find((c) => c.message.startsWith('feat: private'))!.langs).toEqual({ TypeScript: 1 });
    expect(readdirSync(tmp)).toEqual([]);
    const err = await collectGitRemote({ url, name: 'hidden', insecure: true, tmpRoot: tmp }).catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect(readdirSync(tmp)).toEqual([]);
    void execFileSync;
  });
});
