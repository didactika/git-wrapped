/** That collection does not publish half-done data: failures, limits, period, reviews and attribution. */
import { describe, expect, it } from 'vitest';
import { ConfigSchema, type SourceOf } from '@git-wrapped/core';
import { GitHub, collectGitHubOrg } from '../src/providers/github';
import { GitLab, collectGitLabGroups, gitlabResolver } from '../src/providers/gitlab';
import { collectGitea } from '../src/providers/gitea';
import type { Notice } from '../src/shared/common.types';
import { ctx, json, mockServer, type Call } from './helpers';

const noSleep = async () => {};

// ---------------------------------------------------------------- GitHub

interface Fake {
  repos?: object[];
  commits?: (repo: string, after: string | null) => Response | object[];
  pulls?: (repo: string, call: Call) => Response | object[];
  issues?: (repo: string) => Response | object[];
  reviews?: object[];
}
const ghRepo = (name: string, over: object = {}) => ({
  name,
  private: false,
  archived: false,
  fork: false,
  owner: { login: 'acme' },
  ...over,
});
const ghCommit = (oid: string, date = '2026-03-01T10:00:00Z') => ({
  oid,
  committedDate: date,
  additions: 1,
  deletions: 0,
  changedFilesIfAvailable: 1,
  message: `m ${oid}`,
  parents: { totalCount: 1 },
  author: { name: 'Ana', user: { login: 'ana' } },
});
const ghPull = (
  number: number,
  createdAt: string,
  updatedAt: string,
  reviews: object[] = [],
  more = false,
  over: object = {},
) => ({
  number,
  createdAt,
  updatedAt,
  mergedAt: null,
  closedAt: null,
  state: 'OPEN',
  additions: 1,
  deletions: 0,
  author: { login: 'ana' },
  reviews: { pageInfo: { hasNextPage: more, endCursor: 'r1' }, nodes: reviews },
  ...over,
});
const review = (login: string, submittedAt: string) => ({ author: { login }, submittedAt, state: 'APPROVED' });

function github(f: Fake) {
  const end = { hasNextPage: false, endCursor: '' };
  const data = (d: unknown) => json({ data: d });
  const srv = mockServer([
    [/orgs\/acme\/repos/, json(f.repos ?? [ghRepo('app')])],
    [/\/languages/, json({ PHP: 1 })],
    [
      /graphql/,
      (call) => {
        const { query, variables } = JSON.parse(call.body as string) as {
          query: string;
          variables: { name: string; after: string | null };
        };
        const out = (v: Response | object[] | undefined, wrap: (nodes: object[]) => unknown) =>
          v instanceof Response ? v.clone() : data(wrap(v ?? []));
        if (query.includes('history'))
          return out(f.commits?.(variables.name, variables.after), (nodes) => ({
            repository: { defaultBranchRef: { target: { history: { pageInfo: end, nodes } } } },
          }));
        if (query.includes('pullRequests'))
          return out(f.pulls?.(variables.name, call), (nodes) => ({
            repository: { pullRequests: { pageInfo: end, nodes } },
          }));
        if (query.includes('refPrefix'))
          return data({
            repository: { defaultBranchRef: { name: 'main' }, refs: { pageInfo: end, nodes: [] } },
          });
        if (query.includes('pullRequest('))
          return data({ repository: { pullRequest: { reviews: { pageInfo: end, nodes: f.reviews ?? [] } } } });
        return out(f.issues?.(variables.name), (nodes) => ({ repository: { issues: { pageInfo: end, nodes } } }));
      },
    ],
  ]);
  return srv;
}
const ghSrc = (repos: object = {}) =>
  ConfigSchema.parse({ sources: [{ type: 'github', org: 'acme', repos }] }).sources[0] as SourceOf<'github'>;
const runGitHub = (f: Fake, o: { since?: string; repos?: object } = {}) => {
  const srv = github(f);
  const notices: Notice[] = [];
  const people = collectGitHubOrg(new GitHub({ token: 't', fetch: srv.fetch, sleep: noSleep }), ghSrc(o.repos), {
    visibility: 'all',
    since: o.since,
    warn: (n) => notices.push(n),
  });
  return { srv, notices, people };
};

