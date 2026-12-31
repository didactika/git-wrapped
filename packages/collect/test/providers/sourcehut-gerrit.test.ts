import { describe, expect, it } from 'vitest';
import { ConfigSchema, type SourceOf } from '@git-wrapped/core';
import { collectGerrit, gerritLogin, when } from '../../src/providers/gerrit';
import { collectSourceHut } from '../../src/providers/sourcehut';
import { basicAuth } from '../../src/shared/api-client';
import { ctx, json, mockServer } from '../helpers';

const sh = (extra: object = {}) =>
  ConfigSchema.parse({ sources: [{ type: 'sourcehut', users: ['~ana'], ...extra }] })
    .sources[0] as SourceOf<'sourcehut'>;
const DIFF = `diff --git a/src/a.php b/src/a.php
index 1..2 100644
--- a/src/a.php
+++ b/src/a.php
@@ -1,2 +1,4 @@
 <?php
-old
+one
+two
+three
diff --git a/web/b.js b/web/b.js
new file mode 100644
--- /dev/null
+++ b/web/b.js
@@ -0,0 +1,2 @@
+a
+b
`;

describe('SourceHut (git.sr.ht, GraphQL)', () => {
  const gql = (q: string) => (c: { body?: string }) =>
    (JSON.parse(c.body ?? '{}') as { query: string }).query.includes(q);
  const server = () =>
    mockServer([
      [
        /POST https:\/\/git\.sr\.ht\/query/,
        (c) => {
          const body = JSON.parse(c.body ?? '{}') as { query: string; variables: Record<string, unknown> };
          if (gql('repositories(')(c)) {
            expect(body.variables.username).toBe('ana');
            return json({
              data: {
                user: {
                  repositories: {
                    results: [
                      { rid: 'r1', name: 'app', visibility: 'PUBLIC' },
                      { rid: 'r2', name: 'priv', visibility: 'PRIVATE' },
                      { rid: 'r3', name: 'unl', visibility: 'UNLISTED' },
                    ],
                    cursor: null,
                  },
                },
              },
            });
          }
          if (body.variables.rid === 'r1') {
            return body.variables.cursor
              ? json({ data: { repository: { log: { results: [], cursor: null } } } })
              : json({
                  data: {
                    repository: {
                      log: {
                        results: [
                          {
                            id: 'h1',
                            author: { name: 'Ana', email: 'Ana@x.io', time: '2026-03-01T10:00:00Z' },
                            committer: { name: 'Ana', email: 'ana@x.io', time: '2026-03-01T10:00:00Z' },
                            message: 'feat: x',
                            parents: [{ id: 'h0' }],
                            diff: DIFF,
                          },
                          {
                            id: 'h2',
                            author: { name: 'Pau', email: 'pau@x.io', time: '2026-03-02T10:00:00Z' },
                            committer: { name: 'Pau', email: 'pau@x.io', time: '2026-03-02T10:00:00Z' },
                            message: 'Merge',
                            parents: [{ id: 'h0' }, { id: 'h1' }],
                            diff: '',
                          },
                        ],
                        cursor: 'c2',
                      },
                    },
                  },
                });
          }
          return json({ data: { repository: null } });
        },
      ],
    ]);

  it('reads repositories and log through GraphQL, with lines per language from the diff', async () => {
    const srv = server();
    const res = await collectSourceHut(
      sh(),
      ctx({
        env: { SOURCEHUT_TOKEN: 'srht-token-123456' },
        fetch: srv.fetch,
        visibility: 'public',
        aliases: new Map([
          ['ana@x.io', 'ana'],
          ['ana', 'ana'],
        ]),
      }),
    );
    expect(srv.calls.every((c) => c.headers.authorization === 'Bearer srht-token-123456')).toBe(true);
    const ana = res.events.get('sourcehut:sr.ht:ana')!;
    expect(ana.commits).toHaveLength(1);
    expect(ana.commits[0]).toMatchObject({
      sha: 'h1',
      additions: 5,
      deletions: 1,
      files: 2,
      repo: 'app',
      merge: false,
    });
    expect(ana.commits[0]!.langs).toEqual({ PHP: 3, JavaScript: 2 });
    // Without an alias, the author is identified by the local part of the e-mail and the e-mail is not published.
    const pau = res.events.get('email:pau@x.io')!;
    expect(pau.commits[0]!.merge).toBe(true);
    expect(res.names.get('email:pau@x.io')).toBe('Pau');
    expect(srv.calls.some((c) => (c.body ?? '').includes('r2'))).toBe(false);
  });

  it('a user that does not exist gives a clear error and the token is demanded', async () => {
    const srv = mockServer([[/./, json({ data: { user: null } })]]);
    await expect(
      collectSourceHut(sh(), ctx({ env: { SOURCEHUT_TOKEN: 'srht-token-123456' }, fetch: srv.fetch })),
    ).rejects.toThrow(/does not exist or the token cannot see it/);
    await expect(collectSourceHut(sh(), ctx({ env: {} }))).rejects.toThrow(/SOURCEHUT_TOKEN/);
  });

  it('GraphQL errors are shown without sensitive data', async () => {
    const srv = mockServer([[/./, json({ errors: [{ message: 'access denied' }] })]]);
    await expect(
      collectSourceHut(sh(), ctx({ env: { SOURCEHUT_TOKEN: 'srht-token-123456' }, fetch: srv.fetch })),
    ).rejects.toThrow(/access denied/);
  });

  it('uses the server of its own instance', async () => {
    const srv = mockServer([[/./, json({ data: { user: { repositories: { results: [], cursor: null } } } })]]);
    await collectSourceHut(
      sh({ host: 'srht.example.com' }),
      ctx({ env: { SOURCEHUT_TOKEN: 'srht-token-123456' }, fetch: srv.fetch }),
    );
    expect(srv.calls[0]!.url).toBe('https://git.srht.example.com/query');
  });
});

