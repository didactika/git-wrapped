import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ConfigSchema, daysUntil, dueReminder, DEFAULT_REMINDERS, emptyEvents, offsetDays } from '@git-wrapped/core';
import {
  GitHub,
  GitLab,
  assemblePeople,
  collectGitHubOrg,
  collectGitLabGroups,
  collectLocalGit,
  accountKey,
} from '../src/node';

function jsonRes(body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

describe('GitHub', () => {
  it('attributes commits, PRs and reviews by user and filters private repositories', async () => {
    const calls: string[] = [];
    const fake = (async (url: string, init?: RequestInit) => {
      calls.push(String(url));
      if (String(url).includes('/orgs/acme/repos')) {
        return jsonRes([
          { name: 'pub', private: false, archived: false, fork: false, owner: { login: 'acme' } },
          { name: 'secret', private: true, archived: false, fork: false, owner: { login: 'acme' } },
        ]);
      }
      if (String(url).includes('/languages')) return jsonRes({ TypeScript: 750, CSS: 250 });
      const body = JSON.parse(String(init?.body ?? '{}')) as { query: string };
      if (body.query.includes('history')) {
        return jsonRes({
          data: {
            repository: {
              defaultBranchRef: {
                target: {
                  history: {
                    pageInfo: { hasNextPage: false, endCursor: '' },
                    nodes: [
                      {
                        oid: 'a1',
                        committedDate: '2026-03-01T10:00:00Z',
                        additions: 100,
                        deletions: 10,
                        changedFilesIfAvailable: 3,
                        message: 'feat: x',
                        parents: { totalCount: 1 },
                        author: { name: 'Ana', user: { login: 'ana' } },
                      },
                      {
                        oid: 'a2',
                        committedDate: '2026-03-02T10:00:00Z',
                        additions: 5,
                        deletions: 5,
                        changedFilesIfAvailable: 1,
                        message: 'Merge',
                        parents: { totalCount: 2 },
                        author: { name: 'Ana', user: { login: 'ana' } },
                      },
                      {
                        oid: 'b1',
                        committedDate: '2026-03-03T10:00:00Z',
                        additions: 1,
                        deletions: 0,
                        changedFilesIfAvailable: 1,
                        message: 'fix: y',
                        parents: { totalCount: 1 },
                        author: { name: 'No account', user: null },
                      },
                    ],
                  },
                },
              },
            },
          },
        });
      }
      if (body.query.includes('pullRequests')) {
        return jsonRes({
          data: {
            repository: {
              pullRequests: {
                pageInfo: { hasNextPage: false, endCursor: '' },
                nodes: [
                  {
                    number: 7,
                    createdAt: '2026-03-01T09:00:00Z',
                    mergedAt: '2026-03-02T09:00:00Z',
                    closedAt: null,
                    state: 'MERGED',
                    additions: 10,
                    deletions: 1,
                    author: { login: 'ana' },
                    reviews: {
                      nodes: [{ author: { login: 'luis' }, submittedAt: '2026-03-01T12:00:00Z', state: 'APPROVED' }],
                    },
                  },
                ],
              },
            },
          },
        });
      }
      return jsonRes({
        data: {
          repository: {
            issues: {
              pageInfo: { hasNextPage: false, endCursor: '' },
              nodes: [{ number: 1, createdAt: '2026-03-01T00:00:00Z', closedAt: null, author: { login: 'luis' } }],
            },
          },
        },
      });
    }) as unknown as typeof fetch;
    const gh = new GitHub({ token: 't', fetch: fake });
    const src = ConfigSchema.parse({ sources: [{ type: 'github', org: 'acme' }] }).sources[0] as Parameters<
      typeof collectGitHubOrg
    >[1];
    const people = await collectGitHubOrg(gh, src, { visibility: 'public' });
    expect(calls.some((c) => c.includes('secret'))).toBe(false);
    const ana = people.get('ana')!;
    expect(ana.commits).toHaveLength(2);
    expect(ana.commits.find((c) => c.sha === 'a2')?.merge).toBe(true);
    expect(ana.commits[0]!.langs).toEqual({ TypeScript: 75, CSS: 25 });
    expect(ana.pulls[0]).toMatchObject({ state: 'merged', reviewers: ['luis'], firstReviewAt: '2026-03-01T12:00:00Z' });
    expect(people.get('luis')!.reviews[0]).toMatchObject({ author: 'ana', state: 'APPROVED' });
    expect(people.has('No account')).toBe(false);
  });
});

describe('GitLab', () => {
  it('attributes commits by members and aliases and records those that do not fit', async () => {
    const fake = (async (url: string) => {
      const u = String(url);
      if (u.includes('/groups/team/projects'))
        return jsonRes([
          { id: 1, path_with_namespace: 'team/app', path: 'app', visibility: 'private', archived: false },
        ]);
      if (u.includes('/members/all')) return jsonRes([{ username: 'e2rd0', name: 'Eduardo Estrada' }]);
      if (u.includes('/repository/commits'))
        return jsonRes([
          {
            id: 'c1',
            created_at: '2026-04-01T10:00:00Z',
            committed_date: '2026-04-01T10:00:00Z',
            message: 'fix: a',
            author_name: 'Eduardo Estrada',
            author_email: 'x@y.z',
            parent_ids: ['p'],
            stats: { additions: 3, deletions: 1, total: 4 },
          },
          {
            id: 'c2',
            created_at: '2026-04-02T10:00:00Z',
            committed_date: '2026-04-02T10:00:00Z',
            message: 'feat: b',
            author_name: 'H',
            author_email: 'h@fbr.group',
            parent_ids: ['p'],
            stats: { additions: 9, deletions: 0, total: 9 },
          },
          {
            id: 'c3',
            created_at: '2026-04-03T10:00:00Z',
            committed_date: '2026-04-03T10:00:00Z',
            message: 'chore',
            author_name: 'Alguien',
            author_email: 'a@b.c',
            parent_ids: ['p'],
            stats: { additions: 1, deletions: 0, total: 1 },
          },
        ]);
      if (u.includes('/merge_requests/4/notes'))
        return jsonRes([
          {
            body: 'approved this merge request',
            system: true,
            created_at: '2026-04-02T09:00:00Z',
            author: { username: 'hlaelissalt' },
          },
        ]);
      if (u.includes('/merge_requests'))
        return jsonRes([
          {
            iid: 4,
            created_at: '2026-04-01T10:00:00Z',
            merged_at: '2026-04-02T10:00:00Z',
            closed_at: null,
            state: 'merged',
            author: { username: 'e2rd0' },
            reviewers: [{ username: 'hlaelissalt' }],
          },
        ]);
      if (u.includes('/issues')) return jsonRes([]);
      if (u.includes('/pipelines'))
        return jsonRes([
          { id: 1, status: 'failed', sha: 'c1', ref: 'main', created_at: '2026-04-01T10:05:00Z' },
          { id: 2, status: 'success', sha: 'c1', ref: 'main', created_at: '2026-04-01T10:20:00Z' },
        ]);
      return jsonRes([]);
    }) as unknown as typeof fetch;
    const gl = new GitLab({ host: 'gitlab.fbr.group', token: 't', fetch: fake });
    const src = ConfigSchema.parse({ sources: [{ type: 'gitlab', host: 'gitlab.fbr.group', groups: ['team'] }] })
      .sources[0] as Parameters<typeof collectGitLabGroups>[1];
    const aliases = new Map([['h@fbr.group', 'hlaelissalt']]);
    const { people, unmatched } = await collectGitLabGroups(gl, src, { visibility: 'all', aliases });
    expect(people.get('e2rd0')!.commits).toHaveLength(1);
    expect(people.get('hlaelissalt')!.commits[0]!.additions).toBe(9);
    expect([...unmatched.keys()]).toEqual(['Alguien <a@b.c>']);
    expect(people.get('hlaelissalt')!.reviews[0]).toMatchObject({ author: 'e2rd0' });
    expect(people.get('e2rd0')!.pipelines.map((p) => [p.status, !!p.fixed])).toEqual([
      ['failed', false],
      ['success', true],
    ]);
  });
});

describe('local git', () => {
  it('reads commits with exact lines per language', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'gw-'));
    const sh = (...a: string[]) =>
      execFileSync('git', ['-C', dir, ...a], {
        env: {
          ...process.env,
          GIT_AUTHOR_NAME: 'Ana',
          GIT_AUTHOR_EMAIL: 'ana@x.io',
          GIT_COMMITTER_NAME: 'Ana',
          GIT_COMMITTER_EMAIL: 'ana@x.io',
          GIT_AUTHOR_DATE: '2026-05-01T10:00:00+02:00',
          GIT_COMMITTER_DATE: '2026-05-01T10:00:00+02:00',
        },
      });
    execFileSync('git', ['init', '-q', '-b', 'main', dir]);
    mkdirSync(join(dir, 'src'));
    writeFileSync(join(dir, 'src', 'a.php'), '<?php\n1;\n2;\n');
    writeFileSync(join(dir, 'src', 'b.js'), 'a\nb\n');
    sh('add', '-A');
    sh('commit', '-q', '-m', 'feat: first');
    const { events, names } = await collectLocalGit(dir, 'demo');
    const ana = events.get('email:ana@x.io')!;
    expect(names.get('email:ana@x.io')).toBe('Ana');
    expect(ana.commits).toHaveLength(1);
    expect(ana.commits[0]).toMatchObject({ additions: 5, files: 2, message: 'feat: first' });
    expect(ana.commits[0]!.langs).toEqual({ PHP: 3, JavaScript: 2 });
  });
});

