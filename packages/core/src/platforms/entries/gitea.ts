import { L, account, filterField, tokenField, hostField, insecureField, ownersField } from '../fields';
import type { PlatformInfo } from '../platforms.types';

export const gitea: PlatformInfo = giteaInfo('gitea', 'Gitea', 'GITEA_TOKEN', undefined);

export const forgejo: PlatformInfo = giteaInfo('forgejo', 'Forgejo', 'FORGEJO_TOKEN', undefined);

export const codeberg: PlatformInfo = giteaInfo('codeberg', 'Codeberg', 'CODEBERG_TOKEN', 'codeberg.org');

export const gogs: PlatformInfo = {
  id: 'gogs',
  name: 'Gogs',
  icon: 'gogs',
  family: 'gogs',
  kind: 'api',
  hostRequired: true,
  tokenEnv: 'GOGS_TOKEN',
  permissions: ['Access token of a user who can read the repositories'],
  help: L(
    'Gogs does not publish its commits through the API, so the repositories are listed with the API and read by cloning them (as git-remote does). It offers no pull requests or reviews through its API.',
    'Gogs no publica sus commits por la API, así que los repositorios se listan con la API y se leen clonándolos (como hace git-remote). Su API no ofrece pull requests ni revisiones.',
  ),
  capabilities: {
    commits: true,
    lines: 'exact',
    languages: 'exact',
    pulls: false,
    reviews: false,
    issues: false,
    pipelines: false,
  },
  oauth: null,
  account: null,
  fields: [
    hostField(true),
    ownersField(
      'owners',
      L('Organizations or users', 'Organizaciones o usuarios'),
      L('Organizations or users.', 'Organizaciones o usuarios.'),
    ),
    tokenField('GOGS_TOKEN'),
    {
      name: 'depth',
      label: L('Commits per clone', 'Commits por clonado'),
      required: false,
      kind: 'number',
      help: L('Limits each clone to the last N commits.', 'Limita cada clonado a los últimos N commits.'),
    },
    filterField,
  ],
  botPattern: '',
  example: 'type: gogs\nhost: gogs.example.com\nowners: [my-team]\ntoken_env: GOGS_TOKEN',
};

function giteaInfo(
  id: 'gitea' | 'forgejo' | 'codeberg',
  name: string,
  env: string,
  host: string | undefined,
): PlatformInfo {
  return {
    id,
    name,
    icon: id,
    family: 'gitea',
    kind: 'api',
    ...(host ? { defaultHost: host } : {}),
    hostRequired: !host,
    tokenEnv: env,
    permissions: ['read:repository', 'read:organization', 'read:user', 'read:issue'],
    help: L(
      'An access token (Settings, Applications) with read scopes. The same collector reads Gitea, Forgejo and Codeberg.',
      'Un token de acceso (Ajustes, Aplicaciones) con alcances de lectura. El mismo colector lee Gitea, Forgejo y Codeberg.',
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
      flow: 'pkce',
      scope: 'read:user',
      hostRequired: !host,
      proxy: 'optional',
      host: true,
      app: {
        create: L('Create an OAuth2 application', 'Crea una aplicación OAuth2'),
        where: L(
          `In ${name}: Settings, Applications, Create a new OAuth2 application.`,
          `En ${name}: Settings, Applications, Create a new OAuth2 application.`,
        ),
        settings: L(
          'Leave “Confidential client” off: the sign-in uses PKCE and no secret.',
          'Deja sin marcar «Confidential client»: el acceso usa PKCE, sin secreto.',
        ),
      },
    },
    account: account(
      L('User name', 'Usuario'),
      'ana',
      L('The user name, without @, or the profile address.', 'El nombre de usuario, sin @, o la dirección del perfil.'),
      '^[A-Za-z0-9_][A-Za-z0-9_.-]{0,254}$',
      host ? 'none' : 'required',
    ),
    fields: [
      ...(host ? [hostField(false, host)] : [hostField(true)]),
      ownersField(
        'owners',
        L('Organizations or users', 'Organizaciones o usuarios'),
        L('Organizations or users.', 'Organizaciones o usuarios.'),
      ),
      tokenField(env),
      insecureField,
      filterField,
    ],
    botPattern: '^(gitea|forgejo)-actions$',
    example: `type: ${id}\n${host ? '' : 'host: git.example.com\n'}owners: [my-organization]\ntoken_env: ${env}`,
  };
}
