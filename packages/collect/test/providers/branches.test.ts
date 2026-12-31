/*
 * The commits of the branches that are not the default one: counted once, and only when they are new work.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConfigSchema, type SourceOf } from '@git-wrapped/core';
import { describe, expect, it } from 'vitest';
import { collectLocalGit } from '../../src/git/git';
import { GitHub, collectGitHubOrg } from '../../src/providers/github';
import { GitLab, collectGitLabGroups } from '../../src/providers/gitlab';
import type { Notice } from '../../src/shared/common.types';
import { json, mockServer } from '../helpers';

interface Fake {
  sha: string;
  at: string;
  who?: string;
  message?: string;
  parents?: string[];
}
interface Branch {
  name: string;
  commits: Fake[];
  merged?: boolean;
  /** Date of the tip; by default that of its last commit. */
  date?: string;
  fails?: boolean;
}
interface Pr {
  branch: string;
  head: string;
  into?: string;
}
interface World {
  main: Fake[];
  branches?: Branch[];
  prs?: Pr[];
  archived?: boolean;
}

const at = (day: number) => `2026-03-${String(day).padStart(2, '0')}T10:00:00Z`;
const c = (sha: string, day: number, over: Partial<Fake> = {}): Fake => ({ sha, at: at(day), ...over });
const tipOf = (b: Branch) => ({ sha: b.commits.at(-1)!.sha, date: b.date ?? b.commits.at(-1)!.at });
const parentsOf = (list: Fake[], i: number) => list[i]!.parents ?? [list[i - 1]?.sha ?? 'base'];

function gitlab(w: World) {
  const commits = (list: Fake[]) =>
    json(
      list.map((x, i) => ({
        id: x.sha,
        created_at: x.at,
        committed_date: x.at,
        authored_date: x.at,
        message: x.message ?? `change ${x.sha}`,
        author_name: x.who ?? 'Ana',
        author_email: `${(x.who ?? 'Ana').toLowerCase()}@x.io`,
        parent_ids: parentsOf(list, i),
        stats: { additions: 1, deletions: 0, total: 1 },
      })),
    );
  return mockServer([
    [
      /\/groups\/team\/projects/,
      (call) =>
        json(
          w.archived && call.url.includes('archived=false')
            ? []
            : [
                {
                  id: 1,
                  path: 'app',
                  path_with_namespace: 'team/app',
                  visibility: 'private',
                  archived: !!w.archived,
                  default_branch: 'main',
                },
              ],
        ),
    ],
    [/\/members\/all/, json([])],
    [
      /\/repository\/branches/,
      json(
        [{ name: 'main', commits: w.main, merged: false } as Branch, ...(w.branches ?? [])].map((b) => ({
          name: b.name,
          merged: !!b.merged,
          default: b.name === 'main',
          commit: { id: tipOf(b).sha, committed_date: tipOf(b).date },
        })),
      ),
    ],
    [
      /\/repository\/commits/,
      (call) => {
        const ref = new URL(call.url).searchParams.get('ref_name');
        if (!ref) return commits(w.main);
        const b = w.branches!.find((x) => ref === `main..${x.name}`)!;
        return b.fails ? json({ message: 'boom' }, { status: 404 }) : commits(b.commits);
      },
    ],
    [
      /\/merge_requests\?/,
      json(
        (w.prs ?? []).map((p, i) => ({
          iid: i + 1,
          created_at: at(20),
          merged_at: at(21),
          closed_at: null,
          state: 'merged',
          author: { username: 'ana' },
          sha: p.head,
          source_branch: p.branch,
          target_branch: p.into ?? 'main',
          source_project_id: 1,
        })),
      ),
    ],
    [/\/(notes|issues|pipelines)/, json([])],
  ]);
}

