import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { summarize } from '../../../../cli/src/pipeline';
import { adminProfile, profileUrl } from '../../../src/features/admin/shared/platforms';
import { applyOps } from '../../../src/features/admin/shared/ops';
import { buildRows, filterRows, noFilters, sortRows } from '../../../src/features/admin/people/people';
import { ACTIVE_DAYS, FEW_COMMITS, STATUSES, STATUS_LOOK } from '../../../src/features/admin/shared/status';
import { cleanSource, sourceErrors } from '../../../src/features/admin/sources/sources';
import { addTokens } from '../../../src/utils/tokens';
import en from '../../../src/locales/en.json';
import es from '../../../src/locales/es.json';
import { numberFmt } from '../../../src/features/admin/shared/format';

const account = (platform: string, login: string, host?: string) => ({ platform, login, ...(host ? { host } : {}) });

describe('the profile of an account', () => {
  it('is on the server of its platform', () => {
    expect(profileUrl(account('github', 'octocat'))).toBe('https://github.com/octocat');
    expect(profileUrl(account('github', 'octocat', 'github.example.com'))).toBe('https://github.example.com/octocat');
    expect(profileUrl(account('gitlab', 'ana'))).toBe('https://gitlab.com/ana');
    expect(profileUrl(account('gitlab', 'ana', 'GitLab.Example.com'))).toBe('https://gitlab.example.com/ana');
    expect(profileUrl(account('gitea', 'ana', 'git.example.com:3000'))).toBe('https://git.example.com:3000/ana');
    expect(profileUrl(account('forgejo', 'ana', 'forge.example.org'))).toBe('https://forge.example.org/ana');
    expect(profileUrl(account('codeberg', 'ana'))).toBe('https://codeberg.org/ana');
    expect(profileUrl(account('sourcehut', '~ana'))).toBe('https://sr.ht/~ana');
    expect(profileUrl(account('bitbucket-server', 'ana', 'bb.example.com'))).toBe('https://bb.example.com/users/ana');
    expect(
      profileUrl(account('bitbucket-server', 'ana', 'bb.example.com'), {
        sources: [{ type: 'bitbucket-server', host: 'https://BB.example.com', context_path: '/bitbucket' }],
      }),
    ).toBe('https://bb.example.com/bitbucket/users/ana');
  });
  it('does not exist for plain git, for platforms without public profiles or without a server', () => {
    expect(profileUrl(account('git', 'ana'))).toBeNull();
    expect(profileUrl(account('git-remote', 'ana'))).toBeNull();
    expect(profileUrl(account('bitbucket', '557058:c0b72ad0-1cb5-4018-9cdc-0cde8492c443'))).toBeNull();
    expect(profileUrl(account('azure-devops', 'ana'))).toBeNull();
    expect(profileUrl(account('gerrit', 'ana', 'gerrit.example.com'))).toBeNull();
    expect(profileUrl(account('gitea', 'ana'))).toBeNull();
    expect(profileUrl(account('svn-next', 'ana', 'svn.example.com'))).toBeNull();
  });
  it('encodes odd names and refuses what would leave the profile', () => {
    expect(profileUrl(account('github', 'a b'))).toBe('https://github.com/a%20b');
    expect(profileUrl(account('gitlab', 'x/../y?z=1#f'))).toBe('https://gitlab.com/x%2F..%2Fy%3Fz%3D1%23f');
    expect(profileUrl(account('github', 'javascript:alert(1)'))).toBe('https://github.com/javascript%3Aalert(1)');
    expect(profileUrl(account('bitbucket-server', 'ana+dev@x', 'bb.example.com'))).toBe(
      'https://bb.example.com/users/ana%2Bdev%40x',
    );
    for (const login of ['', '  ', '.', '..', 'a\nb'])
      expect(profileUrl(account('github', login)), JSON.stringify(login)).toBeNull();
    for (const host of ['evil.example.com/path', 'user@evil.example.com', 'a b'])
      expect(profileUrl(account('gitlab', 'ana', host)), host).toBeNull();
  });
  it('is found for an administrator too', () => {
    expect(adminProfile('ana')).toEqual({ url: 'https://github.com/ana', platform: 'GitHub' });
    expect(adminProfile('gitlab.example.com/ana')).toEqual({
      url: 'https://gitlab.example.com/ana',
      platform: 'GitLab',
    });
    expect(adminProfile('git.example.com/ana', [{ type: 'gitea', host: 'git.example.com' }])).toEqual({
      url: 'https://git.example.com/ana',
      platform: 'Gitea',
    });
    expect(adminProfile('ana@example.com')).toBeNull();
  });
});

