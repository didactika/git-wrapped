import { describe, expect, it } from 'vitest';
import {
  ConfigSchema,
  PLATFORMS,
  PLATFORM_LIST,
  SOURCE_TYPES,
  accountKey,
  isBotAccount,
  parseAccountKey,
  parseConfig,
  originOf,
  platformCatalog,
  credentialEnvNames,
} from '../../src';

const fails = (yaml: string, text: RegExp) => expect(() => parseConfig(yaml)).toThrow(text);
const src = (s: string) => parseConfig(`sources:\n  - ${s}\n`).sources[0] as Record<string, unknown>;

describe('platform catalogue', () => {
  it('every platform has its schema, its valid example and the data the interface needs', () => {
    expect(SOURCE_TYPES.sort()).toEqual(Object.keys(PLATFORMS).sort());
    for (const p of platformCatalog()) {
      expect(p.name).toBeTruthy();
      expect(p.help.en && p.help.es).toBeTruthy();
      expect(p.permissions.length).toBeGreaterThan(0);
      expect(p.fields.length).toBeGreaterThan(0);
      for (const f of p.fields) expect(f.help.en && f.help.es, `${p.id}.${f.name}`).toBeTruthy();
      const cfg = ConfigSchema.parse({ sources: [parseYamlLite(p.example)] });
      expect(cfg.sources[0]!.type).toBe(p.id);
      if (p.tokenEnv) expect(p.fields.some((f) => f.name === 'token_env')).toBe(true);
    }
    expect(PLATFORM_LIST.map((p) => p.id)).toEqual(
      expect.arrayContaining([
        'github',
        'gitlab',
        'bitbucket',
        'bitbucket-server',
        'gitea',
        'forgejo',
        'codeberg',
        'gogs',
        'azure-devops',
        'sourcehut',
        'gerrit',
        'git',
        'git-remote',
      ]),
    );
  });
  it('the catalogue is pure JSON: the interface can serialise it', () => {
    expect(() => JSON.stringify(platformCatalog())).not.toThrow();
    expect(JSON.parse(JSON.stringify(platformCatalog()))).toHaveLength(PLATFORM_LIST.length);
  });
  it('the capabilities say which metrics are left out', () => {
    expect(PLATFORMS.github.capabilities).toMatchObject({ pulls: true, reviews: true, issues: true, pipelines: false });
    expect(PLATFORMS.sourcehut.capabilities).toMatchObject({ pulls: false, reviews: false, issues: false });
    expect(PLATFORMS['azure-devops'].capabilities.lines).toBe('files');
    expect(PLATFORMS.git.capabilities.languages).toBe('exact');
  });
});