describe('GitHub: never half data', () => {
  it('a persistent 500 when reading the PRs stops the collection and says which repository and step', async () => {
    const { people } = runGitHub({
      commits: () => [ghCommit('a')],
      pulls: () => json({ message: 'boom' }, { status: 500 }),
    });
    await expect(people).rejects.toThrow(
      /pull requests and reviews” of acme\/app \(GitHub acme\).*HTTP 500.*incomplete/s,
    );
  });
  it('a GraphQL error with partial data is not taken as “no issues”', async () => {
    const { people } = runGitHub({
      issues: () => json({ data: { repository: null }, errors: [{ message: 'Something else failed' }] }),
    });
    await expect(people).rejects.toThrow(/issues.*acme\/app/);
  });
  it('a GraphQL rate limit (200 with RATE_LIMITED) is retried', async () => {
    let n = 0;
    const { people } = runGitHub({
      commits: () =>
        n++
          ? [ghCommit('a')]
          : json(
              { errors: [{ type: 'RATE_LIMITED', message: 'API rate limit exceeded' }] },
              { headers: { 'retry-after': '1' } },
            ),
    });
    expect((await people).get('ana')!.commits).toHaveLength(1);
  });
  it('a network failure is retried', async () => {
    const srv = github({ commits: () => [ghCommit('a')] });
    let failed = false;
    const flaky = ((u: string, i?: RequestInit) => {
      if (!failed) {
        failed = true;
        return Promise.reject(new TypeError('fetch failed'));
      }
      return srv.fetch(u, i);
    }) as typeof fetch;
    const people = await collectGitHubOrg(new GitHub({ token: 't', fetch: flaky, sleep: noSleep }), ghSrc(), {
      visibility: 'all',
    });
    expect(people.get('ana')!.commits).toHaveLength(1);
  });
  it('without permission or disabled in a repository: warns and goes on', async () => {
    const { people, notices } = runGitHub({
      commits: () => [ghCommit('a')],
      issues: () => json({ errors: [{ type: 'FORBIDDEN', message: 'Resource not accessible' }] }),
    });
    expect((await people).get('ana')!.commits).toHaveLength(1);
    expect(notices).toEqual([
      expect.objectContaining({ repo: 'acme/app', step: 'issues', reason: expect.stringContaining('403') }),
    ]);
  });
  it('if no repository lets the commits be read, it fails', async () => {
    const { people } = runGitHub({
      repos: [ghRepo('a'), ghRepo('b')],
      commits: () => json({ errors: [{ type: 'FORBIDDEN', message: 'no' }] }),
    });
    await expect(people).rejects.toThrow(/commits of any of the 2 repositories/);
  });
  it('asks for PRs by update and picks up the review of the period in an old PR, with all its review pages', async () => {
    const { people, srv } = runGitHub(
      {
        pulls: () => [
          ghPull(1, '2024-01-01T00:00:00Z', '2026-05-01T00:00:00Z', [review('luis', '2026-05-01T00:00:00Z')], true),
          ghPull(2, '2024-01-01T00:00:00Z', '2024-02-01T00:00:00Z'),
        ],
        reviews: [review('pau', '2026-05-02T00:00:00Z')],
      },
      { since: '2026-01-01T00:00:00Z' },
    );
    const got = await people;
    expect(srv.calls.some((c) => c.body?.includes('UPDATED_AT'))).toBe(true);
    expect(got.get('luis')!.reviews).toHaveLength(1);
    expect(got.get('pau')!.reviews).toHaveLength(1);
    expect(got.get('ana')!.pulls).toHaveLength(1);
  });
  it('a commit of the fork and of the original is counted once, in the original, whatever order they come in', async () => {
    const { people } = runGitHub(
      {
        repos: [ghRepo('a-fork', { fork: true }), ghRepo('upstream')],
        commits: (repo) => (repo === 'a-fork' ? [ghCommit('s1'), ghCommit('s2')] : [ghCommit('s1')]),
      },
      { repos: { forks: true } },
    );
    const ana = (await people).get('ana')!;
    expect(ana.commits.map((c) => [c.sha, c.repo])).toEqual([
      ['s1', 'upstream'],
      ['s2', 'a-fork'],
    ]);
  });
  it('reads several repositories at once, four at most', async () => {
    let now = 0;
    let max = 0;
    const srv = github({ repos: Array.from({ length: 12 }, (_, i) => ghRepo(`r${i}`)) });
    const slow = (async (u: string, i?: RequestInit) => {
      now++;
      max = Math.max(max, now);
      await new Promise((r) => setTimeout(r, 5));
      now--;
      return srv.fetch(u, i);
    }) as typeof fetch;
    await collectGitHubOrg(new GitHub({ token: 't', fetch: slow, sleep: noSleep }), ghSrc(), { visibility: 'all' });
    expect(max).toBe(4);
  });
});

// ---------------------------------------------------------------- GitLab

