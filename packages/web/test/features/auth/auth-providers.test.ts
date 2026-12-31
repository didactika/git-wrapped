import { describe, expect, it } from 'vitest';
import {
  AZURE_RESOURCE,
  bitbucketAuthorizeUrl,
  azureAuthorizeUrl,
  completeSignIn,
  giteaAuthorizeUrl,
  jwtClaims,
  prepareSignIn,
  targetOf,
} from '../../../src/features/auth/oauth';
import { findRow, isAdmin, resolveRoles } from '../../../src/features/auth/roles';
import { visibleProviders } from '../../../src/features/auth/providers';
import { authPatch, draftsFrom, hasErrors, validateDrafts } from '../../../src/features/auth/draft';
import type { Draft } from '../../../src/features/auth/draft.types';
import type { Session, Store } from '../../../src/features/auth/session.types';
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
const auth: AuthConfig = {
  providers: [
    { type: 'gitea', host: 'git.example.com', clientId: 'gt-id' },
    { type: 'forgejo', host: 'forge.example.org', clientId: 'fg-id', proxy: 'https://auth.example.com/' },
    { type: 'codeberg', host: 'codeberg.org', clientId: 'cb-id' },
    { type: 'bitbucket', clientId: 'bb-id', proxy: 'https://auth.example.com' },
    { type: 'azure-devops', clientId: 'az-id', tenant: 'contoso.onmicrosoft.com' },
  ],
};
const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const idToken = (claims: object) => `${b64({ alg: 'RS256' })}.${b64(claims)}.sig`;
const state = (u: string) => new URL(u).searchParams.get('state') as string;

describe('new sign-in providers', () => {
  it('are offered with their identifier, server and service, and those missing data do not appear', () => {
    const v = visibleProviders(auth);
    expect(v.map((p) => p.id)).toEqual([
      'gitea:git.example.com',
      'gitea:forge.example.org',
      'gitea:codeberg.org',
      'bitbucket',
      'azure-devops:contoso.onmicrosoft.com',
    ]);
    expect(v[1]!.proxy).toBe('https://auth.example.com');
    expect(v[0]!.proxy).toBeUndefined();
    expect(
      visibleProviders({
        providers: [
          { type: 'bitbucket', clientId: 'x' },
          { type: 'gitea', clientId: 'x' },
          { type: 'codeberg', clientId: 'x' },
        ],
      }).map((p) => p.id),
    ).toEqual(['gitea:codeberg.org']);
    expect(v.map((p) => targetOf(p))).toEqual([
      { provider: 'gitea', host: 'git.example.com' },
      { provider: 'forgejo', host: 'forge.example.org' },
      { provider: 'codeberg', host: 'codeberg.org' },
      { provider: 'bitbucket' },
      { provider: 'azure-devops', tenant: 'contoso.onmicrosoft.com' },
    ]);
  });
  it('the authorisation addresses carry state and PKCE', () => {
    const g = new URL(
      giteaAuthorizeUrl({
        host: 'git.example.com',
        clientId: 'c',
        redirectUri: 'https://x.test/',
        scope: 'read:user',
        state: 's',
        challenge: 'ch',
      }),
    );
    expect(g.origin + g.pathname).toBe('https://git.example.com/login/oauth/authorize');
    expect(g.searchParams.get('code_challenge_method')).toBe('S256');
    const b = new URL(bitbucketAuthorizeUrl({ clientId: 'c', state: 's' }));
    expect(b.origin + b.pathname).toBe('https://bitbucket.org/site/oauth2/authorize');
    expect(b.searchParams.get('response_type')).toBe('code');
    const a = new URL(
      azureAuthorizeUrl({
        tenant: 'organizations',
        clientId: 'c',
        redirectUri: 'https://x.test/',
        state: 's',
        nonce: 'n',
        challenge: 'ch',
      }),
    );
    expect(a.pathname).toBe('/organizations/oauth2/v2.0/authorize');
    expect(a.searchParams.get('scope')).toContain(AZURE_RESOURCE);
    expect(a.searchParams.get('nonce')).toBe('n');
  });
});

