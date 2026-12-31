import { L, account } from '../fields';
import type { PlatformInfo } from '../platforms.types';

export const git: PlatformInfo = {
  id: 'git',
  name: 'Git (local)',
  icon: 'git',
  family: 'git',
  kind: 'git',
  hostRequired: false,
  permissions: ['Read access to the folder'],
  help: L(
    'A repository already on the disk of the machine that builds the site. The authors are identified by the local part of their email, which is not published.',
    'Un repositorio que ya está en el disco de la máquina que construye el sitio. Los autores se identifican por la parte local de su correo, que no se publica.',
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
    L('E-mail address', 'Correo electrónico'),
    'ana@example.com',
    L(
      'The address of the commits, also for Gogs and remote repositories. Only the part before @ is published.',
      'El correo de los commits, también para Gogs y los repositorios remotos. Solo se publica la parte anterior a @.',
    ),
    '^[^\\s<>@]+@[^\\s<>@]+$',
    'none',
    { email: true, name: L('Git (e-mail address)', 'Git (correo)') },
  ),
  fields: [
    {
      name: 'path',
      label: L('Folder', 'Carpeta'),
      required: true,
      kind: 'text',
      help: L('Folder of the repository.', 'Carpeta del repositorio.'),
    },
    {
      name: 'name',
      label: L('Name shown', 'Nombre que se muestra'),
      required: false,
      kind: 'text',
      help: L('Name shown for the repository.', 'Nombre con el que se muestra el repositorio.'),
    },
  ],
  botPattern: '',
  example: 'type: git\npath: ./my-repository',
};

export const gitRemote: PlatformInfo = {
  id: 'git-remote',
  name: 'Git (remote URL)',
  icon: 'git',
  family: 'git',
  kind: 'git',
  hostRequired: false,
  permissions: ['Read access to the repository (token, or deploy key with read access)'],
  help: L(
    'Any server that speaks git over https or ssh. The repository is cloned without hooks into a temporary folder, read and deleted. Authors are identified by the local part of their email.',
    'Cualquier servidor que hable git por https o ssh. El repositorio se clona sin hooks en una carpeta temporal, se lee y se borra. Los autores se identifican por la parte local de su correo.',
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
    {
      name: 'url',
      label: L('Repository address', 'Dirección del repositorio'),
      required: true,
      kind: 'text',
      help: L(
        'https://, ssh:// or git@host:path address of the repository, without credentials.',
        'Dirección https://, ssh:// o git@host:ruta del repositorio, sin credenciales.',
      ),
    },
    {
      name: 'name',
      label: L('Name shown', 'Nombre que se muestra'),
      required: false,
      kind: 'text',
      help: L('Name shown for the repository.', 'Nombre con el que se muestra el repositorio.'),
    },
    {
      name: 'branch',
      label: L('Branch', 'Rama'),
      required: false,
      kind: 'text',
      help: L(
        'Branch to read. By default, the one the server marks as default.',
        'Rama que se lee. Por defecto, la que marca el servidor.',
      ),
    },
    {
      name: 'depth',
      label: L('Commits to read', 'Commits que se leen'),
      required: false,
      kind: 'number',
      help: L('Reads only the last N commits.', 'Lee solo los últimos N commits.'),
    },
    {
      name: 'token_env',
      label: L('Credential', 'Credencial'),
      required: false,
      kind: 'env',
      help: L(
        'Name of the environment variable that holds the token (https). Without it the repository is read anonymously.',
        'Nombre de la variable de entorno que contiene el token (https). Sin ella, el repositorio se lee sin credenciales.',
      ),
    },
    {
      name: 'token_user',
      label: L('User sent with the token', 'Usuario que acompaña al token'),
      required: false,
      kind: 'text',
      default: 'x-access-token',
      help: L(
        'User name sent with the token, for servers that ask for a specific one (for example oauth2).',
        'Nombre de usuario que acompaña al token, para los servidores que piden uno concreto (por ejemplo oauth2).',
      ),
    },
    {
      name: 'ssh_key_env',
      label: L('Deploy key', 'Clave de despliegue'),
      required: false,
      kind: 'env',
      help: L(
        'Environment variable with the private deploy key (ssh).',
        'Variable de entorno con la clave de despliegue privada (ssh).',
      ),
    },
    {
      name: 'known_hosts_env',
      label: L('known_hosts of the server', 'known_hosts del servidor'),
      required: false,
      kind: 'env',
      help: L(
        'Environment variable with the known_hosts line of the server (required with ssh).',
        'Variable de entorno con la línea known_hosts del servidor (obligatoria con ssh).',
      ),
    },
  ],
  botPattern: '',
  example: 'type: git-remote\nurl: https://git.example.com/team/app.git\ntoken_env: REPO_TOKEN',
};
