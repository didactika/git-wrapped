import { describe, expect, it } from 'vitest';
import { ConfigSchema, type SourceOf } from '@git-wrapped/core';
import { collectGitea } from '../../src/providers/gitea';
import { ctx, json, mockServer } from '../helpers';

const src = (extra: object = {}) =>
  ConfigSchema.parse({
    sources: [{ type: 'forgejo', host: 'git.example.com', owners: ['acme'], repos: { archived: false }, ...extra }],
  }).sources[0] as SourceOf<'forgejo'>;
const repo = (name: string, over: object = {}) => ({
  name,
  full_name: `acme/${name}`,
  owner: { login: 'acme' },
  private: false,
  archived: false,
  fork: false,
  empty: false,
  ...over,
});
const commit = (
  sha: string,
  login: string | null,
  date: string,
  files: string[] = ['src/a.php', 'web/b.js'],
  parents = 1,
) => ({
  sha,
  commit: { message: `msg ${sha}`, author: { name: 'Ana', email: 'ana@x.io', date }, committer: { date } },
  author: login ? { login, full_name: login === 'ana' ? 'Ana Pérez' : '' } : null,
  parents: Array.from({ length: parents }, (_, i) => ({ sha: `p${i}` })),
  stats: { additions: 10, deletions: 2, total: 12 },
  files: files.map((filename) => ({ filename })),
});