describe('flujos de entrada', () => {
  it('Gitea: PKCE straight from the browser and profile through API v1; the token stays in the session only', async () => {
    const store = mem();
    const calls: string[] = [];
    const url = await prepareSignIn(
      auth,
      { provider: 'gitea', host: 'git.example.com' },
      { next: '#/home', redirectUri: 'https://x.test/' },
      store,
    );
    const f = (async (u: string, init?: RequestInit) => {
      calls.push(`${init?.method ?? 'GET'} ${u}`);
      if (u.endsWith('/access_token')) {
        expect(String(init?.body)).toContain('code_verifier=');
        expect(String(init?.body)).not.toContain('secret');
        return json({ access_token: 'gto', expires_in: 600 });
      }
      return json({ login: 'ana', full_name: 'Ana P' });
    }) as unknown as typeof fetch;
    const r = await completeSignIn({ kind: 'code', code: 'c', state: state(url) }, auth, { store, fetch: f, now: 0 });
    expect(r.ok && r.session).toMatchObject({
      provider: 'gitea',
      host: 'git.example.com',
      login: 'ana',
      name: 'Ana P',
      token: 'gto',
      expiresAt: 600_000,
    });
    expect(calls).toEqual([
      'POST https://git.example.com/login/oauth/access_token',
      'GET https://git.example.com/api/v1/user',
    ]);
    expect(store.data.size).toBe(0);
  });
  it('Forgejo with a sign-in service: the exchange goes through it, with the PKCE verifier', async () => {
    const store = mem();
    const calls: { url: string; body?: string }[] = [];
    const url = await prepareSignIn(
      auth,
      { provider: 'forgejo', host: 'forge.example.org' },
      { next: '#/', redirectUri: 'https://x.test/' },
      store,
    );
    const f = (async (u: string, init?: RequestInit) => {
      calls.push({ url: u, body: init?.body as string });
      return u.endsWith('/oauth/token') ? json({ access_token: 'tk' }) : json({ login: 'bo' });
    }) as unknown as typeof fetch;
    const r = await completeSignIn({ kind: 'code', code: 'c', state: state(url) }, auth, { store, fetch: f });
    expect(r.ok && r.session.provider).toBe('forgejo');
    expect(calls[0]!.url).toBe('https://auth.example.com/oauth/token');
    expect(JSON.parse(calls[0]!.body as string)).toMatchObject({
      provider: 'gitea',
      host: 'forge.example.org',
      client_id: 'fg-id',
      code: 'c',
    });
    expect(JSON.parse(calls[0]!.body as string).code_verifier).toMatch(/^[A-Za-z0-9_-]{64}$/);
    expect(calls.map((c) => c.url)).toEqual([
      'https://auth.example.com/oauth/token',
      'https://forge.example.org/api/v1/user',
    ]);
  });
  it('Forgejo with a service: if the service already returns the profile, the server API is not asked', async () => {
    const store = mem();
    const urls: string[] = [];
    const url = await prepareSignIn(
      auth,
      { provider: 'forgejo', host: 'forge.example.org' },
      { next: '#/', redirectUri: 'https://x.test/' },
      store,
    );
    const f = (async (u: string) => {
      urls.push(u);
      return json({ access_token: 'tk', user: { login: 'bo', name: 'Bo' } });
    }) as unknown as typeof fetch;
    const r = await completeSignIn({ kind: 'code', code: 'c', state: state(url) }, auth, { store, fetch: f });
    expect(r.ok && r.session).toMatchObject({
      provider: 'forgejo',
      login: 'bo',
      name: 'Bo',
      host: 'forge.example.org',
    });
    expect(urls).toEqual(['https://auth.example.com/oauth/token']);
  });
  it('Bitbucket: the service does the exchange and keeps the secret; the browser sends none', async () => {
    const store = mem();
    const calls: { url: string; body?: string }[] = [];
    const url = await prepareSignIn(
      auth,
      { provider: 'bitbucket' },
      { next: '#/', redirectUri: 'https://x.test/' },
      store,
    );
    const f = (async (u: string, init?: RequestInit) => {
      calls.push({ url: u, body: init?.body as string });
      return u.endsWith('/oauth/token')
        ? json({ access_token: 'bbt', expires_in: 7200 })
        : json({ account_id: 'anap', nickname: 'Anita', display_name: 'Ana' });
    }) as unknown as typeof fetch;
    const r = await completeSignIn({ kind: 'code', code: 'c', state: state(url) }, auth, { store, fetch: f, now: 0 });
    expect(r.ok && r.session).toMatchObject({
      provider: 'bitbucket',
      host: 'bitbucket.org',
      login: 'anap',
      name: 'Ana',
      token: 'bbt',
    });
    expect(JSON.parse(calls[0]!.body as string)).toEqual({
      provider: 'bitbucket',
      code: 'c',
      redirect_uri: 'https://x.test/',
    });
    expect(calls[1]!.url).toBe('https://api.bitbucket.org/2.0/user');
  });
  it('Azure DevOps: PKCE and check of the nonce and the application in the id token', async () => {
    const run = async (claims: (nonce: string) => object) => {
      const store = mem();
      const url = await prepareSignIn(
        auth,
        { provider: 'azure-devops', tenant: 'contoso.onmicrosoft.com' },
        { next: '#/', redirectUri: 'https://x.test/' },
        store,
      );
      const nonce = new URL(url).searchParams.get('nonce') as string;
      const f = (async (u: string, init?: RequestInit) => {
        expect(u).toBe('https://login.microsoftonline.com/contoso.onmicrosoft.com/oauth2/v2.0/token');
        expect(String(init?.body)).toContain('code_verifier=');
        return json({ access_token: 'az', id_token: idToken(claims(nonce)), expires_in: 3600 });
      }) as unknown as typeof fetch;
      return completeSignIn({ kind: 'code', code: 'c', state: state(url) }, auth, { store, fetch: f, now: 0 });
    };
    const ok = await run((nonce) => ({ aud: 'az-id', nonce, preferred_username: 'ana@contoso.com', name: 'Ana C' }));
    expect(ok.ok && ok.session).toMatchObject({
      provider: 'azure-devops',
      host: 'dev.azure.com',
      login: 'ana@contoso.com',
      name: 'Ana C',
      token: 'az',
    });
    expect(await run(() => ({ aud: 'az-id', nonce: 'otro', preferred_username: 'a@b.c' }))).toEqual({
      ok: false,
      reason: 'exchange',
    });
    expect(await run((nonce) => ({ aud: 'otra-app', nonce, preferred_username: 'a@b.c' }))).toEqual({
      ok: false,
      reason: 'exchange',
    });
    expect(await run((nonce) => ({ aud: 'az-id', nonce }))).toEqual({ ok: false, reason: 'profile' });
  });
  it('a different state is rejected without calling anybody and the provider errors are told apart', async () => {
    const store = mem();
    await prepareSignIn(auth, { provider: 'bitbucket' }, { next: '#/', redirectUri: 'https://x.test/' }, store);
    const boom = (() => {
      throw new Error('no debe llamarse');
    }) as unknown as typeof fetch;
    expect(await completeSignIn({ kind: 'code', code: 'c', state: 'otro' }, auth, { store, fetch: boom })).toEqual({
      ok: false,
      reason: 'state',
    });
    const s2 = mem();
    const u = await prepareSignIn(
      auth,
      { provider: 'gitea', host: 'git.example.com' },
      { next: '#/', redirectUri: 'https://x.test/' },
      s2,
    );
    const down = (async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    expect(
      await completeSignIn({ kind: 'code', code: 'c', state: state(u) }, auth, { store: s2, fetch: down }),
    ).toEqual({ ok: false, reason: 'network' });
    await expect(
      prepareSignIn(
        auth,
        { provider: 'gitea', host: 'otro.example.com' },
        { next: '#/', redirectUri: 'https://x.test/' },
        mem(),
      ),
    ).rejects.toThrow('gitea-not-configured');
  });
  it('reads the claims of a JWT and rejects what is not one', () => {
    expect(jwtClaims(idToken({ a: 1 }))).toEqual({ a: 1 });
    expect(jwtClaims('nada')).toBeNull();
    expect(jwtClaims('a.%%%.c')).toBeNull();
  });
});

describe('roles and rows with new platforms', () => {
  const s = (provider: Session['provider'], login: string, host?: string): Session => ({
    provider,
    login,
    host,
    name: login,
    token: 't',
    expiresAt: 1,
  });
  const rows: IndexRow[] = [
    {
      id: 'ana',
      name: 'Ana',
      commits: 1,
      years: [2026],
      accounts: [
        { platform: 'forgejo', host: 'codeberg.org', login: 'Ana' },
        { platform: 'bitbucket', login: 'anap' },
        { platform: 'azure-devops', login: 'ana@contoso.com' },
      ],
    },
    {
      id: 'bo',
      name: 'Bo',
      commits: 1,
      years: [2026],
      accounts: [{ platform: 'gitea', host: 'git.example.com', login: 'bo' }],
    },
  ];
  it('a Codeberg, Forgejo or Gitea account is the same family; the server decides', () => {
    expect(findRow(rows, s('codeberg', 'ana', 'codeberg.org'))?.id).toBe('ana');
    expect(findRow(rows, s('gitea', 'bo', 'git.example.com'))?.id).toBe('bo');
    expect(findRow(rows, s('gitea', 'bo', 'otro.example.com'))).toBeNull();
    expect(findRow(rows, s('bitbucket', 'anap', 'bitbucket.org'))?.id).toBe('ana');
    // An e-mail address is only matched by its published id, never by its local part (see identity.test.ts).
    expect(findRow(rows, s('azure-devops', 'Ana@Contoso.com', 'dev.azure.com'))).toBeNull();
    const withId = rows.map((r) => ({
      ...r,
      accounts: r.accounts?.map((a) => (a.platform === 'azure-devops' ? { ...a, login: 'ana', uid: 'h1' } : a)),
    }));
    expect(findRow(withId, { ...s('azure-devops', 'Ana@Contoso.com', 'dev.azure.com'), uid: 'h1' })?.id).toBe('ana');
    expect(findRow(rows, s('github', 'ana'))).toBeNull();
  });
  it('administrators of other platforms are written "server/user"', () => {
    expect(isAdmin(['codeberg.org/ana', 'bitbucket.org/anap'], s('codeberg', 'Ana', 'codeberg.org'))).toBe(true);
    expect(isAdmin(['bitbucket.org/anap'], s('bitbucket', 'anap', 'bitbucket.org'))).toBe(true);
    expect(isAdmin(['ana'], s('codeberg', 'ana', 'codeberg.org'))).toBe(false);
    expect(isAdmin(['git.example.com/ana'], s('gitea', 'ana', 'otro.example.com'))).toBe(false);
    expect(isAdmin(['dev.azure.com/ana'], s('azure-devops', 'ana@contoso.com', 'dev.azure.com'))).toBe(false);
    expect(
      isAdmin(
        ['dev.azure.com/ana'],
        { ...s('azure-devops', 'ana@contoso.com', 'dev.azure.com'), uid: 'h1' },
        { 'dev.azure.com/ana': ['h1'] },
      ),
    ).toBe(true);
    expect(resolveRoles({ admins: ['codeberg.org/ana'] }, s('codeberg', 'ana', 'codeberg.org'))).toEqual([
      'person',
      'admin',
    ]);
  });
});

describe('borradores de proveedores', () => {
  const d = (over: Partial<Draft>): Draft => ({
    type: 'gitea',
    label: '',
    host: 'git.example.com',
    clientId: 'id',
    proxy: '',
    visible: true,
    ...over,
  });
  it('validate each platform against the catalogue', () => {
    expect(
      hasErrors(
        validateDrafts([
          d({}),
          d({ type: 'forgejo', host: 'forge.example.org', proxy: 'https://auth.example.com' }),
          d({ type: 'codeberg', host: '' }),
          d({ type: 'bitbucket', host: '', proxy: 'https://auth.example.com' }),
          d({ type: 'azure-devops', host: '', tenant: 'organizations' }),
        ]),
      ),
    ).toBe(false);
    expect(validateDrafts([d({ host: '' })])[0]).toEqual({ host: 'required' });
    expect(validateDrafts([d({ proxy: 'http://x.test' })])[0]).toEqual({ proxy: 'url' });
    expect(validateDrafts([d({ type: 'bitbucket', host: '' })])[0]).toEqual({ proxy: 'required' });
    expect(validateDrafts([d({}), d({ type: 'forgejo' })])[1]).toEqual({ host: 'duplicate' });
    expect(validateDrafts([d({ type: 'azure-devops', host: '', tenant: 'no valido!' })])[0]).toEqual({
      tenant: 'host',
    });
  });
  it('are saved with the fields of each type and read back', () => {
    const list = [
      d({}),
      d({ type: 'codeberg', host: '' }),
      d({ type: 'bitbucket', host: '', proxy: 'https://auth.example.com/' }),
      d({ type: 'azure-devops', host: '', tenant: 'contoso.onmicrosoft.com' }),
    ];
    const patch = authPatch(list) as { auth: { providers: Record<string, unknown>[] } };
    expect(patch.auth.providers).toEqual([
      { type: 'gitea', host: 'git.example.com', client_id: 'id', order: 1, visible: true },
      { type: 'codeberg', client_id: 'id', order: 2, visible: true },
      { type: 'bitbucket', proxy: 'https://auth.example.com', client_id: 'id', order: 3, visible: true },
      { type: 'azure-devops', tenant: 'contoso.onmicrosoft.com', client_id: 'id', order: 4, visible: true },
    ]);
    expect(draftsFrom(auth).map((x) => x.type)).toEqual(['gitea', 'forgejo', 'codeberg', 'bitbucket', 'azure-devops']);
  });
});

describe('identities that cannot be edited', () => {
  it('Bitbucket: without account_id there is no session, even with a nickname', async () => {
    const store = mem();
    const url = await prepareSignIn(
      auth,
      { provider: 'bitbucket' },
      { next: '#/', redirectUri: 'https://x.test/' },
      store,
    );
    const f = (async (u: string) =>
      u.endsWith('/oauth/token') ? json({ access_token: 't' }) : json({ nickname: 'anap' })) as unknown as typeof fetch;
    expect(await completeSignIn({ kind: 'code', code: 'c', state: state(url) }, auth, { store, fetch: f })).toEqual({
      ok: false,
      reason: 'profile',
    });
  });
  it('Azure DevOps on an encrypted instance: the sign-in name does not give administration; the key service does', () => {
    const s: Session = {
      provider: 'azure-devops',
      host: 'dev.azure.com',
      login: 'ana@contoso.com',
      name: 'Ana',
      token: 't',
      expiresAt: 1,
    };
    const admins = ['dev.azure.com/ana'];
    expect(resolveRoles({ admins, encrypted: true }, s)).toEqual(['person']);
    expect(
      resolveRoles(
        { admins, encrypted: true },
        { ...s, access: { file: 'f', key: 'k', admin: true } },
        { opened: true },
      ),
    ).toEqual(['person', 'admin']);
    expect(resolveRoles({ admins, encrypted: false }, s)).toEqual(['person']);
    expect(
      resolveRoles({ admins, adminIds: { 'dev.azure.com/ana': ['h1'] }, encrypted: false }, { ...s, uid: 'h1' }),
    ).toEqual(['person', 'admin']);
  });
});

describe('admins on the site', () => {
  const s = (provider: Session['provider'], login: string, host?: string): Session => ({
    provider,
    login,
    host,
    name: login,
    token: 't',
    expiresAt: 1,
  });
  it('on an encrypted instance only the key service gives administration, whatever the platform', () => {
    for (const x of [s('github', 'ana'), s('gitlab', 'ana', 'gitlab.com'), s('gitea', 'ana', 'codeberg.org')]) {
      const admins = ['ana', 'gitlab.com/ana', 'codeberg.org/ana'];
      expect(resolveRoles({ admins, encrypted: true }, x), x.provider).toEqual(['person']);
      expect(
        resolveRoles(
          { admins: [], encrypted: true },
          { ...x, access: { file: 'f', key: 'k', admin: true } },
          { opened: true },
        ),
        x.provider,
      ).toEqual(['person', 'admin']);
      expect(
        resolveRoles(
          { admins: [], encrypted: true },
          { ...x, denied: true, access: { file: 'f', key: 'k', admin: true } },
          { opened: true },
        ),
        x.provider,
      ).toEqual(['admin']);
      // What the browser stores is not enough: without the decrypted entry there is no administration.
      expect(
        resolveRoles({ admins: [], encrypted: true }, { ...x, access: { file: 'f', key: 'k', admin: true } }),
        x.provider,
      ).toEqual(['person']);
    }
  });
  it('a bare name is of github.com only and the documented forms are valid', () => {
    for (const other of [
      s('gitlab', 'ana', 'gitlab.com'),
      s('gitea', 'ana', 'git.example.com'),
      s('bitbucket', 'ana', 'bitbucket.org'),
      s('github', 'ana', 'ghe.example.com'),
    ]) {
      expect(isAdmin(['ana'], other), other.provider).toBe(false);
    }
    expect(isAdmin(['ana'], s('github', 'Ana'))).toBe(true);
    expect(isAdmin(['bitbucket.org/557058:dee'], s('bitbucket', '557058:Dee', 'bitbucket.org'))).toBe(true);
    expect(
      isAdmin(
        ['dev.azure.com/eve'],
        { ...s('azure-devops', 'eve@example.com', 'dev.azure.com'), uid: 'h2' },
        { 'dev.azure.com/eve': ['h2'] },
      ),
    ).toBe(true);
  });
});
