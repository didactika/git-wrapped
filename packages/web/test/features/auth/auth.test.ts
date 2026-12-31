import { describe, expect, it } from 'vitest';
import { challengeS256, randomString } from '../../../src/features/auth/pkce';
import {
  completeSignIn,
  gitlabAuthorizeUrl,
  githubAuthorizeUrl,
  parseCallback,
  prepareSignIn,
  redirectUriOf,
} from '../../../src/features/auth/oauth';
import { clearSession, loadSession, saveSession, signOut, takePending } from '../../../src/features/auth/session';
import type { Session, Store } from '../../../src/features/auth/session.types';
import {
  demoSession,
  findRow,
  isAdmin,
  linkAdministers,
  linkRoleUnknown,
  resolveRoles,
} from '../../../src/features/auth/roles';
import { demoRoles, visibleProviders } from '../../../src/features/auth/providers';
import { fetchAccess } from '../../../src/features/auth/access';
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
const auth: AuthConfig = {
  github: { clientId: 'gh-id', proxy: 'https://auth.example.com/' },
  gitlab: [{ host: 'gitlab.example.com', clientId: 'gl-id' }],
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });

describe('PKCE and random values', () => {
  it('produces url-safe random strings of the expected length and never repeats', () => {
    const a = randomString(32);
    const b = randomString(32);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(b);
  });
  it('computes the S256 challenge of the RFC 7636 example', async () => {
    expect(await challengeS256('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });
});

describe('authorize URLs and callbacks', () => {
  it('builds the GitHub address with the exact redirect and the state', () => {
    const u = new URL(
      githubAuthorizeUrl({
        clientId: 'c',
        redirectUri: 'https://x.test/app/',
        scope: 'read:user',
        state: 's1',
        challenge: 'ch',
      }),
    );
    expect(u.searchParams.get('code_challenge')).toBe('ch');
    expect(u.searchParams.get('code_challenge_method')).toBe('S256');
    expect(u.origin + u.pathname).toBe('https://github.com/login/oauth/authorize');
    expect(u.searchParams.get('redirect_uri')).toBe('https://x.test/app/');
    expect(u.searchParams.get('scope')).toBe('read:user');
    expect(u.searchParams.get('state')).toBe('s1');
  });
  it('builds the GitLab address with PKCE', () => {
    const u = new URL(
      gitlabAuthorizeUrl({
        host: 'gitlab.example.com',
        clientId: 'c',
        redirectUri: 'https://x.test/',
        scope: 'read_user',
        state: 's',
        challenge: 'ch',
      }),
    );
    expect(u.host).toBe('gitlab.example.com');
    expect(u.searchParams.get('code_challenge_method')).toBe('S256');
    expect(u.searchParams.get('response_type')).toBe('code');
  });
  it('uses the page without hash or query as the redirect', () =>
    expect(redirectUriOf({ origin: 'https://x.test', pathname: '/wrapped/' })).toBe('https://x.test/wrapped/'));
  it('reads codes and errors from the query string', () => {
    expect(parseCallback('?code=abc&state=xyz')).toEqual({ kind: 'code', code: 'abc', state: 'xyz' });
    expect(parseCallback('?error=access_denied&state=xyz')).toMatchObject({ kind: 'error', error: 'access_denied' });
    expect(parseCallback('')).toBeNull();
    expect(parseCallback('?code=abc')).toBeNull();
  });
});

describe('sign-in flow', () => {
  it('keeps the state in sessionStorage and rejects a different state', async () => {
    const store = mem();
    await prepareSignIn(auth, { provider: 'github' }, { next: '#/home', redirectUri: 'https://x.test/' }, store);
    const r = await completeSignIn({ kind: 'code', code: 'c', state: 'WRONG' }, auth, {
      store,
      fetch: (() => {
        throw new Error('must not be called');
      }) as unknown as typeof fetch,
    });
    expect(r).toEqual({ ok: false, reason: 'state' });
    expect(store.data.size).toBe(0);
  });
  it('exchanges the code through the proxy and reads the profile (GitHub)', async () => {
    const store = mem();
    const calls: { url: string; init?: RequestInit }[] = [];
    const url = new URL(
      await prepareSignIn(
        auth,
        { provider: 'github' },
        { next: '#/admin/sync', redirectUri: 'https://x.test/' },
        store,
      ),
    );
    const f = (async (u: string, init?: RequestInit) => {
      calls.push({ url: u, init });
      return u.endsWith('/github/token')
        ? json({ access_token: 'tok', scope: 'read:user' })
        : json({ login: 'ana', name: null });
    }) as unknown as typeof fetch;
    const r = await completeSignIn({ kind: 'code', code: 'c', state: url.searchParams.get('state') as string }, auth, {
      store,
      fetch: f,
      now: 1000,
    });
    expect(r.ok && r.session).toMatchObject({
      provider: 'github',
      login: 'ana',
      name: 'ana',
      token: 'tok',
      scope: 'read:user',
    });
    expect(r.ok && r.next).toBe('#/admin/sync');
    expect(calls[0]?.url).toBe('https://auth.example.com/github/token');
    expect(JSON.parse(calls[0]?.init?.body as string)).toEqual({
      code: 'c',
      redirect_uri: 'https://x.test/',
      code_verifier: expect.stringMatching(/^[A-Za-z0-9_-]{64}$/),
    });
    expect(url.searchParams.get('code_challenge')).toBe(
      await challengeS256(JSON.parse(calls[0]?.init?.body as string).code_verifier),
    );
    expect(calls[1]?.url).toBe('https://api.github.com/user');
    expect((calls[1]?.init?.headers as Record<string, string>).Authorization).toBe('Bearer tok');
  });
  it('uses PKCE without a secret for GitLab', async () => {
    const store = mem();
    const url = new URL(
      await prepareSignIn(
        auth,
        { provider: 'gitlab', host: 'gitlab.example.com' },
        { next: '#/home', redirectUri: 'https://x.test/' },
        store,
      ),
    );
    const verifier = JSON.parse(store.getItem('gw:oauth') as string).verifier as string;
    expect(url.searchParams.get('code_challenge')).toBe(await challengeS256(verifier));
    let body = '';
    const f = (async (u: string, init?: RequestInit) => {
      if (u.endsWith('/oauth/token')) {
        body = String(init?.body);
        return json({ access_token: 't', expires_in: 600 });
      }
      return json({ username: 'bob', name: 'Bob B' });
    }) as unknown as typeof fetch;
    const r = await completeSignIn({ kind: 'code', code: 'c', state: url.searchParams.get('state') as string }, auth, {
      store,
      fetch: f,
      now: 0,
    });
    expect(new URLSearchParams(body).get('code_verifier')).toBe(verifier);
    expect(body).not.toContain('client_secret');
    expect(r.ok && r.session).toMatchObject({
      provider: 'gitlab',
      host: 'gitlab.example.com',
      login: 'bob',
      name: 'Bob B',
      expiresAt: 600_000,
    });
  });
  it('explains a refusal and a failed exchange', async () => {
    expect(await completeSignIn({ kind: 'error', error: 'access_denied', state: 's' }, auth, { store: mem() })).toEqual(
      { ok: false, reason: 'denied' },
    );
    const store = mem();
    const u = new URL(
      await prepareSignIn(auth, { provider: 'github' }, { next: '#/', redirectUri: 'https://x.test/' }, store),
    );
    const f = (async () => json({}, 500)) as unknown as typeof fetch;
    expect(
      await completeSignIn({ kind: 'code', code: 'c', state: u.searchParams.get('state') as string }, auth, {
        store,
        fetch: f,
      }),
    ).toEqual({ ok: false, reason: 'exchange' });
  });
  it('the pending record can be read only once', async () => {
    const store = mem();
    await prepareSignIn(auth, { provider: 'github' }, { next: '#/', redirectUri: 'https://x.test/' }, store);
    expect(takePending(store)).not.toBeNull();
    expect(takePending(store)).toBeNull();
  });
});

describe('session', () => {
  const s: Session = { provider: 'github', login: 'ana', name: 'Ana', token: 't', expiresAt: 5000 };
  it('lives in the given store, expires and clears', () => {
    const store = mem();
    saveSession(s, store);
    expect(loadSession(1000, store)?.login).toBe('ana');
    expect(loadSession(5000, store)).toBeNull();
    expect(store.data.size).toBe(0);
  });
  it('sign out forgets the session, the pending state and the next address', () => {
    const store = mem();
    saveSession(s, store);
    store.setItem('gw:oauth', '{}');
    store.setItem('gw:next', '#/x');
    signOut(store);
    expect(store.data.size).toBe(0);
    expect(loadSession(0, store)).toBeNull();
    clearSession(store);
  });
});

describe('roles', () => {
  const ana: Session = { provider: 'github', login: 'Ana', name: 'Ana', token: 't', expiresAt: 9 };
  it('reads admins by login for GitHub and host/login for GitLab', () => {
    expect(isAdmin(['ana'], ana)).toBe(true);
    expect(isAdmin(['bob'], ana)).toBe(false);
    expect(isAdmin(['gitlab.example.com/ana'], { provider: 'gitlab', host: 'gitlab.example.com', login: 'ana' })).toBe(
      true,
    );
    expect(isAdmin(['ana'], { provider: 'gitlab', host: 'gitlab.example.com', login: 'ana' })).toBe(false);
  });
  it('gives person and admin together when both apply, and the demo exactly one', () => {
    expect(resolveRoles({ admins: ['ana'] }, ana)).toEqual(['person', 'admin']);
    expect(resolveRoles({}, ana)).toEqual(['person']);
    expect(resolveRoles({}, { ...ana, denied: true, access: undefined })).toEqual([]);
    expect(resolveRoles({}, { ...ana, access: { file: 'f', key: 'k', admin: true } })).toEqual(['person', 'admin']);
    expect(resolveRoles({}, demoSession('admin'))).toEqual(['admin']);
    expect(resolveRoles({}, demoSession('person'))).toEqual(['person']);
    // The demo administrator also has the demo Wrapped, like an owner who is part of the team.
    expect(resolveRoles({ demoId: 'demo' }, demoSession('admin'))).toEqual(['person', 'admin']);
    expect(resolveRoles({ demoId: 'demo' }, demoSession('person'))).toEqual(['person']);
  });
  it('makes a personal link an administrator only with what was read from its encrypted file', () => {
    const link: Session = {
      provider: 'link',
      login: 'f1',
      name: 'Ana',
      token: '',
      expiresAt: Date.now() + 60_000,
      access: { file: 'f1', key: '' },
    };
    expect(resolveRoles({ encrypted: true }, link, { opened: true, link: true })).toEqual(['person', 'admin']);
    expect(resolveRoles({ encrypted: true }, link, { opened: true })).toEqual(['person']);
    expect(resolveRoles({ encrypted: true }, link, { link: true })).toEqual(['person']);
    expect(resolveRoles({ encrypted: false }, link, { opened: true, link: true })).toEqual(['person']);
    // What the browser stores can be edited by hand: none of it gives a link the role.
    const store = mem();
    saveSession(link, store);
    for (const [k, v] of store.data) {
      store.data.set(
        k,
        JSON.stringify({
          ...JSON.parse(v),
          role: 'admin',
          admin: true,
          linkAdmin: true,
          access: { file: 'f1', key: '', admin: true },
        }),
      );
    }
    const edited = loadSession(Date.now(), store);
    expect(edited?.provider).toBe('link');
    expect(resolveRoles({ encrypted: true, admins: ['f1'] }, edited as Session)).toEqual(['person']);
  });
  it('finds the row of the account by its accounts, never by name', () => {
    const rows: IndexRow[] = [
      { id: 'a', name: 'Ana', commits: 1, years: [], accounts: [{ platform: 'github', login: 'ANA' }] },
      {
        id: 'b',
        name: 'Bob',
        commits: 1,
        years: [],
        accounts: [{ platform: 'gitlab', host: 'gitlab.example.com', login: 'bob' }],
      },
    ];
    expect(findRow(rows, ana)?.id).toBe('a');
    expect(findRow(rows, { provider: 'gitlab', host: 'gitlab.example.com', login: 'bob' })?.id).toBe('b');
    expect(findRow(rows, { provider: 'gitlab', host: 'other.example.com', login: 'bob' })).toBeNull();
    expect(findRow([{ id: 'c', name: 'C', login: 'ana', commits: 1, years: [] }], ana)?.id).toBe('c');
  });
});

describe('providers from the configuration', () => {
  it('reads the older keys and the providers list, in order, hiding what is switched off or incomplete', () => {
    expect(visibleProviders(auth).map((p) => p.id)).toEqual(['github', 'gitlab:gitlab.example.com']);
    const list: AuthConfig = {
      providers: [
        { type: 'gitlab', host: 'https://GitLab.Example.com/', clientId: 'a', order: 2, label: 'Didactika' },
        { type: 'github', clientId: 'b', proxy: 'https://p.test', order: 1 },
        { type: 'gitlab', host: 'hidden.test', clientId: 'c', visible: false },
        { type: 'github', clientId: '', proxy: 'https://p.test' },
      ],
    };
    const v = visibleProviders(list);
    expect(v.map((p) => p.id)).toEqual(['github', 'gitlab:gitlab.example.com']);
    expect(v[1]?.label).toBe('Didactika');
    expect(visibleProviders(undefined)).toEqual([]);
  });
  it('offers both demo roles unless configured, and none outside a demo', () => {
    expect(demoRoles({ demo: true, demoId: 'demo' })).toEqual(['person', 'admin']);
    expect(demoRoles({ demo: true, demoId: 'demo', demoRoles: ['person'] })).toEqual(['person']);
    expect(demoRoles({ demo: false, demoId: null })).toEqual([]);
  });
});

describe('key service', () => {
  it('returns null for a non member and sends the token only in the header', async () => {
    let init: RequestInit | undefined;
    let url = '';
    const f404 = (async () => new Response('', { status: 404 })) as unknown as typeof fetch;
    expect(await fetchAccess('https://k.test', { provider: 'github', token: 't' }, f404)).toBeNull();
    const ok = (async (u: string, i?: RequestInit) => {
      url = u;
      init = i;
      return json({ file: 'abc_1', key: 'KEY', admin: true });
    }) as unknown as typeof fetch;
    expect(await fetchAccess('https://k.test/', { provider: 'gitlab', host: 'g.test', token: 'secret' }, ok)).toEqual({
      file: 'abc_1',
      key: 'KEY',
      admin: true,
    });
    expect(url).toBe('https://k.test/key');
    expect(String(init?.body)).not.toContain('secret');
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer secret');
  });
  it('refuses a file name that could escape the folder', async () => {
    const bad = (async () => json({ file: '../x', key: 'k' })) as unknown as typeof fetch;
    await expect(fetchAccess('https://k.test', { provider: 'github', token: 't' }, bad)).rejects.toThrow();
  });
});

describe('what the build publishes', () => {
  it('does not take the default labels for a custom one', () => {
    const v = visibleProviders({
      providers: [
        { type: 'github', label: 'GitHub', clientId: 'a', proxy: 'https://p.test', order: 0 },
        { type: 'gitlab', label: 'gitlab.example.com', host: 'gitlab.example.com', clientId: 'b', order: 1 },
        { type: 'gitlab', label: 'Didactika', host: 'g2.test', clientId: 'c', order: 2 },
      ],
    });
    expect(v.map((p) => p.label)).toEqual([undefined, undefined, 'Didactika']);
  });
  it('tells GitHub App tokens (no scopes) from OAuth tokens', async () => {
    const { isAppToken, canWriteRepo } = await import('../../../src/features/auth/session');
    const base = { provider: 'github' as const, login: 'a', name: 'a', token: 't', expiresAt: 1 };
    expect(isAppToken({ ...base, scope: '' })).toBe(true);
    expect(canWriteRepo({ ...base, scope: '' })).toBe(true);
    expect(isAppToken({ ...base, scope: 'read:user' })).toBe(false);
    expect(canWriteRepo({ ...base, scope: 'read:user' })).toBe(false);
    expect(canWriteRepo({ ...base, scope: 'read:user repo' })).toBe(true);
  });
});

describe('key service: somebody who administers without a Wrapped', () => {
  const s = { provider: 'github' as const, token: 't' };
  const answer = (body: unknown) =>
    (async () => new Response(JSON.stringify(body), { status: 200 })) as unknown as typeof fetch;
  it('receives only the role; without a role, an answer without a file is not valid', async () => {
    expect(await fetchAccess('https://k.example.org', s, answer({ admin: true }))).toEqual({
      file: '',
      key: '',
      admin: true,
    });
    await expect(fetchAccess('https://k.example.org', s, answer({ admin: false }))).rejects.toThrow(
      /key-service-invalid/,
    );
  });
});

describe('whether a personal link administers', () => {
  const cfg = { encrypted: true };
  const session = { provider: 'link' as const, access: { file: 'aaaa' } };

  it('is known as soon as the link has read its file, however long the Wrapped takes to load', () => {
    const read = { file: 'aaaa', admin: false };
    for (const loading of [true, false]) expect(linkRoleUnknown(cfg, session, read, loading)).toBe(false);
    expect(linkAdministers(session, read)).toBe(false);
    expect(linkAdministers(session, { file: 'aaaa', admin: true })).toBe(true);
  });

  it('is not known after a reload until the file arrives, nor for what was read of another link', () => {
    expect(linkRoleUnknown(cfg, session, null, true)).toBe(true);
    expect(linkRoleUnknown(cfg, session, null, false)).toBe(false);
    expect(linkRoleUnknown(cfg, session, { file: 'bbbb', admin: true }, true)).toBe(true);
    expect(linkAdministers(session, { file: 'bbbb', admin: true })).toBe(false);
  });
});