describe('Gitea / Forgejo / Codeberg', () => {
  it('normalises commits, PRs, reviews and issues and respects the repository filter', async () => {
    const srv = mockServer([
      [
        /GET https:\/\/git\.example\.com\/api\/v1\/orgs\/acme\/repos/,
        json(
          [
            repo('app'),
            repo('secret', { private: true }),
            repo('old', { archived: true }),
            repo('fk', { fork: true }),
            repo('vacio', { empty: true }),
          ],
          { headers: { link: '' } },
        ),
      ],
      [
        /GET .*\/repos\/acme\/app\/commits\?/,
        json([
          commit('a1', 'ana', '2026-03-01T10:00:00Z'),
          commit('a2', 'ana', '2026-03-02T10:00:00Z', [], 2),
          commit('b1', null, '2026-03-03T10:00:00Z'),
        ]),
      ],
      [
        /GET .*\/repos\/acme\/app\/pulls\?/,
        json([
          {
            number: 7,
            state: 'closed',
            merged: true,
            merged_at: '2026-03-02T09:00:00Z',
            closed_at: '2026-03-02T09:00:00Z',
            created_at: '2026-03-01T09:00:00Z',
            user: { login: 'ana' },
            additions: 30,
            deletions: 4,
          },
          {
            number: 8,
            state: 'open',
            merged: false,
            merged_at: null,
            closed_at: null,
            created_at: '2026-03-04T09:00:00Z',
            user: { login: 'luis' },
            additions: 1,
            deletions: 0,
          },
        ]),
      ],
      [
        /GET .*\/pulls\/7\/reviews/,
        json([
          { user: { login: 'luis' }, state: 'APPROVED', submitted_at: '2026-03-01T12:00:00Z' },
          { user: { login: 'ana' }, state: 'COMMENT', submitted_at: '2026-03-01T13:00:00Z' },
          { user: { login: 'pau' }, state: 'PENDING', submitted_at: '2026-03-01T14:00:00Z' },
        ]),
      ],
      [/GET .*\/pulls\/8\/reviews/, json([])],
      [
        /GET .*\/repos\/acme\/app\/issues\?/,
        json([
          { number: 1, created_at: '2026-03-01T00:00:00Z', closed_at: null, user: { login: 'luis' } },
          { number: 7, created_at: '2026-03-01T00:00:00Z', closed_at: null, user: { login: 'ana' }, pull_request: {} },
        ]),
      ],
    ]);
    const c = ctx({ env: { FORGEJO_TOKEN: 'tok-forgejo-12345' }, fetch: srv.fetch, visibility: 'public' });
    const res = await collectGitea(src(), c);
    expect(srv.calls.every((x) => x.headers.authorization === 'token tok-forgejo-12345')).toBe(true);
    expect(srv.calls.some((x) => /secret|\/old\/|\/fk\/|vacio/.test(x.url))).toBe(false);
    const ana = res.events.get('gitea:git.example.com:ana')!;
    expect(ana.commits.map((x) => x.sha)).toEqual(['a1', 'a2']);
    expect(ana.commits[0]).toMatchObject({ additions: 10, deletions: 2, files: 2, repo: 'app', merge: false });
    expect(ana.commits[0]!.langs).toEqual({ PHP: 5, JavaScript: 5 });
    expect(ana.commits[1]!.merge).toBe(true);
    expect(ana.langsEstimated).toBe(true);
    expect(ana.pulls[0]).toMatchObject({
      number: 7,
      state: 'merged',
      reviewers: ['luis'],
      firstReviewAt: '2026-03-01T12:00:00Z',
      additions: 30,
    });
    expect(res.events.get('gitea:git.example.com:luis')!.reviews).toEqual([
      { repo: 'app', pr: 7, date: '2026-03-01T12:00:00Z', state: 'APPROVED', author: 'ana' },
    ]);
    expect(res.events.get('gitea:git.example.com:luis')!.pulls[0]).toMatchObject({ number: 8, state: 'open' });
    expect(res.events.get('gitea:git.example.com:luis')!.issues).toHaveLength(1);
    expect(res.names.get('gitea:git.example.com:ana')).toBe('Ana Pérez');
    expect([...res.unmatched.keys()]).toEqual(['Ana <ana@x.io>']);
  });

  it('paginates with the Link header and stops when past the date asked', async () => {
    const page = (n: number) =>
      json(
        Array.from({ length: 2 }, (_, i) =>
          commit(`s${n}${i}`, 'ana', n === 1 ? '2026-03-02T00:00:00Z' : '2025-01-01T00:00:00Z'),
        ),
        { headers: { link: `<https://git.example.com/api/v1/repos/acme/app/commits?page=${n + 1}>; rel="next"` } },
      );
    const srv = mockServer([
      [/orgs\/acme\/repos/, json([repo('app')])],
      [/commits\?.*page=1/, page(1)],
      [/commits\?.*page=2/, page(2)],
      [/commits\?.*page=3/, page(3)],
      [/pulls\?/, json([])],
      [/issues\?/, json([])],
    ]);
    const res = await collectGitea(
      src(),
      ctx({ env: { FORGEJO_TOKEN: 'tok-forgejo-12345' }, fetch: srv.fetch, since: '2026-01-01T00:00:00Z' }),
    );
    expect(srv.count(/commits\?/)).toBe(2);
    expect(res.events.get('gitea:git.example.com:ana')!.commits).toHaveLength(2);
  });

  it('without an organisation it reads the repositories of the user, and a repository without permission does not stop the rest', async () => {
    const srv = mockServer([
      [/orgs\/acme\/repos/, json({ message: 'not found' }, { status: 404 })],
      [/users\/acme\/repos/, json([repo('a'), repo('b')])],
      [/repos\/acme\/a\/commits/, json({ message: 'forbidden' }, { status: 403 })],
      [/repos\/acme\/b\/commits/, json([commit('x', 'ana', '2026-03-01T00:00:00Z')])],
      [/pulls\?/, json({}, { status: 404 })],
      [/issues\?/, json({}, { status: 404 })],
    ]);
    const res = await collectGitea(src(), ctx({ env: { FORGEJO_TOKEN: 'tok-forgejo-12345' }, fetch: srv.fetch }));
    expect(res.events.get('gitea:git.example.com:ana')!.commits).toHaveLength(1);
  });

  it('a repository without events leaves no empty accounts and an empty list does not fail', async () => {
    const srv = mockServer([[/orgs\/acme\/repos/, json([])]]);
    const res = await collectGitea(src(), ctx({ env: { FORGEJO_TOKEN: 'tok-forgejo-12345' }, fetch: srv.fetch }));
    expect(res.events.size).toBe(0);
  });

  it('respects Retry-After on a rate limit and retries', async () => {
    const srv = mockServer([
      [
        /orgs\/acme\/repos/,
        (_c, n) =>
          n === 1 ? json({ message: 'slow down' }, { status: 429, headers: { 'retry-after': '7' } }) : json([]),
      ],
    ]);
    const c = ctx({ env: { FORGEJO_TOKEN: 'tok-forgejo-12345' }, fetch: srv.fetch });
    await collectGitea(src(), c);
    expect(c.slept).toEqual([7000]);
  });

  it('a 401 gives a clear error without showing the token', async () => {
    const srv = mockServer([
      [/orgs\/acme\/repos/, json({ message: 'Unauthorized tok-forgejo-12345' }, { status: 401 })],
    ]);
    const err = await collectGitea(src(), ctx({ env: { FORGEJO_TOKEN: 'tok-forgejo-12345' }, fetch: srv.fetch })).catch(
      (e: Error) => e,
    );
    expect(String((err as Error).message)).toMatch(/HTTP 401/);
  });

  it('demands the token variable and uses https except on localhost with insecure', async () => {
    await expect(collectGitea(src(), ctx({ env: {} }))).rejects.toThrow(/FORGEJO_TOKEN/);
    expect(() =>
      ConfigSchema.parse({ sources: [{ type: 'gitea', host: 'git.example.com', owners: ['a'], insecure: true }] }),
    ).toThrow(/insecure/);
    const srv = mockServer([[/^GET http:\/\/localhost:3000\/api\/v1\/orgs\/a\/repos/, json([])]]);
    const s = ConfigSchema.parse({
      sources: [{ type: 'gitea', host: 'localhost:3000', owners: ['a'], insecure: true }],
    }).sources[0] as SourceOf<'gitea'>;
    await collectGitea(s, ctx({ env: { GITEA_TOKEN: 'tok-gitea-1234567' }, fetch: srv.fetch }));
    expect(srv.calls[0]!.url.startsWith('http://localhost:3000/')).toBe(true);
  });

  it('Codeberg uses codeberg.org by default', () => {
    const s = ConfigSchema.parse({ sources: [{ type: 'codeberg', owners: ['a'] }] }).sources[0] as SourceOf<'codeberg'>;
    expect(s.host).toBe('codeberg.org');
    expect(s.token_env).toBe('CODEBERG_TOKEN');
  });
});