function github(w: World) {
  const nodes = (list: Fake[]) =>
    list.map((x, i) => ({
      oid: x.sha,
      committedDate: x.at,
      authoredDate: x.at,
      additions: 1,
      deletions: 0,
      changedFilesIfAvailable: 1,
      message: x.message ?? `change ${x.sha}`,
      parents: { totalCount: 1, nodes: parentsOf(list, i).map((oid) => ({ oid })) },
      author: { name: x.who ?? 'Ana', user: { login: (x.who ?? 'Ana').toLowerCase() } },
    }));
  const page = (list: Fake[]) => ({ pageInfo: { hasNextPage: false, endCursor: '' }, nodes: nodes(list) });
  const none = { pageInfo: { hasNextPage: false, endCursor: '' }, nodes: [] };
  const data = (repository: unknown) => json({ data: { repository } });
  return mockServer([
    [
      /\/orgs\/team\/repos/,
      json([{ name: 'app', private: true, archived: !!w.archived, fork: false, owner: { login: 'team' } }]),
    ],
    [/\/languages/, json({})],
    [
      /graphql/,
      (call) => {
        const { query, variables } = JSON.parse(call.body!) as { query: string; variables: { head?: string } };
        if (query.includes('pullRequests'))
          return data({
            pullRequests: {
              ...none,
              nodes: (w.prs ?? []).map((p, i) => ({
                number: i + 1,
                createdAt: at(20),
                updatedAt: at(21),
                mergedAt: at(21),
                closedAt: at(21),
                state: 'MERGED',
                additions: 0,
                deletions: 0,
                author: { login: 'ana' },
                headRefName: p.branch,
                headRefOid: p.head,
                baseRefName: p.into ?? 'main',
                headRepository: { nameWithOwner: 'team/app' },
                reviews: none,
              })),
            },
          });
        if (query.includes('issues(')) return data({ issues: none });
        if (query.includes('refPrefix'))
          return data({
            defaultBranchRef: { name: 'main' },
            refs: {
              ...none,
              nodes: [{ name: 'main', commits: w.main } as Branch, ...(w.branches ?? [])].map((b) => ({
                name: b.name,
                target: { oid: tipOf(b).sha, committedDate: tipOf(b).date },
              })),
            },
          });
        if (query.includes('compare(')) {
          const b = w.branches!.find((x) => `refs/heads/${x.name}` === variables.head)!;
          if (b.fails) return json({ errors: [{ type: 'NOT_FOUND', message: 'Could not resolve to a Ref' }] });
          return data({ ref: { compare: { aheadBy: b.commits.length, commits: page(b.commits) } } });
        }
        return data({ defaultBranchRef: { target: { history: page(w.main) } } });
      },
    ],
  ]);
}

