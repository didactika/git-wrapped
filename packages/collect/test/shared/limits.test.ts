/** Waits on a rate limit and paginated lists with repeats. Clock and pauses are fake. */
import { describe, expect, it } from 'vitest';
import { ConfigSchema, type SourceOf } from '@git-wrapped/core';
import { AzureDevOps, collectAzureWith } from '../../src/providers/azure';
import {
  Bitbucket,
  BitbucketServer,
  collectBitbucketServerWith,
  collectBitbucketWith,
} from '../../src/providers/bitbucket';
import { ApiClient } from '../../src/shared/api-client';
import { Gerrit, collectGerritWith } from '../../src/providers/gerrit';
import { Gitea, collectGiteaWith } from '../../src/providers/gitea';
import { GitHub, collectGitHubOrg } from '../../src/providers/github';
import { GitLab, collectGitLabGroups } from '../../src/providers/gitlab';
import { MAX_LONG_WAITS, request } from '../../src/shared/http';
import type { RequestOptions } from '../../src/shared/http.types';
import { SourceHut } from '../../src/providers/sourcehut';
import { json } from '../helpers';

const START = Date.parse('2026-05-01T10:00:00Z');
const HOUR = 3900;

/** A clock that only moves when a pause is asked for. */
function clock(maxWaitSeconds?: number) {
  let t = START;
  const sleeps: number[] = [];
  const until: string[] = [];
  const opts: RequestOptions = {
    maxWaitSeconds,
    now: () => t,
    sleep: async (ms) => {
      sleeps.push(Math.round(ms / 1000));
      t += ms;
    },
    onWait: (d) => until.push(d.toISOString().slice(11, 19)),
  };
  return { opts, sleeps, until };
}
const script = (...answers: (() => Response)[]) => {
  let i = 0;
  return (async () => answers[Math.min(i++, answers.length - 1)]!()) as typeof fetch;
};
const exhausted = (seconds: number) => () =>
  json(
    { message: 'API rate limit exceeded' },
    { status: 403, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(START / 1000 + seconds) } },
  );
const retryAfter = (seconds: number) => () => json({}, { status: 429, headers: { 'retry-after': String(seconds) } });
const boom = () => json({}, { status: 500 });
const ok = () => json([]);
const get = (f: typeof fetch, o: RequestOptions) => request(f, 'https://api.example.com/x', {}, 3, o);

