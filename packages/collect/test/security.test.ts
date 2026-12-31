import { describe, expect, it } from 'vitest';
import { emptyEvents } from '@git-wrapped/core';
import { GitHub, GitLab, HttpError, assemblePeople, request } from '../src/node';

const res = (status: number, body = '', headers: Record<string, string> = {}) =>
  new Response(body, { status, headers });

describe('redirects', () => {
  it('does not forward the credentials to another server', async () => {
    const seen: string[] = [];
    const f = (async (u: string) => {
      seen.push(String(u));
      return res(302, '', { location: 'https://evil.example/steal' });
    }) as unknown as typeof fetch;
    await expect(
      request(f, 'https://gitlab.example.com/api/v4/user', { headers: { 'PRIVATE-TOKEN': 'glpat-secret-secret-1' } }),
    ).rejects.toThrow(/another server/);
    expect(seen).toEqual(['https://gitlab.example.com/api/v4/user']);
  });
  it('follows redirects of the same origin and limits them', async () => {
    let n = 0;
    const ok = (async (u: string) =>
      String(u).endsWith('/b') ? res(200, '{}') : res(301, '', { location: '/b' })) as unknown as typeof fetch;
    expect((await request(ok, 'https://h.example/a', {})).status).toBe(200);
    const loop = (async () => {
      n++;
      return res(302, '', { location: '/x' });
    }) as unknown as typeof fetch;
    await expect(request(loop, 'https://h.example/a', {})).rejects.toThrow(/redirects/);
    expect(n).toBeLessThanOrEqual(5);
  });
  it('the error message carries neither the query string nor tokens of the body', () => {
    const e = new HttpError(
      401,
      'https://api.example/x?access_token=abc123abc123',
      'Bad credentials for ghp_' + 'z'.repeat(30),
    );
    expect(e.message).not.toContain('abc123');
    expect(e.message).not.toContain('ghp_zzzz');
  });
});

describe('configuration entries in the URLs', () => {
  it('GitLab rejects servers with scheme, path or credentials', () => {
    for (const host of ['https://gitlab.com', 'evil.com/x#', 'user@evil.com', 'a b', ''])
      expect(() => new GitLab({ host, token: 't' }), host).toThrow();
    expect(() => new GitLab({ host: 'gitlab.example.com:8443', token: 't' })).not.toThrow();
  });
  it('GitHub encodes the organisation in the path', async () => {
    const urls: string[] = [];
    const f = (async (u: string) => {
      urls.push(String(u));
      return new Response('[]', { status: 200 });
    }) as unknown as typeof fetch;
    await new GitHub({ token: 't', fetch: f }).listOrgRepos('a/../../user?x=1');
    expect(urls[0]).toContain('/orgs/a%2F..%2F..%2Fuser%3Fx%3D1/repos');
  });
});

describe('identifiers of automatic people', () => {
  it('are safe as file names and unique', () => {
    const ev = () => {
      const e = emptyEvents();
      e.commits.push({
        repo: 'r',
        sha: 'a',
        date: '2026-01-01T00:00:00Z',
        additions: 1,
        deletions: 0,
        files: 1,
        message: 'm',
        langs: {},
        merge: false,
      });
      return e;
    };
    const data = new Map([
      ['github:..', ev()],
      ['github:a/b', ev()],
      ['email:../../x@y.z', ev()],
      ['github:ana', ev()],
      ['gitlab:h:ana', ev()],
    ]);
    const ids = assemblePeople(data, [], { mode: 'all-contributors', exclude: [] }).map((a) => a.person.id);
    expect(ids).toHaveLength(5);
    for (const id of ids) expect(id, id).toMatch(/^[A-Za-z0-9_][A-Za-z0-9._-]*$/);
    expect(new Set(ids.map((i) => i.toLowerCase())).size).toBe(5);
    expect(ids.join()).not.toContain('..');
  });
});

describe('e-mail addresses', () => {
  it('an automatic person that only has an e-mail does not publish it in its name, account or identifier', () => {
    const e = emptyEvents();
    e.commits.push({
      repo: 'r',
      sha: 'a',
      date: '2026-01-01T00:00:00Z',
      additions: 1,
      deletions: 0,
      files: 1,
      message: 'm',
      langs: {},
      merge: false,
    });
    const out = assemblePeople(new Map([['email:ana.dev@empresa.io', e]]), [], {
      mode: 'all-contributors',
      exclude: [],
    });
    expect(JSON.stringify(out[0]?.person)).not.toMatch(/@|empresa/);
    expect(out[0]?.person.name).toBe('ana.dev');
  });
});