/** Runs a world through both platforms and gives the commits of each person. */
const platforms = [
  {
    name: 'GitLab',
    branchRead: /ref_name=/,
    branchList: /repository\/branches/,
    async run(w: World, repos: object = {}, since?: string) {
      const srv = gitlab(w);
      const src = ConfigSchema.parse({ sources: [{ type: 'gitlab', groups: ['team'], repos }] })
        .sources[0] as SourceOf<'gitlab'>;
      const notices: Notice[] = [];
      const logs: string[] = [];
      const gl = new GitLab({ host: 'gitlab.com', token: 't', fetch: srv.fetch, sleep: async () => {} });
      const { people } = await collectGitLabGroups(gl, src, {
        visibility: 'all',
        since,
        aliases: new Map([
          ['ana@x.io', 'ana'],
          ['luis@x.io', 'luis'],
        ]),
        warn: (n) => notices.push(n),
        onProgress: (m) => logs.push(m),
      });
      return { people, srv, notices, logs };
    },
  },
  {
    name: 'GitHub',
    branchRead: /compare\(/,
    branchList: /refPrefix/,
    async run(w: World, repos: object = {}, since?: string) {
      const srv = github(w);
      const src = ConfigSchema.parse({ sources: [{ type: 'github', org: 'team', repos }] })
        .sources[0] as SourceOf<'github'>;
      const notices: Notice[] = [];
      const logs: string[] = [];
      const gh = new GitHub({ token: 't', fetch: srv.fetch, sleep: async () => {} });
      const people = await collectGitHubOrg(gh, src, {
        visibility: 'all',
        since,
        warn: (n) => notices.push(n),
        onProgress: (m) => logs.push(m),
      });
      return { people, srv, notices, logs };
    },
  },
];

const shas = (r: { people: Map<string, { commits: { sha: string }[] }> }, who: string) =>
  (r.people.get(who)?.commits ?? []).map((x) => x.sha).sort();
const asked = (srv: ReturnType<typeof mockServer>, re: RegExp) =>
  srv.calls.filter((x) => re.test(`${x.url} ${x.body ?? ''}`)).length;

describe.each(platforms)('$name: other branches', ({ run, branchRead, branchList }) => {
  it('counts a commit that is only in an unmerged branch for its author and says so in the log', async () => {
    const r = await run({
      main: [c('m1', 1)],
      branches: [{ name: 'feature/secret', commits: [c('b1', 2, { who: 'Luis' })] }],
    });
    expect(shas(r, 'ana')).toEqual(['m1']);
    expect(shas(r, 'luis')).toEqual(['b1']);
    expect(r.logs.join('\n')).toMatch(/team\/app: 2 commits \(1 in 1 other branches\)/);
    expect(r.logs.join('\n')).not.toContain('secret');
  });

  it('does not count again a squash-merged branch left undeleted, and counts the work after the merge', async () => {
    const r = await run({
      main: [c('m1', 1), c('squash', 5)],
      branches: [
        { name: 'done', commits: [c('d1', 2), c('d2', 3)] },
        { name: 'more', commits: [c('e1', 2), c('e2', 3), c('e3', 6)] },
        // Built on top of `done`, never merged: only its own commit is new.
        { name: 'on-done', commits: [c('d1', 2), c('d2', 3), c('f1', 4)] },
      ],
      prs: [
        { branch: 'done', head: 'd2' },
        { branch: 'more', head: 'e2' },
      ],
    });
    expect(shas(r, 'ana')).toEqual(['e3', 'f1', 'm1', 'squash']);
    expect(r.people.get('ana')!.commits).toHaveLength(4);
  });

  it('counts a commit once, also cherry-picked or rebased, and skips generated branches', async () => {
    const r = await run({
      main: [c('m1', 1, { message: 'fix: x' })],
      branches: [
        { name: 'picked', commits: [c('p1', 1, { message: 'fix: x\n(cherry picked from commit abc123)' })] },
        { name: 'one', commits: [c('s1', 2)] },
        { name: 'two', commits: [c('s1', 2)] },
        { name: 'dependabot/npm/x', commits: [c('bot', 3)] },
        { name: 'gh-pages', commits: [c('pages', 3)] },
        { name: 'merged-already', merged: true, commits: [c('m1', 1, { message: 'fix: x' })] },
      ],
    });
    expect(shas(r, 'ana')).toEqual(['m1', 's1']);
  });

  it('does not read a branch whose newest commit is older than the period', async () => {
    const r = await run(
      { main: [c('m1', 10)], branches: [{ name: 'old', commits: [c('o1', 1)] }] },
      {},
      '2026-03-05T00:00:00Z',
    );
    expect(asked(r.srv, branchRead)).toBe(0);
    expect(shas(r, 'ana')).toEqual(['m1']);
  });

  it('with “branches: default” asks nothing about branches', async () => {
    const r = await run(
      { main: [c('m1', 1)], branches: [{ name: 'f', commits: [c('b1', 2)] }] },
      { branches: 'default' },
    );
    expect(asked(r.srv, branchList) + asked(r.srv, branchRead)).toBe(0);
    expect(shas(r, 'ana')).toEqual(['m1']);
  });

  it('a branch that cannot be read only warns, without its name', async () => {
    const r = await run({
      main: [c('m1', 1)],
      branches: [
        { name: 'broken-secret', fails: true, commits: [c('x1', 3)] },
        { name: 'fine', commits: [c('b1', 2)] },
      ],
    });
    expect(shas(r, 'ana')).toEqual(['b1', 'm1']);
    expect(r.notices).toEqual([expect.objectContaining({ step: 'commits of other branches' })]);
    expect(JSON.stringify(r.notices)).not.toContain('secret');
  });

  it('reads archived repositories unless “archived: false”', async () => {
    const world = { main: [c('m1', 1)], archived: true };
    expect(shas(await run(world), 'ana')).toEqual(['m1']);
    expect(shas(await run(world, { archived: false }), 'ana')).toEqual([]);
  });
});

describe('GitHub: orphan branch', () => {
  // GitHub compares a branch without common history as any other one (“DIVERGED”, every commit of it ahead), not as an error.
  it('counts all of its commits through the comparison', async () => {
    const r = await platforms[1]!.run({
      main: [c('m1', 1)],
      branches: [{ name: 'orphan', commits: [c('o1', 2, { parents: [] }), c('o2', 3)] }],
    });
    expect(shas(r, 'ana')).toEqual(['m1', 'o1', 'o2']);
    expect(r.notices).toEqual([]);
  });
});

describe('local git: other branches', () => {
  it('reads every branch once, without tags, stash or generated ones, and only HEAD by default', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'gw-branches-'));
    try {
      const git = (day: number, ...args: string[]) =>
        execFileSync('git', ['-C', dir, ...args], {
          env: {
            ...process.env,
            GIT_AUTHOR_NAME: 'Ana',
            GIT_AUTHOR_EMAIL: 'ana@x.io',
            GIT_COMMITTER_NAME: 'Ana',
            GIT_COMMITTER_EMAIL: 'ana@x.io',
            GIT_AUTHOR_DATE: at(day),
            GIT_COMMITTER_DATE: at(day),
          },
        });
      const commit = (day: number, file: string) => {
        writeFileSync(join(dir, file), `${file}\n`);
        git(day, 'add', file);
        git(day, 'commit', '-q', '-m', `add ${file}`);
      };
      git(1, 'init', '-q', '-b', 'main');
      commit(1, 'a');
      git(1, 'checkout', '-q', '-b', 'feature');
      commit(2, 'b');
      commit(3, 'picked');
      git(1, 'checkout', '-q', '-b', 'dependabot/x', 'main');
      commit(4, 'bot');
      git(1, 'checkout', '-q', '-b', 'tagged', 'main');
      commit(5, 'tag-only');
      git(1, 'tag', 'v1');
      git(1, 'checkout', '-q', 'main');
      git(1, 'branch', '-q', '-D', 'tagged');
      // Committed later, authored at the same time: the same work.
      execFileSync('git', ['-C', dir, 'cherry-pick', 'feature'], {
        env: {
          ...process.env,
          GIT_COMMITTER_NAME: 'Ana',
          GIT_COMMITTER_EMAIL: 'ana@x.io',
          GIT_COMMITTER_DATE: at(9),
        },
      });
      const messages = async (branches?: 'all') =>
        (await collectLocalGit(dir, 'r', undefined, { branches })).events
          .get('email:ana@x.io')!
          .commits.map((x) => x.message)
          .sort();
      expect(await messages()).toEqual(['add a', 'add picked']);
      expect(await messages('all')).toEqual(['add a', 'add b', 'add picked']);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