describe('rate limit', () => {
  it('waits until the reset time without using up the retries of passing failures', async () => {
    const c = clock(HOUR);
    await get(script(exhausted(2400), boom, boom, boom, ok), c.opts);
    expect(c.sleeps).toEqual([2401, 2, 4, 8]);
    expect(c.until).toEqual(['10:40:01']);
  });
  it('without its own maximum wait (the browser) it stays at 120 s and three attempts', async () => {
    const c = clock();
    await expect(get(script(exhausted(2400)), c.opts)).rejects.toThrow(/rate limit/);
    expect(c.sleeps).toEqual([120, 120, 120]);
    expect(c.until).toEqual([]);
  });
  it('each wait has the cap asked for and does not repeat endlessly', async () => {
    const c = clock(HOUR);
    await expect(get(script(retryAfter(7200)), c.opts)).rejects.toThrow(/rate limit/);
    expect(c.sleeps).toEqual(Array(MAX_LONG_WAITS).fill(HOUR));
  });
  it('the GitHub reset time does not lengthen the wait if quota is left', async () => {
    const c = clock(HOUR);
    const left = () =>
      json(
        {},
        { status: 502, headers: { 'x-ratelimit-remaining': '4999', 'x-ratelimit-reset': String(START / 1000 + 3000) } },
      );
    await get(script(left, ok), c.opts);
    expect(c.sleeps).toEqual([2]);
  });
  it('GraphQL: RATE_LIMITED with HTTP 200 waits for the reset of the headers', async () => {
    const c = clock(HOUR);
    const limited = () =>
      json(
        { errors: [{ type: 'RATE_LIMITED', message: 'API rate limit exceeded' }] },
        { headers: { 'x-ratelimit-remaining': '3', 'x-ratelimit-reset': String(START / 1000 + 1800) } },
      );
    const gh = new GitHub({ token: 't', fetch: script(limited, () => json({ data: { ok: 1 } })), ...c.opts });
    await expect(gh.gql('{ viewer { login } }', {})).resolves.toEqual({ ok: 1 });
    expect(c.sleeps).toEqual([1801]);
    expect(c.until).toEqual(['10:30:01']);
  });
  it('all clients get the wait', async () => {
    const calls: Record<string, (f: typeof fetch, o: RequestOptions) => Promise<unknown>> = {
      github: (fetch, o) => new GitHub({ token: 't', fetch, ...o }).rest('/x'),
      gitlab: (fetch, o) => new GitLab({ host: 'gitlab.example.com', token: 't', fetch, ...o }).get('/x'),
      gitea: (fetch, o) => new Gitea({ host: 'git.example.com', token: 't', fetch, ...o }).me(),
      bitbucket: (fetch, o) => new Bitbucket({ token: 't', fetch, ...o }).api.json('/x'),
      server: (fetch, o) => new BitbucketServer({ host: 'bb.example.com', token: 't', fetch, ...o }).api.json('/x'),
      azure: (fetch, o) =>
        new AzureDevOps({ host: 'dev.azure.com', organization: 'acme', token: 't', fetch, ...o }).api.json('/x'),
      gerrit: (fetch, o) => new Gerrit({ host: 'gerrit.example.com', user: 'u', token: 't', fetch, ...o }).get('/x'),
      sourcehut: (fetch, o) => new SourceHut({ host: 'git.sr.ht', token: 't', fetch, ...o }).gql('{ x }', {}),
      generic: (fetch, o) => new ApiClient({ base: 'https://api.example.com', headers: {}, fetch, ...o }).json('/x'),
    };
    for (const [name, call] of Object.entries(calls)) {
      const c = clock(HOUR);
      await call(
        script(retryAfter(3000), () => json({ data: {} })),
        c.opts,
      );
      expect([name, c.sleeps]).toEqual([name, [3000]]);
    }
  });
});

// ---------------------------------------------------------------- repetidos

/** A server that answers by address; anything unforeseen is an empty list. */
const routes = (table: [RegExp, (url: URL, body: string) => Response][]) =>
  (async (u: string, i?: RequestInit) => {
    const url = new URL(u);
    return table.find(([re]) => re.test(url.pathname + url.search))?.[1](url, String(i?.body ?? '')) ?? json([]);
  }) as typeof fetch;
const when = '2026-04-01T10:00:00Z';
const ctx = { visibility: 'all' as const, env: {} };
const filter = ConfigSchema.parse({ sources: [{ type: 'github', org: 'acme' }] }).sources[0]!;
const repos = (filter as SourceOf<'github'>).repos;

