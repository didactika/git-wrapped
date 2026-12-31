import { describe, expect, it } from 'vitest';
import { ConfigSchema, type SourceOf } from '@git-wrapped/core';
import { collectBitbucket, collectBitbucketServer } from '../../src/providers/bitbucket';
import { ctx, json, mockServer } from '../helpers';

const cloud = (extra: object = {}) =>
  ConfigSchema.parse({ sources: [{ type: 'bitbucket', workspace: 'acme', ...extra }] })
    .sources[0] as SourceOf<'bitbucket'>;
const u = (nickname: string, display = nickname === 'ana' ? 'Ana P' : nickname) => ({
  nickname,
  display_name: display,
  account_id: `acc-${nickname}`,
  uuid: `{${nickname}}`,
  type: 'user',
});
const W = 'https://api.bitbucket.org/2.0';

describe('Bitbucket Cloud (API 2.0)', () => {
  const routes = () =>
    [
      [
        /GET .*\/repositories\/acme\?pagelen=100$/,
        json({
          pagelen: 100,
          values: [
            { slug: 'app', full_name: 'acme/app', is_private: false, has_issues: true, mainbranch: { name: 'main' } },
            { slug: 'hidden', full_name: 'acme/hidden', is_private: true },
            { slug: 'fork', full_name: 'acme/fork', is_private: false, parent: { slug: 'x' } },
          ],
          next: `${W}/repositories/acme?pagelen=100&page=2`,
        }),
      ],
      [
        /GET .*\/repositories\/acme\?pagelen=100&page=2/,
        json({
          values: [
            { slug: 'lib', full_name: 'acme/lib', is_private: false, has_issues: false, mainbranch: { name: 'main' } },
          ],
        }),
      ],
      [
        /GET .*\/repositories\/acme\/app\/commits\/main\?pagelen=100$/,
        json({
          values: [
            {
              hash: 'c1',
              date: '2026-03-01T10:00:00+00:00',
              message: 'feat: x',
              author: { raw: 'Ana <a@x.io>', user: u('ana') },
              parents: [{ hash: 'p' }],
            },
            {
              hash: 'c2',
              date: '2026-03-02T10:00:00+00:00',
              message: 'Merge',
              author: { raw: 'Ana <a@x.io>', user: u('ana') },
              parents: [{ hash: 'p' }, { hash: 'q' }],
            },
            {
              hash: 'c3',
              date: '2026-03-03T10:00:00+00:00',
              message: 'x',
              author: { raw: 'Visitante <v@x.io>' },
              parents: [{ hash: 'p' }],
            },
          ],
        }),
      ],
      [/GET .*\/repositories\/acme\/lib\/commits\/main\?pagelen=100$/, json({ values: [] })],
      [
        /GET .*\/repositories\/acme\/app\/diffstat\/c1\?pagelen=500/,
        json({
          values: [
            { status: 'added', lines_added: 7, lines_removed: 1, new: { path: 'src/a.php' }, old: null },
            {
              status: 'modified',
              lines_added: 3,
              lines_removed: 0,
              new: { path: 'web/b.js' },
              old: { path: 'web/b.js' },
            },
          ],
        }),
      ],
      [
        /GET .*\/repositories\/acme\/app\/pullrequests\?/,
        json({
          values: [
            {
              id: 4,
              state: 'MERGED',
              created_on: '2026-03-01T09:00:00Z',
              updated_on: '2026-03-02T09:00:00Z',
              author: u('ana'),
              reviewers: [u('luis')],
              participants: [
                { user: u('luis'), role: 'REVIEWER', approved: true, participated_on: '2026-03-01T12:00:00Z' },
                { user: u('ana'), role: 'PARTICIPANT', approved: false, participated_on: null },
              ],
            },
            {
              id: 5,
              state: 'DECLINED',
              created_on: '2026-03-04T09:00:00Z',
              updated_on: '2026-03-05T09:00:00Z',
              author: u('luis'),
              reviewers: [],
              participants: [],
            },
            {
              id: 6,
              state: 'OPEN',
              created_on: '2026-03-06T09:00:00Z',
              updated_on: '2026-03-06T09:00:00Z',
              author: u('luis'),
              reviewers: [u('ana')],
              participants: [],
            },
          ],
        }),
      ],
      [
        /GET .*\/repositories\/acme\/app\/issues\?/,
        json({
          values: [
            {
              id: 1,
              state: 'resolved',
              created_on: '2026-03-01T00:00:00Z',
              updated_on: '2026-03-03T00:00:00Z',
              reporter: u('luis'),
            },
            {
              id: 2,
              state: 'new',
              created_on: '2026-03-02T00:00:00Z',
              updated_on: '2026-03-02T00:00:00Z',
              reporter: u('luis'),
            },
          ],
        }),
      ],
      [
        /GET .*\/repositories\/acme\/app\/pipelines\//,
        json({
          values: [
            {
              state: { name: 'COMPLETED', result: { name: 'SUCCESSFUL' } },
              created_on: '2026-03-01T10:20:00Z',
              build_seconds_used: 90,
              target: { commit: { hash: 'c1' }, ref_name: 'main' },
            },
            {
              state: { name: 'COMPLETED', result: { name: 'FAILED' } },
              created_on: '2026-03-01T10:05:00Z',
              build_seconds_used: 30,
              target: { commit: { hash: 'c1' }, ref_name: 'main' },
            },
            {
              state: { name: 'IN_PROGRESS' },
              created_on: '2026-03-09T10:05:00Z',
              target: { commit: { hash: 'c1' }, ref_name: 'main' },
            },
          ],
        }),
      ],
      [/GET .*\/repositories\/acme\/lib\/pullrequests/, json({ values: [] })],
      [/GET .*\/repositories\/acme\/lib\/pipelines/, json({ error: { message: 'forbidden' } }, { status: 403 })],
    ] as [RegExp, Response][];

  it('normalises commits with exact lines, PRs with reviews, issues and pipelines', async () => {
    const srv = mockServer(routes());
    const c = ctx({ env: { BITBUCKET_TOKEN: 'bb-token-12345678' }, fetch: srv.fetch, visibility: 'public' });
    const res = await collectBitbucket(cloud(), c);
    expect(srv.calls.every((x) => x.headers.authorization === 'Bearer bb-token-12345678')).toBe(true);
    expect(srv.calls.some((x) => /hidden|\/fork\//.test(x.url))).toBe(false);
    const ana = res.events.get('bitbucket:bitbucket.org:acc-ana')!;
    expect(ana.commits.map((x) => x.sha)).toEqual(['c1', 'c2']);
    expect(ana.commits[0]).toMatchObject({ additions: 10, deletions: 1, files: 2, repo: 'app' });
    expect(ana.commits[0]!.langs).toEqual({ PHP: 7, JavaScript: 3 });
    expect(ana.commits[1]).toMatchObject({ merge: true, additions: 0 });
    expect(srv.count(/diffstat\/c2/)).toBe(0);
    expect(ana.pulls[0]).toMatchObject({
      number: 4,
      state: 'merged',
      reviewers: ['acc-luis'],
      firstReviewAt: '2026-03-01T12:00:00Z',
      mergedAt: '2026-03-02T09:00:00Z',
    });
    const luis = res.events.get('bitbucket:bitbucket.org:acc-luis')!;
    expect(luis.reviews).toEqual([
      { repo: 'app', pr: 4, date: '2026-03-01T12:00:00Z', state: 'APPROVED', author: 'acc-ana' },
    ]);
    expect(luis.pulls.map((p) => p.state)).toEqual(['closed', 'open']);
    expect(luis.issues).toMatchObject([
      { number: 1, closedAt: '2026-03-03T00:00:00Z' },
      { number: 2, closedAt: null },
    ]);
    expect(ana.pipelines.map((p) => [p.status, !!p.fixed, p.durationSec])).toEqual([
      ['failed', false, 30],
      ['success', true, 90],
    ]);
    expect(res.names.get('bitbucket:bitbucket.org:acc-ana')).toBe('Ana P');
    expect([...res.unmatched.keys()]).toEqual(['Visitante <v@x.io>']);
    expect(srv.count(/lib\/issues/)).toBe(0);
  });

  it('with user and token it uses Basic and without line statistics asks for no diffstat', async () => {
    const srv = mockServer(routes());
    const c = ctx({
      env: { BITBUCKET_TOKEN: 'atatt-secret-12345678', BITBUCKET_USER: 'ana@example.org' },
      fetch: srv.fetch,
      visibility: 'public',
    });
    const res = await collectBitbucket(cloud({ user_env: 'BITBUCKET_USER', line_stats: false }), c);
    expect(srv.calls[0]!.headers.authorization).toBe(
      `Basic ${Buffer.from('ana@example.org:atatt-secret-12345678').toString('base64')}`,
    );
    expect(srv.count(/diffstat/)).toBe(0);
    expect(res.events.get('bitbucket:bitbucket.org:acc-ana')!.commits[0]).toMatchObject({ additions: 0, files: 0 });
  });

  it('does not follow a pagination that points to another server', async () => {
    const srv = mockServer([
      [/GET .*\/repositories\/acme\?/, json({ values: [], next: 'https://evil.example/2.0/repositories/acme?page=2' })],
      [/./, json({ values: [] })],
    ]);
    // Without values there is no next page: it is checked with a list that does have items.
    const bad = mockServer([
      [
        /GET .*\/repositories\/acme\?/,
        json({
          values: [{ slug: 'a', full_name: 'acme/a', is_private: false }],
          next: 'https://evil.example/2.0/repositories/acme?page=2',
        }),
      ],
      [/./, json({ values: [] })],
    ]);
    await expect(
      collectBitbucket(cloud(), ctx({ env: { BITBUCKET_TOKEN: 'bb-token-12345678' }, fetch: bad.fetch })),
    ).rejects.toThrow(/another server/);
    expect(bad.calls.some((x) => x.url.includes('evil.example'))).toBe(false);
    void srv;
  });

  it('401, 404 and rate limit with Retry-After', async () => {
    const e401 = mockServer([
      [/./, json({ error: { message: 'Token is invalid or expired bb-token-12345678' } }, { status: 401 })],
    ]);
    await expect(
      collectBitbucket(cloud(), ctx({ env: { BITBUCKET_TOKEN: 'bb-token-12345678' }, fetch: e401.fetch })),
    ).rejects.toThrow(/HTTP 401/);
    const e404 = mockServer([[/./, json({ error: { message: 'No workspace' } }, { status: 404 })]]);
    await expect(
      collectBitbucket(cloud(), ctx({ env: { BITBUCKET_TOKEN: 'bb-token-12345678' }, fetch: e404.fetch })),
    ).rejects.toThrow(/HTTP 404/);
    const lim = mockServer([
      [
        /./,
        (_c, n) =>
          n === 1
            ? json(
                { error: { message: 'Rate limit for this resource has been exceeded' } },
                { status: 429, headers: { 'retry-after': '3' } },
              )
            : json({ values: [] }),
      ],
    ]);
    const c = ctx({ env: { BITBUCKET_TOKEN: 'bb-token-12345678' }, fetch: lim.fetch });
    await collectBitbucket(cloud(), c);
    expect(c.slept).toEqual([3000]);
  });

  it('demands the token and, with user_env, also the user', async () => {
    await expect(collectBitbucket(cloud(), ctx({ env: {} }))).rejects.toThrow(/BITBUCKET_TOKEN/);
    await expect(
      collectBitbucket(cloud({ user_env: 'BITBUCKET_USER' }), ctx({ env: { BITBUCKET_TOKEN: 'bb-token-12345678' } })),
    ).rejects.toThrow(/BITBUCKET_USER/);
  });
});

describe('Bitbucket Server / Data Center (REST 1.0)', () => {
  const server = (extra: object = {}) =>
    ConfigSchema.parse({
      sources: [
        {
          type: 'bitbucket-server',
          host: 'bitbucket.example.com',
          context_path: '/bb',
          projects: ['PRJ'],
          repos: { archived: false },
          ...extra,
        },
      ],
    }).sources[0] as SourceOf<'bitbucket-server'>;
  const su = (slug: string, displayName = slug) => ({ slug, name: slug, displayName });
  const B = 'https://bitbucket.example.com/bb/rest/api/1.0';

  it('paginates with start and limit and normalises commits and pull requests', async () => {
    const srv = mockServer([
      [
        /GET .*\/projects\/PRJ\/repos\?limit=100&start=0$/,
        json({
          values: [
            { slug: 'app', name: 'app', project: { key: 'PRJ' }, public: true },
            { slug: 'priv', name: 'priv', project: { key: 'PRJ' }, public: false },
          ],
          isLastPage: false,
          nextPageStart: 2,
        }),
      ],
      [
        /GET .*\/projects\/PRJ\/repos\?limit=100&start=2$/,
        json({
          values: [{ slug: 'arch', name: 'arch', project: { key: 'PRJ' }, public: true, archived: true }],
          isLastPage: true,
        }),
      ],
      [
        /GET .*\/repos\/app\/commits\?limit=100&start=0$/,
        json({
          values: [
            {
              id: 'k1',
              authorTimestamp: Date.parse('2026-03-01T10:00:00Z'),
              committerTimestamp: Date.parse('2026-03-01T10:00:00Z'),
              message: 'feat: x',
              author: { name: 'ana', emailAddress: 'ana@x.io', slug: 'ana', displayName: 'Ana P' },
              parents: [{ id: 'z' }],
            },
            {
              id: 'k2',
              authorTimestamp: Date.parse('2026-03-02T10:00:00Z'),
              message: 'merge',
              author: { name: 'ana', slug: 'ana' },
              parents: [{ id: 'z' }, { id: 'y' }],
            },
            {
              id: 'k3',
              authorTimestamp: Date.parse('2026-03-03T10:00:00Z'),
              message: 'ext',
              author: { name: 'Externo', emailAddress: 'e@x.io' },
              parents: [],
            },
          ],
          isLastPage: true,
        }),
      ],
      [
        /GET .*\/repos\/app\/pull-requests\?state=ALL&order=NEWEST&limit=100&start=0$/,
        json({
          values: [
            {
              id: 3,
              state: 'MERGED',
              createdDate: Date.parse('2026-03-01T09:00:00Z'),
              updatedDate: Date.parse('2026-03-02T09:00:00Z'),
              closedDate: Date.parse('2026-03-02T09:00:00Z'),
              author: { user: su('ana') },
              reviewers: [
                { user: su('luis'), approved: true, status: 'APPROVED' },
                { user: su('pau'), approved: false, status: 'UNAPPROVED' },
              ],
            },
            {
              id: 4,
              state: 'OPEN',
              createdDate: Date.parse('2026-03-05T09:00:00Z'),
              updatedDate: Date.parse('2026-03-05T09:00:00Z'),
              author: { user: su('luis') },
              reviewers: [],
            },
          ],
          isLastPage: true,
        }),
      ],
    ]);
    const res = await collectBitbucketServer(
      server(),
      ctx({ env: { BITBUCKET_SERVER_TOKEN: 'bbs-token-12345678' }, fetch: srv.fetch, visibility: 'public' }),
    );
    expect(srv.calls.every((x) => x.headers.authorization === 'Bearer bbs-token-12345678' && x.url.startsWith(B))).toBe(
      true,
    );
    expect(srv.calls.some((x) => /priv|arch/.test(x.url.replace('/projects/PRJ/repos?', '')))).toBe(false);
    const ana = res.events.get('bitbucket-server:bitbucket.example.com:ana')!;
    expect(ana.commits.map((c) => c.sha)).toEqual(['k1', 'k2']);
    expect(ana.commits[1]!.merge).toBe(true);
    expect(ana.pulls[0]).toMatchObject({ number: 3, state: 'merged', reviewers: ['luis'] });
    expect(res.events.get('bitbucket-server:bitbucket.example.com:luis')!.reviews).toHaveLength(1);
    expect([...res.unmatched.keys()]).toEqual(['Externo <e@x.io>']);
  });

  it('validates the server and the context path', () => {
    expect(() => server({ context_path: '/a/../b?x=1' })).toThrow(/context_path/);
    expect(() => server({ host: 'https://x.com' })).toThrow(/host/);
    expect(() => ConfigSchema.parse({ sources: [{ type: 'bitbucket-server', projects: ['A'] }] })).toThrow(/host/);
  });
});

describe('Bitbucket Cloud: the identity is account_id', () => {
  it('a copied nickname does not mix with another person’s account, and without account_id there is no identity', async () => {
    const author = (user: object) => ({ raw: 'X <x@x.io>', user });
    const commit = (hash: string, user: object) => ({
      hash,
      date: '2026-03-01T10:00:00Z',
      message: 'x',
      author: author(user),
      parents: [],
    });
    const srv = mockServer([
      [
        /repositories\/acme\?/,
        json({ values: [{ slug: 'app', full_name: 'acme/app', is_private: false, has_issues: false }] }),
      ],
      [
        /app\/commits/,
        json({
          values: [
            commit('c1', { account_id: '557058:uno', nickname: 'ana' }),
            commit('c2', { account_id: '557058:dos', nickname: 'ana' }),
            commit('c3', { nickname: '557058:uno' }),
          ],
        }),
      ],
      [/./, json({ values: [] })],
    ]);
    const res = await collectBitbucket(
      cloud({ line_stats: false }),
      ctx({ env: { BITBUCKET_TOKEN: 'bb-token-12345678' }, fetch: srv.fetch }),
    );
    expect([...res.events.keys()].sort()).toEqual([
      'bitbucket:bitbucket.org:557058:dos',
      'bitbucket:bitbucket.org:557058:uno',
    ]);
    expect(res.events.get('bitbucket:bitbucket.org:557058:uno')!.commits.map((c) => c.sha)).toEqual(['c1']);
    expect(res.unmatched.size).toBe(1);
  });
});