describe('identities', () => {
  it('joins accounts of several platforms and creates automatic people', () => {
    const a = emptyEvents();
    a.commits.push({
      repo: 'r',
      sha: '1',
      date: '2026-01-01T00:00:00Z',
      additions: 1,
      deletions: 0,
      files: 1,
      message: 'x',
    });
    const b = emptyEvents();
    b.commits.push({
      repo: 'r',
      sha: '2',
      date: '2026-01-02T00:00:00Z',
      additions: 2,
      deletions: 0,
      files: 1,
      message: 'y',
    });
    const c = emptyEvents();
    c.commits.push({
      repo: 'r',
      sha: '3',
      date: '2026-01-03T00:00:00Z',
      additions: 3,
      deletions: 0,
      files: 1,
      message: 'z',
    });
    const bot = emptyEvents();
    const ds = new Map([
      [accountKey('github', 'E2RD0'), a],
      [accountKey('gitlab', 'e2rd0', 'gitlab.fbr.group'), b],
      [accountKey('github', 'otra'), c],
      [accountKey('github', 'dependabot[bot]'), bot],
    ]);
    const out = assemblePeople(
      ds,
      [
        {
          id: 'eduardo',
          name: 'Eduardo',
          accounts: [
            { platform: 'github', login: 'E2RD0' },
            { platform: 'gitlab', host: 'gitlab.fbr.group', login: 'e2rd0' },
          ],
        },
      ],
      { mode: 'all-contributors', exclude: [] },
    );
    expect(out.map((x) => x.person.id)).toEqual(['eduardo', 'otra']);
    expect(out[0]!.events.commits).toHaveLength(2);
    expect(out[0]!.sources.sort()).toEqual(['github', 'gitlab']);
    const only = assemblePeople(ds, [], { mode: 'list', exclude: [] });
    expect(only).toHaveLength(0);
  });
  it('ignores accounts that only review, such as applications', () => {
    const rev = emptyEvents();
    rev.reviews.push({ repo: 'r', pr: 1, date: '2026-01-01T00:00:00Z', state: 'COMMENTED', author: 'x' });
    const out = assemblePeople(
      new Map([
        [accountKey('github', 'copilot-pull-request-reviewer'), rev],
        [accountKey('github', 'solo-revisa'), rev],
      ]),
      [],
      { mode: 'all-contributors', exclude: [] },
    );
    expect(out).toHaveLength(0);
  });
  it('respects the exclusions', () => {
    const a = emptyEvents();
    const out = assemblePeople(new Map([[accountKey('github', 'quien'), a]]), [], {
      mode: 'all-contributors',
      exclude: ['quien'],
    });
    expect(out).toHaveLength(0);
  });
});

describe('notices', () => {
  it('computes the countdown and which notice is due', () => {
    const today = new Date('2026-11-17T08:00:00Z');
    expect(daysUntil('12-01', today)).toBe(14);
    expect(dueReminder(DEFAULT_REMINDERS, 14)).toBe('14d');
    expect(dueReminder(DEFAULT_REMINDERS, 30)).toBe('30d');
    expect(dueReminder(DEFAULT_REMINDERS, 5)).toBeNull();
    expect(offsetDays('2w')).toBe(14);
    expect(daysUntil('12-01', new Date('2026-12-02T00:00:00Z'))).toBe(364);
  });
});
