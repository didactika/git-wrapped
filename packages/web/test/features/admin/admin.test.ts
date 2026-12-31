import { describe, expect, it } from 'vitest';
import { authPatch, draftsFrom, hasErrors, move, validateDrafts } from '../../../src/features/auth/draft';
import type { Draft } from '../../../src/features/auth/draft.types';
import { mergeConfig, openConfigPr } from '../../../src/features/admin/shared/configpr';

const gh: Draft = { type: 'github', label: '', host: '', clientId: 'id', proxy: 'https://auth.test/', visible: true };
const gl: Draft = {
  type: 'gitlab',
  label: 'Didactika',
  host: 'GitLab.Example.com',
  clientId: 'gl',
  proxy: '',
  visible: true,
};

describe('sign-in drafts', () => {
  it('validates fields and duplicates', () => {
    expect(hasErrors(validateDrafts([gh, gl]))).toBe(false);
    expect(validateDrafts([{ ...gh, clientId: '' }])[0]).toEqual({ clientId: 'required' });
    expect(validateDrafts([{ ...gh, proxy: 'http://x.test' }])[0]).toEqual({ proxy: 'url' });
    expect(validateDrafts([{ ...gl, host: 'not a host' }])[0]).toEqual({ host: 'host' });
    expect(validateDrafts([gl, gl])[1]).toEqual({ host: 'duplicate' });
    expect(validateDrafts([{ ...gl, label: 'x'.repeat(41) }])[0]).toEqual({ label: 'long' });
  });
  it('writes the auth section in snake case, with order and no secrets', () => {
    const p = authPatch([gl, { ...gh, visible: false }], 'https://k.test') as {
      auth: { providers: Record<string, unknown>[]; key_proxy: string };
    };
    expect(p.auth.providers[0]).toEqual({
      type: 'gitlab',
      label: 'Didactika',
      host: 'gitlab.example.com',
      client_id: 'gl',
      order: 1,
      visible: true,
    });
    expect(p.auth.providers[1]).toEqual({
      type: 'github',
      proxy: 'https://auth.test',
      client_id: 'id',
      order: 2,
      visible: false,
    });
    expect(p.auth.key_proxy).toBe('https://k.test');
  });
  it('reads the configuration back into drafts and moves items', () => {
    expect(draftsFrom({ github: { clientId: 'a', proxy: 'https://p.test' } })).toEqual([
      { type: 'github', label: '', host: '', clientId: 'a', proxy: 'https://p.test', visible: true },
    ]);
    expect(move([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
    expect(move([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
  });
});

describe('configuration pull request', () => {
  it('keeps comments and other keys when merging', () => {
    const out = mergeConfig('# my site\ntitle: Team\nauth:\n  github: { client_id: old, proxy: "https://p.test" }\n', {
      auth: { providers: [] },
    });
    expect(out).toContain('# my site');
    expect(out).toContain('title: Team');
    expect(out).not.toContain('old');
    expect(out).toContain('providers');
    expect(() => mergeConfig('a: [', {})).toThrow();
  });
  it('creates a branch, commits the merged file and opens the pull request without merging', async () => {
    const calls: { url: string; method: string; body?: string }[] = [];
    const f = (async (u: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      calls.push({ url: u, method, body: init?.body as string | undefined });
      if (u.endsWith('/repos/o/r')) return new Response(JSON.stringify({ default_branch: 'main' }));
      if (u.includes('/git/ref/heads/main')) return new Response(JSON.stringify({ object: { sha: 'abc' } }));
      if (u.includes('/contents/') && method === 'GET')
        return new Response(JSON.stringify({ content: btoa('title: T\n'), sha: 'fs' }));
      if (u.endsWith('/git/refs')) return new Response('{}', { status: 201 });
      if (u.includes('/contents/')) return new Response('{}', { status: 200 });
      return new Response(JSON.stringify({ html_url: 'https://github.com/o/r/pull/9' }), { status: 201 });
    }) as unknown as typeof fetch;
    const r = await openConfigPr({
      token: 'tok',
      repository: 'o/r',
      path: 'config/wrapped.yml',
      patch: { visibility: 'all' },
      title: 'T',
      body: 'B',
      branch: 'br',
      fetch: f,
    });
    expect(r).toEqual({ ok: true, url: 'https://github.com/o/r/pull/9' });
    const put = calls.find((c) => c.method === 'PUT');
    expect(JSON.parse(put?.body as string)).toMatchObject({ branch: 'br', sha: 'fs' });
    expect(atob(JSON.parse(put?.body as string).content)).toContain('visibility: all');
    expect(calls.some((c) => c.url.includes('/merge'))).toBe(false);
  });
  it('maps the failures of GitHub', async () => {
    const f = (async () => new Response('', { status: 403 })) as unknown as typeof fetch;
    expect(
      await openConfigPr({
        token: 't',
        repository: 'o/r',
        path: 'a.yml',
        patch: {},
        title: '',
        body: '',
        branch: 'b',
        fetch: f,
      }),
    ).toEqual({ ok: false, reason: 'forbidden' });
    expect(
      await openConfigPr({
        token: 't',
        repository: '../x',
        path: 'a.yml',
        patch: {},
        title: '',
        body: '',
        branch: 'b',
        fetch: f,
      }),
    ).toEqual({ ok: false, reason: 'notfound' });
  });
});