const project = (id: number, path: string, over: object = {}) => ({
  id,
  path,
  path_with_namespace: `team/${path}`,
  visibility: 'private',
  archived: false,
  ...over,
});
const glCommit = (id: string, name: string, email: string) => ({
  id,
  created_at: '2026-04-01T10:00:00Z',
  committed_date: '2026-04-01T10:00:00Z',
  message: id,
  author_name: name,
  author_email: email,
  parent_ids: ['p'],
  stats: { additions: 1, deletions: 0, total: 1 },
});
const mr = {
  iid: 4,
  created_at: '2024-04-01T10:00:00Z',
  merged_at: '2026-04-05T10:00:00Z',
  closed_at: null,
  state: 'merged',
  author: { username: 'ana' },
  reviewers: [{ username: 'asignada' }],
};
const note = (username: string, created_at: string, body: string, system = false) => ({
  body,
  system,
  created_at,
  author: { username },
});
const glSrc = (repos: object = {}) =>
  ConfigSchema.parse({ sources: [{ type: 'gitlab', host: 'gitlab.example.com', groups: ['team'], repos }] })
    .sources[0] as SourceOf<'gitlab'>;

function gitlab(
  routes: Parameters<typeof mockServer>[0],
  opts: { since?: string; projects?: object[]; aliases?: Map<string, string> } = {},
) {
  const srv = mockServer([
    ...routes,
    [/groups\/team\/projects/, json(opts.projects ?? [project(1, 'app')])],
    [
      /members\/all/,
      json([
        { username: 'ana', name: 'Ana Ruiz' },
        { username: 'luis', name: 'Luis Gil' },
      ]),
    ],
    [/./, json([])],
  ]);
  const notices: Notice[] = [];
  const res = collectGitLabGroups(
    new GitLab({ host: 'gitlab.example.com', token: 't', fetch: srv.fetch, sleep: noSleep }),
    glSrc(),
    { visibility: 'all', since: opts.since, aliases: opts.aliases, warn: (n) => notices.push(n) },
  );
  return { srv, notices, res };
}

describe('GitLab: never half data', () => {
  it('a 500 in the merge requests stops the collection with the project and the step', async () => {
    await expect(gitlab([[/merge_requests\?/, json({}, { status: 500 })]]).res).rejects.toThrow(
      /merge requests” of team\/app/,
    );
  });
  it('a pipelines 403 is a warning; a 429 is retried', async () => {
    const { res, notices } = gitlab([
      [/pipelines/, json({ message: '403 Forbidden' }, { status: 403 })],
      [
        /repository\/commits/,
        (_c, n) =>
          n === 1
            ? json({}, { status: 429, headers: { 'retry-after': '1' } })
            : json([glCommit('c1', 'Ana Ruiz', 'a@x.io')]),
      ],
    ]);
    expect((await res).people.get('ana')!.commits).toHaveLength(1);
    expect(notices.map((n) => n.step)).toEqual(['pipelines']);
  });
  it('asks for what was updated in the period, paginates with x-next-page and does not use the reduced form of projects', async () => {
    const { res, srv } = gitlab(
      [
        [
          /repository\/commits.*&page=1/,
          json([glCommit('c1', 'Ana Ruiz', 'a@x.io')], { headers: { 'x-next-page': '2' } }),
        ],
        [/repository\/commits.*&page=2/, json([glCommit('c2', 'Ana Ruiz', 'a@x.io')])],
      ],
      { since: '2026-01-01T00:00:00Z' },
    );
    expect((await res).people.get('ana')!.commits).toHaveLength(2);
    for (const re of [/merge_requests\?/, /issues\?/, /pipelines\?/])
      expect(srv.calls.find((c) => re.test(c.url))!.url).toContain('updated_after=2026-01-01');
    expect(srv.calls.some((c) => /created_after|simple=true/.test(c.url))).toBe(false);
  });
  it('the reviews are the approvals and comments of others, with their date', async () => {
    const { res } = gitlab([
      [
        /merge_requests\/4\/notes/,
        json([
          note('ana', '2026-04-01T09:00:00Z', 'la autora responde'),
          note('luis', '2026-04-02T09:00:00Z', 'una pregunta'),
          note('luis', '2026-04-02T11:00:00Z', 'approved this merge request', true),
          note('luis', '2026-04-03T09:00:00Z', 'otra cosa'),
          note('luis', '2026-04-03T09:10:00Z', 'added 1 commit', true),
          note('project_1_bot_x', '2026-04-01T09:00:00Z', 'automatic report'),
        ]),
      ],
      [/merge_requests\?/, json([mr])],
    ]);
    const { people } = await res;
    expect(people.get('luis')!.reviews.map((r) => [r.date, r.state, r.author])).toEqual([
      ['2026-04-02T09:00:00.000Z', 'APPROVED', 'ana'],
      ['2026-04-03T09:00:00.000Z', 'COMMENTED', 'ana'],
    ]);
    expect(people.get('ana')!.pulls[0]).toMatchObject({
      reviewers: ['luis'],
      firstReviewAt: '2026-04-02T09:00:00.000Z',
      mergedAt: '2026-04-05T10:00:00Z',
    });
    expect([...people.keys()].sort()).toEqual(['ana', 'luis']);
  });
  it('if the notes cannot be read, uses the assigned reviewers and says so', async () => {
    const { res, notices } = gitlab([
      [/notes/, json({}, { status: 403 })],
      [/merge_requests\?/, json([mr])],
    ]);
    const { people } = await res;
    expect(people.get('asignada')!.reviews[0]).toMatchObject({ date: mr.created_at, state: 'REVIEWER' });
    expect(notices[0]!.reason).toContain('assigned reviewers');
  });
  it('warns when the page limit leaves data unread', async () => {
    const { res, notices } = gitlab([[/members\/all/, json([], { headers: { 'x-next-page': '2' } })]]);
    await res;
    expect(notices.map((n) => n.reason)).toEqual([expect.stringContaining('limit')]);
  });
});