describe('configuration sources', () => {
  it('existing configurations stay valid and keep their default values', () => {
    expect(src('{ type: github, org: acme }')).toMatchObject({
      token_env: 'GITHUB_TOKEN',
      repos: { include: ['*'], exclude: [], archived: true, forks: false, branches: 'all' },
    });
    expect(src('{ type: gitlab, groups: [a/b] }')).toMatchObject({ host: 'gitlab.com', token_env: 'GITLAB_TOKEN' });
    expect(src('{ type: git, path: ./r }')).toEqual({ type: 'git', path: './r' });
    expect(src('{ type: github, org: acme, repos: { archived: false, branches: default } }')).toMatchObject({
      repos: { archived: false, branches: 'default' },
    });
  });
  it('fills in the default values of each new platform', () => {
    expect(src('{ type: bitbucket, workspace: acme }')).toMatchObject({
      token_env: 'BITBUCKET_TOKEN',
      line_stats: true,
    });
    expect(src('{ type: bitbucket-server, host: bb.example.com, projects: [PRJ, "~ana"] }')).toMatchObject({
      token_env: 'BITBUCKET_SERVER_TOKEN',
    });
    expect(src('{ type: codeberg, owners: [a] }')).toMatchObject({ host: 'codeberg.org', token_env: 'CODEBERG_TOKEN' });
    expect(src('{ type: forgejo, host: git.example.com, owners: [a] }')).toMatchObject({ token_env: 'FORGEJO_TOKEN' });
    expect(src('{ type: azure-devops, organization: contoso }')).toMatchObject({
      host: 'dev.azure.com',
      projects: [],
      token_env: 'AZURE_DEVOPS_TOKEN',
    });
    expect(src('{ type: sourcehut, users: ["~ana"] }')).toMatchObject({ host: 'sr.ht', token_env: 'SOURCEHUT_TOKEN' });
    expect(src('{ type: gerrit, host: g.example.com }')).toMatchObject({
      user_env: 'GERRIT_USER',
      token_env: 'GERRIT_TOKEN',
    });
    expect(src('{ type: git-remote, url: "https://h.example/a.git" }')).toMatchObject({ token_user: 'x-access-token' });
    expect(src('{ type: github, org: acme, host: ghe.example.com }')).toMatchObject({ host: 'ghe.example.com' });
  });
  it('errors name the field and say what is missing', () => {
    fails('sources:\n  - { type: svn }\n', /sources\.0\.type: invalid source type; use one of: github, gitlab/);
    fails('sources:\n  - { type: gitea, owners: [a] }\n', /sources\.0\.host/);
    fails('sources:\n  - { type: gitea, host: x.example.com, owners: [] }\n', /sources\.0\.owners: name at least/);
    fails('sources:\n  - { type: bitbucket }\n', /sources\.0\.workspace/);
    fails('sources:\n  - { type: gerrit, host: "https://g.example.com" }\n', /sources\.0\.host: must be a server name/);
    fails(
      'sources:\n  - { type: gerrit, host: g.example.com, token_env: "not valid" }\n',
      /sources\.0\.token_env: must be the name of an environment variable/,
    );
    fails('sources:\n  - { type: sourcehut, users: [] }\n', /sources\.0\.users/);
    fails(
      'sources:\n  - { type: bitbucket-server, host: b.example.com, projects: [A], context_path: "/a b" }\n',
      /sources\.0\.context_path/,
    );
    fails(
      'sources:\n  - { type: gitea, host: git.example.com, owners: [a], insecure: true }\n',
      /sources\.0\.insecure: http is only accepted with “localhost”/,
    );
    fails('sources:\n  - { owner: a }\n', /sources\.0/);
  });
  it('http only on local servers', () => {
    expect(originOf('git.example.com')).toBe('https://git.example.com');
    expect(originOf('git.example.com', true)).toBe('https://git.example.com');
    expect(originOf('localhost:3000', true)).toBe('http://localhost:3000');
    expect(originOf('127.0.0.1:3000', false)).toBe('https://127.0.0.1:3000');
  });
  it('people accounts admit any platform and demand the server when it has none of its own', () => {
    const ok = parseConfig(
      'people:\n  - { id: a, name: A, accounts: [{ platform: codeberg, login: a }, { platform: gitea, host: g.example.com, login: a }, { platform: bitbucket, login: a }, { platform: azure-devops, login: a@x.io }, { platform: sourcehut, login: "~a" }, { platform: gerrit, host: g.example.com, login: a }] }\n',
    );
    expect(ok.people[0]!.accounts).toHaveLength(6);
    fails(
      'people:\n  - { id: a, name: A, accounts: [{ platform: gitea, login: a }] }\n',
      /people\.0\.accounts\.0\.host: the platform “gitea” needs “host”/,
    );
    fails(
      'people:\n  - { id: a, name: A, accounts: [{ platform: svn, login: a }] }\n',
      /accounts\.0\.platform: must be one of: github, gitlab/,
    );
  });
  it('the names of the variables with credentials are detected to redact them', () => {
    const cfg = parseConfig(
      'sources:\n  - { type: gerrit, host: g.example.com, user_env: GU, token_env: MIPASS }\n  - { type: git-remote, url: "git@h.example:a.git", ssh_key_env: KEY, known_hosts_env: KH }\n  - { type: git, path: . }\n',
    );
    expect(credentialEnvNames(cfg.sources).sort()).toEqual(['KEY', 'MIPASS']);
  });
});

