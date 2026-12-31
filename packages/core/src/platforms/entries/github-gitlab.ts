import { L, account, filterField, tokenField, hostField, ownersField, ownerField } from '../fields';
import type { PlatformInfo } from '../platforms.types';

export const github: PlatformInfo = {
  id: 'github',
  name: 'GitHub',
  icon: 'github',
  family: 'github',
  kind: 'api',
  defaultHost: 'github.com',
  hostRequired: false,
  tokenEnv: 'GITHUB_TOKEN',
  permissions: ['Contents: Read', 'Pull requests: Read', 'Issues: Read', 'Metadata: Read'],
  help: L(
    'A fine-grained token or a GitHub App installation. GitHub Enterprise Server is read with the host field.',
    'Un token de grano fino o una instalación de GitHub App. GitHub Enterprise Server se lee con el campo host.',
  ),
  capabilities: {
    commits: true,
    lines: 'exact',
    languages: 'estimated',
    pulls: true,
    reviews: true,
    issues: true,
    pipelines: false,
  },
  oauth: {
    flow: 'proxy',
    scope: 'read:user',
    hostRequired: false,
    proxy: 'required',
    host: false,
    app: {
      create: L('Create a GitHub App', 'Crea una GitHub App'),
      where: L(
        'In GitHub: Settings, Developer settings, GitHub Apps, New GitHub App.',
        'En GitHub: Settings, Developer settings, GitHub Apps, New GitHub App.',
      ),
      settings: L(
        'Read-only permissions. Generate a client secret and keep it in the sign-in service, never in the browser.',
        'Permisos de solo lectura. Genera un client secret y guárdalo en el servicio de acceso, nunca en el navegador.',
      ),
    },
  },
  account: account(
    L('User name', 'Usuario'),
    'octocat',
    L(
      'For example octocat, @octocat or https://github.com/octocat',
      'Por ejemplo octocat, @octocat o https://github.com/octocat',
    ),
    '^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$',
    'optional',
    { lookup: true },
  ),
  fields: [
    ownerField('org', L('Organization', 'Organización'), L('Organization (or user).', 'Organización (o usuario).')),
    hostField(false),
    tokenField('GITHUB_TOKEN'),
    filterField,
  ],
  botPattern:
    '^(copilot|copilot-swe-agent|copilot-pull-request-reviewer|github-advanced-security|advanced-security|google-labs-jules)$',
  example: 'type: github\norg: my-organization\ntoken_env: GITHUB_TOKEN',
};

export const gitlab: PlatformInfo = {
  id: 'gitlab',
  name: 'GitLab',
  icon: 'gitlab',
  family: 'gitlab',
  kind: 'api',
  defaultHost: 'gitlab.com',
  hostRequired: false,
  tokenEnv: 'GITLAB_TOKEN',
  permissions: ['read_api', 'read_repository'],
  help: L(
    'A personal, group or project access token with the Reporter role or higher. It works with gitlab.com and with self-managed servers.',
    'Un token personal, de grupo o de proyecto con rol Reporter o superior. Sirve para gitlab.com y para servidores propios.',
  ),
  capabilities: {
    commits: true,
    lines: 'exact',
    languages: 'none',
    pulls: true,
    reviews: true,
    issues: true,
    pipelines: true,
  },
  oauth: {
    flow: 'pkce',
    scope: 'read_user',
    hostRequired: false,
    proxy: 'none',
    host: true,
    app: {
      create: L('Create an application in GitLab', 'Crea una aplicación en GitLab'),
      where: L(
        'In GitLab: Preferences, Applications, Add new application.',
        'En GitLab: Preferences, Applications, Add new application.',
      ),
      settings: L(
        'Ask for the read_user scope only and leave “Confidential” off: the sign-in uses PKCE and no secret.',
        'Pide solo el alcance read_user y deja sin marcar «Confidential»: el acceso usa PKCE, sin secreto.',
      ),
    },
  },
  account: account(
    L('User name', 'Usuario'),
    'ana',
    L('The user name, without @, or the profile address.', 'El nombre de usuario, sin @, o la dirección del perfil.'),
    '^[A-Za-z0-9_][A-Za-z0-9_.-]{0,254}$',
    'optional',
  ),
  fields: [
    ownersField('groups', L('Groups', 'Grupos'), L('Groups, with subgroups included.', 'Grupos, con sus subgrupos.')),
    hostField(false, 'gitlab.com'),
    tokenField('GITLAB_TOKEN'),
    filterField,
  ],
  botPattern: '^(project|group)_\\d+_bot|^ghost$',
  example: 'type: gitlab\nhost: gitlab.example.com\ngroups: [my-group]\ntoken_env: GITLAB_TOKEN',
};