const ge = (extra: object = {}) =>
  ConfigSchema.parse({
    sources: [{ type: 'gerrit', host: 'gerrit.example.com', repos: { archived: false }, ...extra }],
  }).sources[0] as SourceOf<'gerrit'>;
const MAGIC = ")]}'\n";
const g = (body: unknown, init: { status?: number } = {}) =>
  new Response(MAGIC + JSON.stringify(body), {
    status: init.status ?? 200,
    headers: { 'content-type': 'application/json; charset=UTF-8' },
  });
const acct = (username: string, id: number, name = username) => ({
  _account_id: id,
  name,
  email: `${username}@x.io`,
  username,
});

describe('Gerrit (REST)', () => {
  const change = (
    n: number,
    status: string,
    owner: ReturnType<typeof acct>,
    votes: object[] = [],
    extra: object = {},
  ) => ({
    _number: n,
    project: 'tools/app',
    status,
    created: '2026-03-01 09:00:00.000000000',
    updated: '2026-03-02 09:00:00.000000000',
    submitted: status === 'MERGED' ? '2026-03-02 08:00:00.000000000' : undefined,
    insertions: 12,
    deletions: 3,
    owner,
    labels: { 'Code-Review': { all: votes } },
    current_revision: `rev${n}`,
    revisions: {
      [`rev${n}`]: {
        commit: {
          parents: [{ commit: 'p' }],
          author: { name: owner.name, email: owner.email, date: '2026-03-01 08:00:00.000000000' },
          committer: { date: '2026-03-01 08:00:00.000000000' },
          message: `change ${n}\n\nbody`,
        },
        files: {
          '/COMMIT_MSG': { lines_inserted: 9 },
          'src/a.php': { lines_inserted: 8, lines_deleted: 1 },
          'web/b.js': { lines_inserted: 4, lines_deleted: 2 },
        },
      },
    },
    ...extra,
  });
  const routes = () =>
    [
      [
        /GET https:\/\/gerrit\.example\.com\/a\/projects\/\?type=CODE&n=500&S=0$/,
        g({
          'tools/app': { id: 'tools%2Fapp' },
          'tools/old': { id: 'tools%2Fold', state: 'READ_ONLY' },
          priv: { id: 'priv' },
        }),
      ],
      [/GET https:\/\/gerrit\.example\.com\/projects\/tools%2Fapp$/, g({ id: 'tools%2Fapp' })],
      [
        /GET https:\/\/gerrit\.example\.com\/projects\/priv$/,
        g({ message: 'Authentication required' }, { status: 401 }),
      ],
      [
        /GET .*\/a\/changes\/\?q=project%3Atools%2Fapp.*S=0&/,
        g([
          change(1, 'MERGED', acct('ana', 1000, 'Ana P'), [
            { ...acct('luis', 1001), value: 2, date: '2026-03-01 12:00:00.000000000' },
            { ...acct('pau', 1002), value: 0, date: '2026-03-01 13:00:00.000000000' },
          ]),
          change(2, 'NEW', acct('luis', 1001), [
            { ...acct('ana', 1000), value: -1, date: '2026-03-03 12:00:00.000000000' },
          ]),
          { ...change(3, 'ABANDONED', acct('luis', 1001)), _more_changes: true },
        ]),
      ],
      [
        /GET .*\/a\/changes\/\?q=project%3Atools%2Fapp.*S=3&/,
        g([change(4, 'MERGED', acct('luis', 1001), [], { created: '2025-01-01 00:00:00.000000000' })]),
      ],
      [/GET .*\/a\/changes\/\?q=project%3A(priv|tools%2Fold)/, g([])],
    ] as [RegExp, Response][];

  it('turns changes into pull requests, votes into reviews and merged changes into commits with exact lines', async () => {
    const srv = mockServer(routes());
    const res = await collectGerrit(
      ge(),
      ctx({ env: { GERRIT_USER: 'bot', GERRIT_TOKEN: 'http-pass-1234567' }, fetch: srv.fetch, visibility: 'all' }),
    );
    expect(srv.calls[0]!.headers.authorization).toBe(basicAuth('bot', 'http-pass-1234567'));
    const ana = res.events.get('gerrit:gerrit.example.com:ana')!;
    expect(ana.commits).toHaveLength(1);
    expect(ana.commits[0]).toMatchObject({
      sha: 'rev1',
      additions: 12,
      deletions: 3,
      files: 2,
      date: '2026-03-02T08:00:00.000Z',
      repo: 'tools/app',
      merge: false,
    });
    expect(ana.commits[0]!.langs).toEqual({ PHP: 8, JavaScript: 4 });
    expect(ana.pulls[0]).toMatchObject({
      number: 1,
      state: 'merged',
      reviewers: ['luis'],
      firstReviewAt: '2026-03-01T12:00:00.000Z',
      additions: 12,
    });
    const luis = res.events.get('gerrit:gerrit.example.com:luis')!;
    expect(luis.reviews).toMatchObject([{ pr: 1, state: 'APPROVED', author: 'ana' }]);
    expect(luis.pulls.map((p) => p.state)).toEqual(['open', 'closed', 'merged']);
    expect(res.events.get('gerrit:gerrit.example.com:ana')!.reviews).toMatchObject([
      { pr: 2, state: 'CHANGES_REQUESTED' },
    ]);
    expect(luis.commits.map((c) => c.sha)).toEqual(['rev4']);
  });

  it('with public visibility it only reads the projects an anonymous user can see and with since filters by date', async () => {
    const srv = mockServer(routes());
    const res = await collectGerrit(
      ge(),
      ctx({
        env: { GERRIT_USER: 'bot', GERRIT_TOKEN: 'http-pass-1234567' },
        fetch: srv.fetch,
        visibility: 'public',
        since: '2026-01-01T00:00:00Z',
      }),
    );
    expect(srv.count(/changes\/\?q=project%3Apriv/)).toBe(0);
    expect(srv.count(/changes\/\?q=project%3Atools%2Fold/)).toBe(0);
    const anon = srv.calls.filter((c) => /gerrit\.example\.com\/projects\//.test(c.url));
    expect(anon.length).toBeGreaterThan(0);
    expect(anon.every((c) => !c.headers.authorization)).toBe(true);
    // Change 4 was created in 2025 and merged in 2026: its commit belongs to the period.
    expect(res.events.get('gerrit:gerrit.example.com:luis')!.commits.map((c) => c.sha)).toEqual(['rev4']);
    const later = await collectGerrit(
      ge(),
      ctx({
        env: { GERRIT_USER: 'bot', GERRIT_TOKEN: 'http-pass-1234567' },
        fetch: mockServer(routes()).fetch,
        visibility: 'public',
        since: '2026-03-03T00:00:00Z',
      }),
    );
    expect(later.events.size).toBe(0);
    expect(srv.calls.find((c) => c.url.includes('changes'))!.url).toContain('after%3A2026-01-01');
  });

  it('demands user and password, and a 401 does not show the password', async () => {
    await expect(collectGerrit(ge(), ctx({ env: { GERRIT_TOKEN: 'x'.repeat(10) } }))).rejects.toThrow(/GERRIT_USER/);
    await expect(collectGerrit(ge(), ctx({ env: { GERRIT_USER: 'u' } }))).rejects.toThrow(/GERRIT_TOKEN/);
    const bad = mockServer([[/./, new Response('Unauthorized http-pass-1234567', { status: 401 })]]);
    const err = await collectGerrit(
      ge(),
      ctx({ env: { GERRIT_USER: 'u', GERRIT_TOKEN: 'http-pass-1234567' }, fetch: bad.fetch }),
    ).catch((e: Error) => e);
    expect(String((err as Error).message)).toMatch(/HTTP 401/);
  });

  it('turns Gerrit dates into ISO', () => {
    expect(when('2026-03-01 09:00:00.000000000')).toBe('2026-03-01T09:00:00.000Z');
    expect(when('2026-03-01 09:00:00')).toBe('2026-03-01T09:00:00.000Z');
    expect(when(undefined)).toBeNull();
    expect(when('not a date')).toBeNull();
  });

  it('with a context path the API hangs from it', async () => {
    const srv = mockServer([[/./, g({})]]);
    await collectGerrit(
      ge({ context_path: '/r' }),
      ctx({ env: { GERRIT_USER: 'u', GERRIT_TOKEN: 'http-pass-1234567' }, fetch: srv.fetch }),
    );
    expect(srv.calls[0]!.url).toBe('https://gerrit.example.com/r/a/projects/?type=CODE&n=500&S=0');
  });
});

describe('Gerrit: identity', () => {
  it('without username the account number is used, never the local part of the e-mail', () => {
    expect(gerritLogin({ _account_id: 7, email: 'ana@x.io' })).toBe('7');
    expect(gerritLogin({ email: 'ana@x.io' })).toBeUndefined();
  });
});
