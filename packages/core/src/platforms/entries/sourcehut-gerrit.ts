import { L, account, filterField, tokenField, userField, hostField, ownersField } from '../fields';
import type { PlatformInfo } from '../platforms.types';

export const sourcehut: PlatformInfo = {
  id: 'sourcehut',
  name: 'SourceHut',
  icon: 'sourcehut',
  family: 'sourcehut',
  kind: 'api',
  defaultHost: 'sr.ht',
  hostRequired: false,
  tokenEnv: 'SOURCEHUT_TOKEN',
  permissions: ['git.sr.ht: PROFILE (read)', 'git.sr.ht: REPOSITORIES (read)', 'git.sr.ht: OBJECTS (read)'],
  help: L(
    'A personal access token for git.sr.ht (OAuth 2.0 token) with read access. SourceHut has no pull requests: patches travel by mailing list and are not read.',
    'Un token de acceso personal de git.sr.ht (token OAuth 2.0) con acceso de lectura. SourceHut no tiene pull requests: los parches viajan por lista de correo y no se leen.',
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
  account: account(
    L('User', 'Usuario'),
    '~ana',
    L('The user of SourceHut, with the ~ prefix.', 'El usuario de SourceHut, con el prefijo ~.'),
    '^~[A-Za-z0-9_][A-Za-z0-9_.-]{0,100}$',
    'optional',
    { prefix: '~' },
  ),
  fields: [
    ownersField('users', L('Users', 'Usuarios'), L('Users, with the ~ prefix.', 'Usuarios, con el prefijo ~.')),
    hostField(false, 'sr.ht'),
    tokenField('SOURCEHUT_TOKEN'),
    filterField,
  ],
  botPattern: '^builds\\.sr\\.ht$',
  example: 'type: sourcehut\nusers: ["~my-user"]\ntoken_env: SOURCEHUT_TOKEN',
};

export const gerrit: PlatformInfo = {
  id: 'gerrit',
  name: 'Gerrit',
  icon: 'gerrit',
  family: 'gerrit',
  kind: 'api',
  hostRequired: true,
  tokenEnv: 'GERRIT_TOKEN',
  userEnv: 'GERRIT_USER',
  permissions: ['Read on refs/* of the projects', 'HTTP password of a user who can see the changes'],
  help: L(
    'The user name and the HTTP password of the account (Settings, HTTP Credentials). Commits come from merged changes; reviews are Code-Review votes.',
    'El nombre de usuario y la contraseña HTTP de la cuenta (Settings, HTTP Credentials). Los commits salen de los cambios integrados; las revisiones son los votos de Code-Review.',
  ),
  capabilities: {
    commits: true,
    lines: 'exact',
    languages: 'exact',
    pulls: true,
    reviews: true,
    issues: false,
    pipelines: false,
  },
  oauth: null,
  account: account(
    L('User name', 'Usuario'),
    'ana',
    L(
      'The user name of the account; without one, its account number.',
      'El nombre de usuario de la cuenta; si no tiene, su número de cuenta.',
    ),
    '^[A-Za-z0-9_][A-Za-z0-9_.@-]{0,126}$',
    'required',
  ),
  fields: [
    hostField(true),
    {
      name: 'context_path',
      label: L('Application path', 'Ruta de la aplicación'),
      required: false,
      kind: 'text',
      help: L(
        'Path of Gerrit when it is not at the root, for example /r.',
        'Ruta de Gerrit cuando no está en la raíz, por ejemplo /r.',
      ),
    },
    userField('GERRIT_USER'),
    tokenField('GERRIT_TOKEN'),
    filterField,
  ],
  botPattern: '^(jenkins|zuul|ci)$|^gerrit code review$',
  example: 'type: gerrit\nhost: gerrit.example.com\nuser_env: GERRIT_USER\ntoken_env: GERRIT_TOKEN',
};
