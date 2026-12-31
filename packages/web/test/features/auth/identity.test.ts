import { describe, expect, it } from 'vitest';
import { azureIdentity, encryptJSON, decryptJSON } from '@git-wrapped/core';
import { createVault, sealAccess } from '../../../src/features/auth/keystore';
import { completeSignIn, prepareSignIn } from '../../../src/features/auth/oauth';
import { findRow, isAdmin, resolveRoles } from '../../../src/features/auth/roles';
import { expiredSession, loadSession, saveSession } from '../../../src/features/auth/session';
import type { Session, Store } from '../../../src/features/auth/session.types';
import { releaseToken, revokeToken } from '../../../src/features/auth/tokens';
import { openPr } from '../../../src/features/admin/shared/pr';
import type { AuthConfig, IndexRow } from '../../../src/data/site.types';

const mem = (): Store & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
const session = (over: Partial<Session>): Session => ({
  provider: 'github',
  login: 'ana',
  name: 'Ana',
  token: 'tok',
  expiresAt: Date.now() + 3600_000,
  ...over,
});
const row = (id: string, accounts: IndexRow['accounts']): IndexRow => ({
  id,
  name: id,
  commits: 1,
  years: [2026],
  accounts,
});

describe('a login taken over by somebody else', () => {
  const rows = [row('ana', [{ platform: 'github', login: 'ana', uid: '1' }])];
  it('finds no file for another id, and follows a renamed account', () => {
    expect(findRow(rows, session({ uid: '2' }))).toBeNull();
    expect(findRow(rows, session({}))).toBeNull();
    expect(findRow(rows, session({ uid: '1' }))?.id).toBe('ana');
    expect(findRow(rows, session({ login: 'ana-renamed', uid: '1' }))?.id).toBe('ana');
  });
  it('does not administer when the ids of the entry are published', () => {
    const cfg = { admins: ['ana'], adminIds: { ana: ['1'] } };
    expect(resolveRoles(cfg, session({ uid: '2' }))).toEqual(['person']);
    expect(isAdmin(cfg.admins, session({}), cfg.adminIds)).toBe(false);
    expect(resolveRoles(cfg, session({ uid: '1' }))).toEqual(['person', 'admin']);
  });
});

describe('the same local part in another domain', () => {
  const eve = session({ provider: 'azure-devops', host: 'dev.azure.com', login: 'eve@intruder.example' });
  it('gives neither the file nor the administration', () => {
    // What a site publishes of an e-mail account: the local part only, with or without an id.
    const rows = [
      row('eve', [{ platform: 'azure-devops', login: 'eve' }]),
      row('eve2', [{ platform: 'azure-devops', login: 'eve', uid: 'other' }]),
    ];
    expect(findRow(rows, eve)).toBeNull();
    expect(findRow(rows, { ...eve, uid: 'mine' })).toBeNull();
    expect(findRow([rows[0] as IndexRow], { ...eve, login: 'eve@example.com' })).toBeNull();
    expect(isAdmin(['dev.azure.com/eve'], eve)).toBe(false);
    expect(isAdmin(['dev.azure.com/eve'], { ...eve, uid: 'mine' }, { 'dev.azure.com/eve': ['other'] })).toBe(false);
  });
});