describe('account keys', () => {
  it('are stable and per user; Gitea, Forgejo and Codeberg share the key', () => {
    expect(accountKey('github', 'Ana')).toBe('github:ana');
    expect(accountKey('github', 'Ana', 'github.com')).toBe('github:ana');
    expect(accountKey('github', 'Ana', 'ghe.example.com')).toBe('github:ghe.example.com:ana');
    expect(accountKey('gitlab', 'ana')).toBe('gitlab:gitlab.com:ana');
    expect(accountKey('gitlab', 'ana', 'G.Example.com')).toBe('gitlab:g.example.com:ana');
    expect(accountKey('codeberg', 'ana')).toBe('gitea:codeberg.org:ana');
    expect(accountKey('forgejo', 'ana', 'codeberg.org')).toBe('gitea:codeberg.org:ana');
    expect(accountKey('gitea', 'ana', 'git.example.com:3000')).toBe('gitea:git.example.com:3000:ana');
    expect(accountKey('bitbucket', 'ana')).toBe('bitbucket:bitbucket.org:ana');
    expect(accountKey('azure-devops', 'Ana@X.io')).toBe('azure-devops:dev.azure.com:ana@x.io');
    expect(accountKey('git', 'Ana@X.io')).toBe('email:ana@x.io');
    expect(accountKey('git-remote', 'ana@x.io')).toBe('email:ana@x.io');
    expect(accountKey('sourcehut', '~ana')).toBe('sourcehut:sr.ht:~ana');
  });
  it('can be split, also with a port in the server', () => {
    expect(parseAccountKey('github:ana')).toEqual({ platform: 'github', login: 'ana' });
    expect(parseAccountKey('github:ghe.example.com:ana')).toEqual({
      platform: 'github',
      host: 'ghe.example.com',
      login: 'ana',
    });
    expect(parseAccountKey('gitlab:g.example.com:8443:ana')).toEqual({
      platform: 'gitlab',
      host: 'g.example.com:8443',
      login: 'ana',
    });
    expect(parseAccountKey('email:ana@x.io')).toEqual({ platform: 'email', login: 'ana@x.io' });
    expect(parseAccountKey('azure-devops:dev.azure.com:ana@x.io')).toEqual({
      platform: 'azure-devops',
      host: 'dev.azure.com',
      login: 'ana@x.io',
    });
  });
  it('recognises automation accounts per platform', () => {
    expect(isBotAccount('github', 'dependabot[bot]')).toBe(true);
    expect(isBotAccount('gitlab', 'project_123_bot_abcdef')).toBe(true);
    expect(isBotAccount('gitlab', 'ghost')).toBe(true);
    expect(isBotAccount('gitea', 'gitea-actions')).toBe(true);
    expect(isBotAccount('azure-devops', 'project collection build service (contoso)')).toBe(true);
    expect(isBotAccount('gerrit', 'jenkins')).toBe(true);
    expect(isBotAccount('bitbucket', 'bitbucket-pipelines')).toBe(true);
    expect(isBotAccount('github', 'ana')).toBe(false);
    expect(isBotAccount('gitea', 'robert')).toBe(false);
    expect(isBotAccount('desconocida', 'ana')).toBe(false);
  });
});

/** Minimal YAML of the example (one key: value per line, lists on one line) without depending on another library in the test. */
function parseYamlLite(text: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const line of text.split('\n')) {
    const i = line.indexOf(':');
    const k = line.slice(0, i).trim();
    const v = line.slice(i + 1).trim();
    out[k] = v.startsWith('[')
      ? JSON.parse(v.replace(/([A-Za-z0-9~._-]+)(?=[,\]])/g, '"$1"').replace(/\["\[/, '['))
      : v.replace(/^"|"$/g, '');
  }
  return out;
}

describe('identity of accounts', () => {
  const cfg = (account: string) => () => parseConfig(`people:\n  - { id: ana, name: Ana, accounts: [ ${account} ] }\n`);
  const G = 'aaaaaaaa-0000-0000-0000-000000000001';
  it('tenant and subject are GUIDs, go together and only on azure-devops', () => {
    expect(cfg(`{ platform: azure-devops, login: a@x.io, tenant: ${G}, subject: ${G} }`)).not.toThrow();
    expect(cfg(`{ platform: azure-devops, login: a@x.io }`)).not.toThrow();
    expect(cfg(`{ platform: azure-devops, login: a@x.io, subject: ${G} }`)).toThrow(/tenant/);
    expect(cfg(`{ platform: azure-devops, login: a@x.io, tenant: contoso.com, subject: ${G} }`)).toThrow(/GUID/);
    expect(cfg(`{ platform: github, login: ana, subject: ${G} }`)).toThrow(/azure-devops/);
  });
  it('a Bitbucket account_id with “:” is put back whole', () => {
    const k = accountKey('bitbucket', '557058:AbC');
    expect(k).toBe('bitbucket:bitbucket.org:557058:abc');
    expect(parseAccountKey(k)).toEqual({ platform: 'bitbucket', host: 'bitbucket.org', login: '557058:abc' });
  });
});
