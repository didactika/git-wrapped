import { describe, expect, it } from 'vitest';
import { PLATFORMS, PLATFORM_LIST, SOURCE_SCHEMAS, platformNeedsHost, type PlatformId } from '@git-wrapped/core';
import {
  accountKinds,
  accountLabel,
  accountOwner,
  filterRows,
  mergeOps,
  noFilters,
  parseAccount,
  partialAccount,
  personOps,
  writtenAccount,
} from '../../../src/features/admin/people/people';
import type { PersonRow } from '../../../src/features/admin/people/people.types';
import { applyOps, validateConfig } from '../../../src/features/admin/shared/ops';
import { ACCOUNT_PLATFORM_LIST, SIGNIN_PLATFORM_LIST, knownHosts } from '../../../src/features/admin/shared/platforms';
import { cleanSource, newSource, sourceErrors, sourceTitle } from '../../../src/features/admin/sources/sources';
import type { SourceEntry } from '../../../src/features/admin/sources/sources.types';
import { authPatch, validateDrafts } from '../../../src/features/auth/draft';
import type { Draft } from '../../../src/features/auth/draft.types';
import { platformIcon } from '../../../src/ui/icons';

/** What a person types for an account of each platform, and the server when the platform asks for it. */
const TYPED: Partial<Record<PlatformId, { login: string; host?: string }>> = {
  github: { login: '@octocat' },
  gitlab: { login: 'ana', host: 'GL.example.com' },
  bitbucket: { login: '557058:c0b72ad0-1cb5-4018-9cdc-0cde8492c443' },
  'bitbucket-server': { login: 'ana', host: 'bb.example.com' },
  gitea: { login: 'ana', host: 'git.example.com' },
  forgejo: { login: 'ana', host: 'forge.example.org' },
  codeberg: { login: 'ana' },
  'azure-devops': { login: 'ana@example.com' },
  sourcehut: { login: 'ana' },
  gerrit: { login: 'ana', host: 'gerrit.example.com' },
  git: { login: 'ana@example.com' },
};
/** The fields of a source of each platform, as the form fills them. */
const SOURCES: Record<PlatformId, Record<string, unknown>> = {
  github: { org: 'acme' },
  gitlab: { groups: ['tools/web'] },
  bitbucket: { workspace: 'acme' },
  'bitbucket-server': { host: 'https://BB.example.com/', projects: ['PRJ', '~ana'] },
  gitea: { host: 'git.example.com', owners: ['core'] },
  forgejo: { host: 'forge.example.org', owners: ['core'] },
  codeberg: { owners: ['core'] },
  gogs: { host: 'gogs.example.com', owners: ['team'], depth: 50 },
  'azure-devops': { organization: 'contoso', projects: ['My Project'] },
  sourcehut: { users: ['~ana'] },
  gerrit: { host: 'gerrit.example.com' },
  git: { path: './repo' },
  'git-remote': { url: 'git@git.example.com:team/app.git', branch: 'main' },
};
const config = (yaml: string) => validateConfig(yaml);

