import { describe, expect, it } from 'vitest';
import { emptyEvents, publicLogin, type Person } from '@git-wrapped/core';
import { accountKey, assemblePeople } from '../src';

const ev = (sha: string, date = '2026-03-01T00:00:00Z') => {
  const e = emptyEvents();
  e.commits.push({ repo: 'r', sha, date, additions: 1, deletions: 0, files: 1, message: 'm', langs: {} });
  return e;
};

describe('identity across platforms', () => {
  it('joins the accounts of one person on any platform and server, by user', () => {
    const data = new Map([
      [accountKey('github', 'ana'), ev('1')],
      [accountKey('codeberg', 'ana'), ev('2')],
      [accountKey('gitea', 'ana', 'git.example.com'), ev('3')],
      [accountKey('bitbucket', 'ana.p'), ev('4')],
      [accountKey('azure-devops', 'ana@contoso.com'), ev('5')],
      [accountKey('gerrit', 'ana', 'g.example.com'), ev('6')],
      [accountKey('sourcehut', '~ana'), ev('7')],
      [accountKey('gitlab', 'ana', 'gl.example.com:8443'), ev('8')],
      [accountKey('git', 'ana@x.io'), ev('9')],
      [accountKey('gitea', 'otro', 'git.example.com'), ev('10')],
    ]);
    const people: Person[] = [
      {
        id: 'ana',
        name: 'Ana',
        accounts: [
          { platform: 'github', login: 'ana' },
          { platform: 'forgejo', host: 'codeberg.org', login: 'Ana' },
          { platform: 'gitea', host: 'git.example.com', login: 'ana' },
          { platform: 'bitbucket', login: 'ana.p' },
          { platform: 'azure-devops', login: 'ana@contoso.com' },
          { platform: 'gerrit', host: 'g.example.com', login: 'ana' },
          { platform: 'sourcehut', login: '~ana' },
          { platform: 'gitlab', host: 'gl.example.com:8443', login: 'ana' },
          { platform: 'git', login: 'ana@x.io' },
        ],
      },
    ];
    const out = assemblePeople(data, people, { mode: 'all-contributors', exclude: [] });
    expect(out.map((o) => o.person.id)).toEqual(['ana', 'otro']);
    expect(out[0]!.events.commits).toHaveLength(9);
    expect(out[0]!.sources.sort()).toEqual(
      ['azure-devops', 'bitbucket', 'gerrit', 'gitea', 'github', 'gitlab', 'git', 'sourcehut'].sort(),
    );
    expect(out[1]!.person.accounts).toEqual([{ platform: 'gitea', host: 'git.example.com', login: 'otro' }]);
  });

  it('drops the automation accounts of each platform', () => {
    const data = new Map([
      [accountKey('gitea', 'gitea-actions', 'g.example.com'), ev('1')],
      [accountKey('gitlab', 'project_5_bot_x', 'gl.example.com'), ev('2')],
      [accountKey('azure-devops', 'Project Collection Build Service (contoso)'), ev('3')],
      [accountKey('gerrit', 'jenkins', 'g.example.com'), ev('4')],
      [accountKey('gitea', 'persona', 'g.example.com'), ev('5')],
    ]);
    expect(assemblePeople(data, [], { mode: 'all-contributors', exclude: [] }).map((a) => a.person.id)).toEqual([
      'persona',
    ]);
  });

  it('a git without a platform only publishes the local part of the e-mail and the accounts are safe as identifiers', () => {
    const data = new Map([
      [accountKey('git', 'Ana.Dev@empresa.io'), ev('1')],
      [accountKey('azure-devops', 'luis@contoso.com'), ev('2')],
    ]);
    const out = assemblePeople(data, [], { mode: 'all-contributors', exclude: [] });
    expect(JSON.stringify(out.map((o) => o.person))).not.toMatch(/@|empresa|contoso/);
    expect(out.map((o) => o.person.id).sort()).toEqual(['ana.dev', 'luis']);
    expect(out.find((o) => o.person.id === 'ana.dev')!.person.accounts[0]!.platform).toBe('git');
  });

  it('a person can be declared with an e-mail alias of a local git', () => {
    const data = new Map([['email:ana@x.io', ev('1')]]);
    const out = assemblePeople(
      data,
      [{ id: 'ana', name: 'Ana', accounts: [{ platform: 'github', login: 'ana' }], aliases: ['email:ana@x.io'] }],
      { mode: 'list', exclude: [] },
    );
    expect(out[0]!.events.commits).toHaveLength(1);
    expect(out[0]!.sources).toEqual(['git']);
  });
});

describe('what is published of an account', () => {
  it('an account that is an e-mail is published without domain, also if the visible name is the e-mail', () => {
    const ev = emptyEvents();
    ev.commits.push({
      repo: 'r',
      sha: '1',
      date: '2026-01-01T00:00:00Z',
      additions: 1,
      deletions: 0,
      files: 1,
      message: 'm',
    });
    const out = assemblePeople(new Map([['azure-devops:dev.azure.com:ana@contoso.com', ev]]), [], {
      mode: 'all-contributors',
      exclude: [],
      names: new Map([['azure-devops:dev.azure.com:ana@contoso.com', 'ana@contoso.com']]),
    });
    expect(JSON.stringify(out.map((a) => a.person))).not.toContain('contoso');
    expect(publicLogin('ana@contoso.com')).toBe('ana');
    expect(publicLogin('ana')).toBe('ana');
  });
});
