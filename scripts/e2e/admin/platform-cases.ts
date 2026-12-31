/** The accounts, sources and sign-in providers of every platform, with long names and several servers. */
export const ACCOUNT_CASES: [string, string, string, string][] = [
  ['GitHub', 'github', 'octocat', 'bad name!'],
  ['GitLab', 'gitlab', 'ana', 'a b'],
  ['Bitbucket Cloud', 'bitbucket', '557058:1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d', 'nickname'],
  ['Bitbucket Server / Data Center', 'bitbucket-server', 'ana', 'a b'],
  ['Gitea', 'gitea', 'ana', 'a b'],
  ['Forgejo', 'forgejo', 'ana', 'a b'],
  ['Codeberg', 'codeberg', 'ana', 'a b'],
  ['Azure DevOps', 'azure-devops', 'ana@example.com', 'ana'],
  ['SourceHut', 'sourcehut', '~ana', 'a b'],
  ['Gerrit', 'gerrit', 'ana', 'a b'],
  ['Git (e-mail address)', 'git', 'ana@example.com', 'ana'],
];
export const SOURCE_NAMES = [
  'GitHub',
  'GitLab',
  'Bitbucket Cloud',
  'Bitbucket Server / Data Center',
  'Gitea',
  'Forgejo',
  'Codeberg',
  'Gogs',
  'Azure DevOps',
  'SourceHut',
  'Gerrit',
  'Git (local)',
  'Git (remote URL)',
];
export const SIGNIN_NAMES = ['GitHub', 'GitLab', 'Bitbucket Cloud', 'Gitea', 'Forgejo', 'Codeberg', 'Azure DevOps'];
export const LONG = 'Maximiliana-Alexandra Fernández de la Santísima Trinidad y Villaseñor';
export const MANY = [
  {
    platform: 'gitea',
    host: 'git.internal.engineering.example-company.test',
    login: 'maximiliana.alexandra.fernandez',
  },
  { platform: 'gitea', host: 'git.two.test', login: 'maxi' },
  { platform: 'forgejo', host: 'forge.example.org', login: 'maxi' },
  { platform: 'bitbucket', login: '557058:c0b72ad0-1cb5-4018-9cdc-0cde8492c443' },
  { platform: 'azure-devops', login: 'maximiliana' },
  { platform: 'git', login: 'maxi' },
  { platform: 'sourcehut', login: '~maxi' },
  { platform: 'gerrit', host: 'gerrit.example.com', login: 'maxi' },
];
export const PLATFORM_CONFIG = [
  'title: Acme Wrapped',
  'sources:',
  '  - { type: github, org: acme }',
  '  - { type: gitlab, host: gitlab.example.com, groups: [tools] }',
  '  - { type: gitea, host: git.internal.engineering.example-company.test, owners: [platform-engineering, developer-experience] }',
  '  - { type: gitea, host: git.two.test, owners: [core] }',
  '  - { type: codeberg, owners: [acme] }',
  '  - { type: gogs, host: gogs.example.com, owners: [team] }',
  '  - { type: azure-devops, organization: contoso }',
  '  - { type: git-remote, url: "git@git.example.com:team/a-repository-with-a-very-long-name.git" }',
  '  - { type: svn-next, address: somewhere }',
  'people: []',
  'admins: [ana]',
  'auth:',
  '  providers:',
  '    - { type: gitea, host: git.two.test, client_id: abc }',
  '',
].join('\n');