describe('accounts of every platform', () => {
  it('the catalogue says how to write them, and agrees with the schema about the server', () => {
    expect(Object.keys(TYPED).sort()).toEqual(ACCOUNT_PLATFORM_LIST.map((p) => p.id).sort());
    for (const p of PLATFORM_LIST) {
      if (!p.account) {
        expect(['gogs', 'git-remote']).toContain(p.id);
        continue;
      }
      expect(platformNeedsHost(p.id), p.id).toBe(p.account.host === 'required');
      expect(new RegExp(p.account.pattern).test(p.account.placeholder), p.id).toBe(true);
      expect(p.account.label.en && p.account.label.es && p.account.hint.en && p.account.hint.es).toBeTruthy();
    }
  });
  for (const p of ACCOUNT_PLATFORM_LIST) {
    it(`${p.id}: what the form writes is accepted by the core`, () => {
      const typed = TYPED[p.id] as { login: string; host?: string };
      const r = parseAccount(typed.login, p.id, typed.host ?? '');
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.account.platform).toBe(p.id);
      const out = applyOps(null, personOps({ id: 'ana', name: 'Ana', accounts: [r.account] }), 'config');
      expect(config(out)).toEqual([]);
    });
  }
  it('asks for the server where there is none by default and refuses what is not an account', () => {
    for (const p of ['gitea', 'forgejo', 'gerrit', 'bitbucket-server'])
      expect(parseAccount('ana', p)).toEqual({ ok: false, reason: 'hostRequired' });
    expect(parseAccount('ana', 'bitbucket')).toEqual({ ok: false, reason: 'format' });
    expect(parseAccount('ana', 'git')).toEqual({ ok: false, reason: 'format' });
    expect(parseAccount('ana', 'azure-devops')).toEqual({ ok: false, reason: 'format' });
    expect(parseAccount('ana', 'gogs')).toEqual({ ok: false, reason: 'format' });
    expect(parseAccount('CONTOSO\\ana', 'azure-devops', 'tfs.example.com')).toMatchObject({ ok: true });
  });
  it('reads profile addresses and omits the default server', () => {
    expect(parseAccount('https://codeberg.org/ana', 'github')).toEqual({
      ok: true,
      account: { platform: 'codeberg', login: 'ana' },
    });
    expect(parseAccount('https://git.sr.ht.example.com/~ana', 'sourcehut')).toEqual({
      ok: true,
      account: { platform: 'sourcehut', host: 'git.sr.ht.example.com', login: '~ana' },
    });
    expect(parseAccount('https://git.example.com/ana', 'forgejo')).toEqual({
      ok: true,
      account: { platform: 'forgejo', host: 'git.example.com', login: 'ana' },
    });
    expect(parseAccount('ana', 'gitlab', 'gitlab.com')).toEqual({
      ok: true,
      account: { platform: 'gitlab', login: 'ana' },
    });
    expect(writtenAccount({ platform: 'azure-devops', host: 'dev.azure.com', login: 'a@x.io' })).toEqual({
      platform: 'azure-devops',
      login: 'a@x.io',
    });
  });
  it('tells apart the same login on two servers, and Forgejo from nothing on the same one', () => {
    const rows = [
      { id: 'ana', name: 'Ana', accounts: [{ platform: 'gitea', host: 'git.one.test', login: 'ana' }] },
      {
        id: 'bo',
        name: 'Bo',
        accounts: [
          { platform: 'gitea', host: 'git.two.test', login: 'ana' },
          { platform: 'git', login: 'bo' },
        ],
      },
    ] as unknown as PersonRow[];
    expect(rows.map((r) => accountLabel(r.accounts[0]!))).toEqual(['git.one.test/ana', 'git.two.test/ana']);
    expect(accountOwner(rows, { platform: 'forgejo', host: 'git.two.test', login: 'Ana' })?.id).toBe('bo');
    expect(accountOwner(rows, { platform: 'git', login: 'bo@example.com' })?.id).toBe('bo');
    const kinds = accountKinds(rows, 'en').map((k) => k.value);
    expect(kinds).toEqual(expect.arrayContaining(['gitea@git.one.test', 'gitea@git.two.test', 'git']));
    const all = rows.map((r) => ({
      ...r,
      login: '',
      status: 'activa' as const,
      last: null,
      repos: [],
    })) as unknown as PersonRow[];
    expect(filterRows(all, { ...noFilters(), accounts: 'gitea@git.two.test' }, new Date()).map((r) => r.id)).toEqual([
      'bo',
    ]);
    expect(mergeOps(rows[0]!, rows[1]!, new Set(['bo']))[0]).toMatchObject({
      value: { accounts: [{ host: 'git.one.test' }, { host: 'git.two.test' }, { platform: 'git' }] },
    });
  });
  it('warns when the published data is not enough to write an address', () => {
    expect(partialAccount({ platform: 'git', login: 'ana' })).toBe(true);
    expect(partialAccount({ platform: 'azure-devops', login: 'CONTOSO\\ana' })).toBe(false);
    expect(partialAccount({ platform: 'github', login: 'ana' })).toBe(false);
  });
  it('writes the Microsoft Entra identifiers that the core asks for together', () => {
    const acc = {
      platform: 'azure-devops',
      login: 'ana@example.com',
      tenant: '11111111-1111-1111-1111-111111111111',
      subject: '22222222-2222-2222-2222-222222222222',
    };
    expect(config(applyOps(null, personOps({ id: 'ana', name: 'Ana', accounts: [acc] }), 'config'))).toEqual([]);
  });
});