describe('GitLab: commit attribution', () => {
  const members = [
    { username: 'ana', name: 'Ana Ruiz' },
    { username: 'jgarcia', name: 'Juan García' },
    { username: 'jgarcia2', name: 'Juan García' },
    { username: 'info', name: 'General Account', email: 'info@empresa.io' },
  ];
  const who = (name: string, email: string) =>
    gitlabResolver('gitlab.example.com', members, new Map([['ana@casa.io', 'ana']]))(name, email);
  it('never by the local part of someone else’s e-mail', () => {
    expect(who('Someone outside', 'ana@otra-empresa.com')).toEqual({ login: null });
    expect(who('X', 'info@otra.com')).toEqual({ login: null });
  });
  it('a name of two accounts is ambiguous', () => {
    expect(who('Juan García', 'j@x.io')).toEqual({ login: null, ambiguous: ['jgarcia', 'jgarcia2'] });
  });
  it('alias, member e-mail, noreply of the instance and unique name', () => {
    expect(who('Juan García', 'ana@casa.io')).toEqual({ login: 'ana' });
    expect(who('?', 'info@empresa.io')).toEqual({ login: 'info' });
    expect(who('?', '123-jgarcia2@users.noreply.gitlab.example.com')).toEqual({ login: 'jgarcia2' });
    expect(who('?', '123-jgarcia2@users.noreply.otra.com')).toEqual({ login: null });
    expect(who('Ana Ruiz', 'nueva@x.io')).toEqual({ login: 'ana' });
  });
});

// ---------------------------------------------------------------- Gitea

describe('Gitea: period and failures', () => {
  const src = ConfigSchema.parse({ sources: [{ type: 'gitea', host: 'git.example.com', owners: ['acme'] }] })
    .sources[0] as SourceOf<'gitea'>;
  const repo = {
    name: 'app',
    full_name: 'acme/app',
    owner: { login: 'acme' },
    private: false,
    archived: false,
    fork: false,
  };
  const env = { GITEA_TOKEN: 'tok-gitea-1234567' };
  it('counts an old PR merged in the period', async () => {
    const srv = mockServer([
      [/orgs\/acme\/repos/, json([repo])],
      [
        /pulls\?/,
        json([
          {
            number: 1,
            state: 'closed',
            merged: true,
            merged_at: '2026-02-01T00:00:00Z',
            closed_at: null,
            created_at: '2025-12-01T00:00:00Z',
            updated_at: '2026-02-01T00:00:00Z',
            user: { login: 'ana' },
          },
        ]),
      ],
      [/./, json([])],
    ]);
    const res = await collectGitea(src, ctx({ env, fetch: srv.fetch, since: '2026-01-01T00:00:00Z' }));
    expect(res.events.get('gitea:git.example.com:ana')!.pulls).toHaveLength(1);
  });
  it('a 401 when reading the issues stops the collection', async () => {
    const srv = mockServer([
      [/orgs\/acme\/repos/, json([repo])],
      [/issues/, json({}, { status: 401 })],
      [/./, json([])],
    ]);
    await expect(collectGitea(src, ctx({ env, fetch: srv.fetch }))).rejects.toThrow(/issues” of acme\/app/);
  });
});