describe('the state of a person', () => {
  const now = new Date('2026-12-29T00:00:00Z');
  const day = (ago: number) => `${new Date(now.getTime() - ago * 86_400_000).toISOString().slice(0, 10)}T12:00:00Z`;
  const summary = (commits: number, ago: number) =>
    summarize(
      {
        person: { id: 'p', name: 'P', accounts: [] },
        events: {
          commits: Array.from({ length: commits }, () => ({ repo: 'r', date: day(ago), additions: 1, deletions: 0 })),
          pulls: [],
          reviews: [],
          issues: [],
          pipelines: [],
        },
        sources: [],
      } as unknown as Parameters<typeof summarize>[0],
      now,
    ).status;

  it('is explained with the limits the collector uses', () => {
    expect(summary(FEW_COMMITS, 0)).toBe('puntual');
    expect(summary(FEW_COMMITS + 1, ACTIVE_DAYS)).toBe('activa');
    expect(summary(FEW_COMMITS + 1, ACTIVE_DAYS + 1)).toBe('pasada');
  });
  it('has a word of its own in both languages and one order everywhere', () => {
    expect(STATUSES).toEqual(['activa', 'pasada', 'puntual']);
    expect(STATUSES.map((s) => (es as Record<string, string>)[`dash.status.${s}`])).toEqual([
      'Activa',
      'Inactiva',
      'Pocos commits',
    ]);
    expect(STATUSES.map((s) => (en as Record<string, string>)[`dash.status.${s}`])).toEqual([
      'Active',
      'Inactive',
      'Few commits',
    ]);
    expect(new Set(STATUSES.map((s) => STATUS_LOOK[s].icon)).size).toBe(3);
  });
  it('is not assumed for someone without a summary', () => {
    const rows = buildRows(
      [
        { id: 'ana', name: 'Ana', commits: 4, years: [2026] },
        { id: 'bo', name: 'Bo', commits: 1, years: [2026] },
      ],
      [{ id: 'bo', name: 'Bo', status: 'puntual', first: null, last: null, prs: 0, reviews: 0, repos: {} }],
      { id: 'all', from: null, to: null },
      [],
    );
    expect(rows[0]!.status).toBeNull();
    expect(filterRows(rows, { ...noFilters(), status: new Set(['puntual'] as const) }, now).map((p) => p.id)).toEqual([
      'bo',
    ]);
    expect(sortRows(rows, 'status', 1, 'en').map((p) => p.id)).toEqual(['bo', 'ana']);
  });
  it('writes thousands the same way in both languages', () => {
    expect(numberFmt('es-ES').format(1557)).toBe('1.557');
    expect(numberFmt('en-US').format(1557)).toBe('1,557');
  });
});

describe('a field that holds a list', () => {
  it('adds what is typed or pasted, one value for each, without blanks or repeats', () => {
    expect(addTokens('  tools ', [])).toMatchObject({ values: ['tools'], rejected: [] });
    expect(addTokens('a, b\nc\td  a', ['b']).values).toEqual(['b', 'a', 'c', 'd']);
    expect(addTokens(' , \n ', ['b']).values).toEqual(['b']);
  });
  it('keeps the spaces of the values that may have them', () => {
    expect(addTokens('My Project, Other\nThird one', [], false).values).toEqual(['My Project', 'Other', 'Third one']);
  });
  it('gives back what is refused, with the reason', () => {
    const only = (v: string) => (/^[a-z-]+$/.test(v) ? null : `bad ${v}`);
    expect(addTokens('ok, No!, fine, Bad?', [], true, only)).toEqual({
      values: ['ok', 'fine'],
      rejected: ['No!', 'Bad?'],
      reason: 'bad No!',
    });
  });
  it('writes a real list in the configuration', () => {
    const source = cleanSource({ type: 'gitlab', groups: addTokens('tools, web/front\ntools', []).values });
    expect(sourceErrors(source).fields).toEqual({});
    const yaml = applyOps(null, [{ k: 'set', file: 'config', key: 'sources', value: [source] }], 'config');
    expect((parse(yaml) as { sources: { groups: unknown }[] }).sources[0]!.groups).toEqual(['tools', 'web/front']);
  });
});