describe('sources of every platform', () => {
  it('has a case for each source type of the core', () => {
    expect(Object.keys(SOURCES).sort()).toEqual(Object.keys(SOURCE_SCHEMAS).sort());
  });
  for (const p of PLATFORM_LIST) {
    it(`${p.id}: what the form writes is accepted by the core`, () => {
      const clean = cleanSource({ ...newSource(p.id), ...SOURCES[p.id] });
      expect(sourceErrors(clean)).toEqual({ fields: {}, other: [] });
      expect(config(applyOps(null, [{ k: 'set', file: 'config', key: 'sources', value: [clean] }], 'config'))).toEqual(
        [],
      );
      expect(sourceTitle(clean)).toBeTruthy();
    });
    it(`${p.id}: an empty source points at its required fields`, () => {
      const errors = sourceErrors(cleanSource(newSource(p.id))).fields;
      for (const f of p.fields.filter((x) => x.required && x.default === undefined))
        expect(errors[f.name], f.name).toBe('required');
    });
  }
  it('says which field is wrong', () => {
    expect(sourceErrors(cleanSource({ type: 'gitea', host: 'bad host', owners: ['a'] })).fields.host).toBe('host');
    expect(
      sourceErrors(cleanSource({ type: 'gitea', host: 'git.example.com', owners: ['a'], token_env: 'no valid' })).fields
        .token_env,
    ).toBe('env');
    expect(
      sourceErrors(cleanSource({ type: 'gitea', host: 'git.example.com', owners: ['a'], insecure: true })).fields
        .insecure,
    ).toBe('insecure');
    expect(sourceErrors(cleanSource({ type: 'git-remote', url: 'https://u:p@example.com/a.git' })).fields.url).toBe(
      'url',
    );
    expect(
      sourceErrors(cleanSource({ type: 'git-remote', url: 'git@example.com:a.git', ssh_key_env: 'KEY' })).fields
        .known_hosts_env,
    ).toBe('knownHosts');
  });
  it('leaves out what was emptied and keeps what the form does not know', () => {
    const before: SourceEntry = {
      type: 'github',
      org: 'acme',
      host: '',
      token_env: '',
      later: 1,
      repos: { include: ['a*'] },
    };
    expect(cleanSource(before)).toEqual({
      type: 'github',
      org: 'acme',
      token_env: 'GITHUB_TOKEN',
      later: 1,
      repos: { include: ['a*'], exclude: [], archived: true, forks: false, branches: 'all' },
    });
  });
  it('offers the servers the configuration already names', () => {
    const cfg = {
      sources: [
        { type: 'forgejo', host: 'Forge.example.org' },
        { type: 'gitlab', host: 'gl.example.com' },
      ],
      people: [{ accounts: [{ platform: 'gitea', host: 'git.example.com' }] }],
      auth: { providers: [{ type: 'gitea', host: 'git.example.com' }] },
    };
    expect(knownHosts('gitea', cfg)).toEqual(['forge.example.org', 'git.example.com']);
    expect(knownHosts('gitlab', cfg, [{ platform: 'gitlab', host: 'gl.two.test', login: 'a' }])).toEqual([
      'gl.example.com',
      'gl.two.test',
    ]);
    expect(knownHosts('gerrit', cfg)).toEqual([]);
  });
});

describe('sign-in of every platform that offers it', () => {
  for (const p of SIGNIN_PLATFORM_LIST) {
    it(`${p.id}: what the form writes is accepted by the core`, () => {
      const o = p.oauth!;
      expect(o.app.create.en && o.app.where.es && o.app.settings.es).toBeTruthy();
      const d: Draft = {
        type: p.id as Draft['type'],
        label: '',
        host: o.host ? (p.defaultHost ?? 'git.example.com') : '',
        clientId: 'abc',
        proxy: o.proxy === 'required' ? 'https://auth.example.com' : '',
        visible: true,
      };
      expect(validateDrafts([d])).toEqual([{}]);
      expect(
        config(applyOps(null, [{ k: 'set', file: 'config', key: 'auth', value: authPatch([d]).auth }], 'config')),
      ).toEqual([]);
    });
  }
});

describe('icons', () => {
  it('every platform has its own, and anything else the neutral git one', () => {
    for (const p of PLATFORM_LIST)
      expect(platformIcon(p.id), p.id).not.toBe(p.id === 'git' || p.id === 'git-remote' ? 'code' : 'git');
    expect(platformIcon('svn')).toBe('git');
    expect(PLATFORMS.git.icon).toBe('git');
  });
});