describe('what comes out in two pages is counted once', () => {
  it('GitHub: pull requests e incidencias', async () => {
    const page = (field: string, node: object) => (body: string) => {
      const { variables } = JSON.parse(body) as { variables: { after: string | null } };
      return json({
        data: {
          repository: { [field]: { pageInfo: { hasNextPage: !variables.after, endCursor: 'c' }, nodes: [node] } },
        },
      });
    };
    const pr = page('pullRequests', {
      number: 1,
      createdAt: when,
      updatedAt: when,
      mergedAt: null,
      closedAt: null,
      state: 'OPEN',
      additions: 1,
      deletions: 0,
      author: { login: 'ana' },
      reviews: { nodes: [] },
    });
    const issue = page('issues', {
      number: 2,
      createdAt: when,
      updatedAt: when,
      closedAt: null,
      author: { login: 'ana' },
    });
    const fetch = routes([
      [
        /orgs\/acme\/repos/,
        () => json([{ name: 'app', private: false, archived: false, fork: false, owner: { login: 'acme' } }]),
      ],
      [/languages/, () => json({})],
      [
        /graphql/,
        (_u, body) =>
          body.includes('pullRequests')
            ? pr(body)
            : body.includes('issues(')
              ? issue(body)
              : json({ data: { repository: null } }),
      ],
    ]);
    const got = await collectGitHubOrg(new GitHub({ token: 't', fetch }), filter as SourceOf<'github'>, {
      visibility: 'all',
    });
    expect([got.get('ana')!.pulls.length, got.get('ana')!.issues.length]).toEqual([1, 1]);
  });
  it('GitLab: merge requests, incidencias y pipelines', async () => {
    const twice = (item: object) => (u: URL) =>
      json([item], { headers: u.searchParams.get('page') === '1' ? { 'x-next-page': '2' } : {} });
    const src = ConfigSchema.parse({ sources: [{ type: 'gitlab', host: 'gitlab.example.com', groups: ['team'] }] })
      .sources[0] as SourceOf<'gitlab'>;
    const fetch = routes([
      [
        /groups\/team\/projects/,
        () => json([{ id: 1, path: 'app', path_with_namespace: 'team/app', visibility: 'private', archived: false }]),
      ],
      [/members/, () => json([{ username: 'ana', name: 'Ana' }])],
      [
        /repository\/commits/,
        () =>
          json([
            {
              id: 'c1',
              committed_date: when,
              message: 'm',
              author_name: 'Ana',
              author_email: 'a@x.io',
              parent_ids: [],
            },
          ]),
      ],
      [/notes/, () => json([])],
      [
        /merge_requests/,
        twice({
          iid: 4,
          created_at: when,
          merged_at: null,
          closed_at: null,
          state: 'opened',
          author: { username: 'ana' },
        }),
      ],
      [/issues/, twice({ iid: 5, created_at: when, closed_at: null, author: { username: 'ana' } })],
      [/pipelines/, twice({ id: 9, status: 'success', sha: 'c1', ref: 'main', created_at: when })],
    ]);
    const { people } = await collectGitLabGroups(new GitLab({ host: 'gitlab.example.com', token: 't', fetch }), src, {
      visibility: 'all',
    });
    const ana = people.get('ana')!;
    expect([ana.pulls.length, ana.issues.length, ana.pipelines.length]).toEqual([1, 1, 1]);
  });
  it('Gitea: pull requests e incidencias', async () => {
    const twice = (item: object) => (u: URL) =>
      json([item], {
        headers:
          u.searchParams.get('page') === '1'
            ? { link: `<https://git.example.com${u.pathname}?page=2>; rel="next"` }
            : { link: '' },
      });
    const fetch = routes([
      [
        /orgs\/acme\/repos/,
        () =>
          json([
            {
              name: 'app',
              full_name: 'acme/app',
              owner: { login: 'acme' },
              private: false,
              archived: false,
              fork: false,
            },
          ]),
      ],
      [/reviews/, () => json([])],
      [
        /\/pulls/,
        twice({
          number: 1,
          state: 'open',
          merged: false,
          merged_at: null,
          closed_at: null,
          created_at: when,
          updated_at: when,
          user: { login: 'ana' },
        }),
      ],
      [/\/issues/, twice({ number: 2, created_at: when, updated_at: when, closed_at: null, user: { login: 'ana' } })],
    ]);
    const res = await collectGiteaWith(
      new Gitea({ host: 'git.example.com', token: 't', fetch }),
      'git.example.com',
      ['acme'],
      repos,
      'gitea',
      ctx,
    );
    const ana = [...res.events.values()][0]!;
    expect([ana.pulls.length, ana.issues.length]).toEqual([1, 1]);
  });
  it('Bitbucket Cloud: pull requests, incidencias y pipelines', async () => {
    const user = { account_id: 'ana' };
    const twice = (item: object) => (u: URL) =>
      json({ values: [item], ...(u.searchParams.get('n') ? {} : { next: `${u.href}&n=2` }) });
    const fetch = routes([
      [/\/commits/, () => json({ values: [] })],
      [/pullrequests/, twice({ id: 1, state: 'OPEN', created_on: when, updated_on: when, author: user })],
      [/issues/, twice({ id: 2, state: 'new', created_on: when, updated_on: when, reporter: user })],
      [
        /pipelines/,
        twice({
          uuid: '{p}',
          created_on: when,
          state: { name: 'COMPLETED', result: { name: 'SUCCESSFUL' } },
          creator: user,
        }),
      ],
      [/repositories\/acme\?/, () => json({ values: [{ slug: 'app', full_name: 'acme/app', is_private: false }] })],
    ]);
    const res = await collectBitbucketWith(new Bitbucket({ token: 't', fetch }), 'acme', repos, false, ctx);
    const ana = [...res.events.values()][0]!;
    expect([ana.pulls.length, ana.issues.length, ana.pipelines.length]).toEqual([1, 1, 1]);
  });
  it('Bitbucket Server: pull requests', async () => {
    const t = Date.parse(when);
    const fetch = routes([
      [
        /pull-requests/,
        (u) =>
          json({
            values: [{ id: 1, state: 'OPEN', createdDate: t, updatedDate: t, author: { user: { slug: 'ana' } } }],
            isLastPage: u.searchParams.get('start') === '1',
            nextPageStart: 1,
          }),
      ],
      [/commits/, () => json({ values: [], isLastPage: true })],
      [
        /projects\/P\/repos\?/,
        () => json({ values: [{ slug: 'app', name: 'app', project: { key: 'P' } }], isLastPage: true }),
      ],
    ]);
    const res = await collectBitbucketServerWith(
      new BitbucketServer({ host: 'bb.example.com', token: 't', fetch }),
      'bb.example.com',
      ['P'],
      repos,
      ctx,
    );
    expect([...res.events.values()][0]!.pulls).toHaveLength(1);
  });
  it('Azure DevOps: pull requests y pipelines', async () => {
    const one = { pullRequestId: 1, status: 'active', createdBy: { uniqueName: 'ana@x.io' }, creationDate: when };
    const fetch = routes([
      [/_apis\/projects/, () => json({ value: [{ id: 'p', name: 'P', visibility: 'private' }] })],
      [/commits/, () => json({ value: [] })],
      [
        /pullrequests/,
        (u) => json({ value: u.searchParams.get('$skip') === '0' ? Array.from({ length: 100 }, () => one) : [one] }),
      ],
      [
        /build\/builds/,
        (u) =>
          json(
            {
              value: [
                {
                  id: 7,
                  status: 'completed',
                  result: 'succeeded',
                  queueTime: when,
                  requestedFor: { uniqueName: 'ana@x.io' },
                },
              ],
            },
            { headers: u.searchParams.has('continuationToken') ? {} : { 'x-ms-continuationtoken': 't' } },
          ),
      ],
      [/git\/repositories/, () => json({ value: [{ id: 'r', name: 'app' }] })],
    ]);
    const res = await collectAzureWith(
      new AzureDevOps({ host: 'dev.azure.com', organization: 'acme', token: 't', fetch }),
      'dev.azure.com',
      [],
      repos,
      ctx,
    );
    const ana = [...res.events.values()][0]!;
    expect([ana.pulls.length, ana.pipelines.length]).toEqual([1, 1]);
  });
  it('Gerrit: changes', async () => {
    const change = {
      _number: 1,
      status: 'NEW',
      created: '2026-04-01 10:00:00.000000000',
      updated: '2026-04-01 10:00:00.000000000',
      owner: { username: 'ana' },
    };
    const fetch = routes([
      [/changes/, (u) => json([{ ...change, _more_changes: u.searchParams.get('S') === '0' }])],
      [/projects\/\?/, () => json({ app: {} })],
    ]);
    const res = await collectGerritWith(
      new Gerrit({ host: 'gerrit.example.com', user: 'u', token: 't', fetch }),
      'gerrit.example.com',
      repos,
      ctx,
    );
    expect([...res.events.values()][0]!.pulls).toHaveLength(1);
  });
});