describe('the identity of a session', () => {
  const auth: AuthConfig = {
    providers: [
      { type: 'github', clientId: 'gh', proxy: 'https://auth.example.com' },
      { type: 'azure-devops', clientId: 'az', tenant: 'organizations' },
    ],
  };
  it('GitHub keeps the numeric id of the profile', async () => {
    const store = mem();
    const u = new URL(
      await prepareSignIn(auth, { provider: 'github' }, { next: '#/', redirectUri: 'https://x.test/' }, store),
    );
    const f = (async (url: string) =>
      url.endsWith('/github/token')
        ? json({ access_token: 't' })
        : json({ login: 'ana', id: 41 })) as unknown as typeof fetch;
    const r = await completeSignIn({ kind: 'code', code: 'c', state: u.searchParams.get('state') as string }, auth, {
      store,
      fetch: f,
    });
    expect(r.ok && r.session.uid).toBe('41');
  });
  it('Azure DevOps keeps a hash of tenant and subject, never the pair', async () => {
    const store = mem();
    const u = new URL(
      await prepareSignIn(auth, { provider: 'azure-devops' }, { next: '#/', redirectUri: 'https://x.test/' }, store),
    );
    const claims = {
      aud: 'az',
      nonce: u.searchParams.get('nonce'),
      preferred_username: 'ana@contoso.com',
      tid: 'TENANT',
      oid: 'SUBJECT',
    };
    const jwt = `x.${btoa(JSON.stringify(claims)).replace(/=+$/, '')}.y`;
    const f = (async () => json({ access_token: 't', id_token: jwt })) as unknown as typeof fetch;
    const r = await completeSignIn({ kind: 'code', code: 'c', state: u.searchParams.get('state') as string }, auth, {
      store,
      fetch: f,
    });
    expect(r.ok && r.session.uid).toBe(await azureIdentity('tenant', 'subject'));
    expect(r.ok && r.session.uid).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('what a session keeps', () => {
  const key = 'A'.repeat(43);
  it('the key is stored as a CryptoKey that cannot be read back, never in the session', async () => {
    const vault = createVault(undefined);
    const expiresAt = Date.now() + 1000;
    const access = await sealAccess({ file: 'f1', key, admin: false }, expiresAt, vault);
    expect(access).toEqual({ file: 'f1', admin: false });
    const store = mem();
    saveSession(session({ access }), store);
    expect([...store.data.values()].join()).not.toContain(key);
    const kept = (await vault.get('f1')) as CryptoKey;
    expect(kept.extractable).toBe(false);
    await expect(crypto.subtle.exportKey('raw', kept)).rejects.toThrow();
    expect(await decryptJSON(await encryptJSON({ a: 1 }, key, 'f1'), kept, 'f1')).toEqual({ a: 1 });
    expect(await vault.get('f1', expiresAt)).toBeNull();
    await vault.clear();
    expect(await vault.get('f1')).toBeNull();
  });
  it('a key of an ended session is removed', async () => {
    const vault = createVault(undefined);
    await sealAccess({ file: 'old', key, admin: false }, 10, vault);
    await sealAccess({ file: 'new', key, admin: false }, 1000, vault);
    await vault.prune(100);
    expect(await vault.get('old', 0)).toBeNull();
    expect(await vault.get('new', 100)).not.toBeNull();
  });
  it('an ended session is found once so that its token can be revoked', () => {
    const store = mem();
    saveSession(session({ expiresAt: 100 }), store);
    expect(expiredSession(50, store)).toBeNull();
    expect(expiredSession(200, store)?.token).toBe('tok');
    expect(loadSession(200, store)).toBeNull();
    expect(expiredSession(200, store)).toBeNull();
  });
});

describe('provider tokens', () => {
  const auth: AuthConfig = {
    github: { clientId: 'gh', proxy: 'https://auth.example.com/' },
    gitlab: [{ host: 'gitlab.example.com', clientId: 'gl' }],
  };
  const spy = () => {
    const calls: { url: string; body: string }[] = [];
    const f = (async (url: string, init?: RequestInit) => {
      calls.push({ url, body: String(init?.body) });
      return json({});
    }) as unknown as typeof fetch;
    return { calls, f };
  };
  it('GitHub revokes through the service, which holds the secret; the browser sends no secret', async () => {
    const { calls, f } = spy();
    await revokeToken(session({}), auth, f);
    expect(calls).toEqual([{ url: 'https://auth.example.com/github/revoke', body: '{"token":"tok"}' }]);
  });
  it('GitLab revokes its own token and drops it, with the proof, once the identity is confirmed', () => {
    const { calls, f } = spy();
    const kept = releaseToken(session({ provider: 'gitlab', host: 'gitlab.example.com', proof: 'p' }), auth, f);
    expect(kept.token).toBe('');
    expect(kept).not.toHaveProperty('proof');
    expect(calls[0]?.url).toBe('https://gitlab.example.com/oauth/revoke');
    expect(calls[0]?.body).toBe('client_id=gl&token=tok');
  });
  it('only GitHub keeps its token; platforms without revocation are not called', async () => {
    const { calls, f } = spy();
    expect(releaseToken(session({}), auth, f).token).toBe('tok');
    expect(releaseToken(session({ provider: 'bitbucket' }), auth, f).token).toBe('');
    await revokeToken(session({ provider: 'gitea', host: 'git.example.com' }), auth, f);
    expect(calls).toEqual([]);
  });
  it('a failing revocation does not break signing out', async () => {
    await expect(
      revokeToken(session({}), auth, (async () => {
        throw new TypeError('down');
      }) as unknown as typeof fetch),
    ).resolves.toBeUndefined();
  });
});

describe('a pull request that fails halfway', () => {
  type Over = { put?: number; pulls?: number | 'lost'; tip?: string; open?: { html_url: string }[]; refs?: number };
  const github = (o: Over = {}) => {
    const calls: string[] = [];
    const f = (async (url: string, init?: RequestInit) => {
      const u = new URL(url);
      const method = init?.method ?? 'GET';
      const path = u.pathname.replace('/repos/o/r', '');
      calls.push(`${method} ${path}`);
      if (path === '') return json({ default_branch: 'main' });
      if (path === '/git/ref/heads/main') return json({ object: { sha: 'base' } });
      if (path === '/git/ref/heads/br') return json({ object: { sha: o.tip ?? 'c1' } });
      if (path.startsWith('/contents/') && method === 'GET') return json({ content: btoa('a'), sha: 'blob' });
      if (path.startsWith('/contents/')) return o.put ? json({}, o.put) : json({ commit: { sha: 'c1' } });
      if (path === '/git/refs') return json({}, o.refs ?? 201);
      if (path === '/git/refs/heads/br') return new Response(null, { status: 204 });
      if (method === 'GET') return json(o.open ?? []);
      if (o.pulls === 'lost') throw new TypeError('lost');
      return o.pulls ? json({}, o.pulls) : json({ html_url: 'https://github.com/o/r/pull/1' }, 201);
    }) as unknown as typeof fetch;
    return { calls, f };
  };
  const open = (o: Over, paths = ['a.yml', 'b.yml']) => {
    const g = github(o);
    return openPr({
      token: 't',
      repository: 'o/r',
      paths,
      merge: (_p, c) => `${c}!`,
      title: 'T',
      body: 'B',
      branch: 'br',
      fetch: g.f,
    }).then((r) => ({ r, deleted: g.calls.includes('DELETE /git/refs/heads/br'), calls: g.calls }));
  };
  it('deletes the branch it created when a later step fails', async () => {
    for (const o of [{ put: 409 }, { pulls: 422 }]) {
      const x = await open(o, ['a.yml']);
      expect(x.r.ok).toBe(false);
      expect(x.deleted, JSON.stringify(o)).toBe(o.pulls !== undefined);
    }
    // The second file fails after the first commit: the tip is that commit.
    const g = github({});
    let puts = 0;
    const f = (async (url: string, init?: RequestInit) =>
      init?.method === 'PUT' && ++puts === 2 ? json({}, 500) : g.f(url, init)) as typeof fetch;
    const r = await openPr({
      token: 't',
      repository: 'o/r',
      paths: ['a.yml', 'b.yml'],
      merge: (_p, c) => `${c}!`,
      title: 'T',
      body: 'B',
      branch: 'br',
      fetch: f,
    });
    expect(r.ok).toBe(false);
    expect(g.calls).toContain('DELETE /git/refs/heads/br');
  });
  it('never deletes a branch it did not create, or one somebody else has added to', async () => {
    const taken = await open({ refs: 422 });
    expect(taken.r).toEqual({ ok: false, reason: 'exists' });
    expect(taken.deleted).toBe(false);
    expect(taken.calls.some((c) => c.startsWith('PUT'))).toBe(false);
    const moved = await open({ pulls: 500, tip: 'someone-else' });
    expect(moved.r.ok).toBe(false);
    expect(moved.deleted).toBe(false);
  });
  it('keeps the branch of a pull request whose answer was lost', async () => {
    const x = await open({ pulls: 'lost', open: [{ html_url: 'https://github.com/o/r/pull/7' }] });
    expect(x.r).toEqual({ ok: true, url: 'https://github.com/o/r/pull/7' });
    expect(x.deleted).toBe(false);
    const none = await open({ pulls: 'lost' });
    expect(none.r).toEqual({ ok: false, reason: 'network' });
    expect(none.deleted).toBe(true);
  });
});
