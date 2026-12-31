import { L, account, filterField, tokenField, userField, hostField, ownersField, ownerField, NONE } from '../fields';
import type { PlatformInfo } from '../platforms.types';

export const bitbucket: PlatformInfo = {
  id: 'bitbucket',
  name: 'Bitbucket Cloud',
  icon: 'bitbucket',
  family: 'bitbucket',
  kind: 'api',
  defaultHost: 'bitbucket.org',
  hostRequired: false,
  tokenEnv: 'BITBUCKET_TOKEN',
  userEnv: 'BITBUCKET_USER',
  permissions: ['Repositories: Read', 'Pull requests: Read', 'Issues: Read', 'Pipelines: Read (optional)'],
  help: L(
    'A repository or workspace access token (BITBUCKET_TOKEN), or an Atlassian API token with the account email (BITBUCKET_USER and BITBUCKET_TOKEN).',
    'Un token de acceso de repositorio o de espacio de trabajo (BITBUCKET_TOKEN), o un token de API de Atlassian con el correo de la cuenta (BITBUCKET_USER y BITBUCKET_TOKEN).',
  ),
  capabilities: {
    commits: true,
    lines: 'exact',
    languages: 'exact',
    pulls: true,
    reviews: true,
    issues: true,
    pipelines: true,
  },
  oauth: {
    flow: 'proxy',
    scope: 'account',
    hostRequired: false,
    proxy: 'required',
    host: false,
    app: {
      create: L('Add an OAuth consumer', 'Añade un consumidor OAuth'),
      where: L(
        'In Bitbucket: the workspace settings, OAuth consumers, Add consumer.',
        'En Bitbucket: los ajustes del espacio de trabajo, OAuth consumers, Add consumer.',
      ),
      settings: L(
        'Ask for the Account: Read permission only. The secret is kept in the sign-in service, never in the browser.',
        'Pide solo el permiso Account: Read. El secreto se guarda en el servicio de acceso, nunca en el navegador.',
      ),
    },
  },
  account: account(
    L('account_id', 'account_id'),
    '557058:c0b72ad0-1cb5-4018-9cdc-0cde8492c443',
    L(
      'The account_id of the Atlassian account, not the nickname. The build log lists it for people without a configured account.',
      'El account_id de la cuenta de Atlassian, no el apodo. El registro de la compilación lo muestra para quienes no tienen cuenta configurada.',
    ),
    '^(?=.*[0-9])[A-Za-z0-9:-]{20,128}$',
    'none',
  ),
  fields: [
    ownerField(
      'workspace',
      L('Workspace', 'Espacio de trabajo'),
      L('Workspace identifier.', 'Identificador del espacio de trabajo.'),
    ),
    tokenField('BITBUCKET_TOKEN'),
    userField('BITBUCKET_USER'),
    {
      name: 'line_stats',
      label: L('Read the lines of every commit', 'Leer las líneas de cada commit'),
      required: false,
      kind: 'boolean',
      default: true,
      help: L(
        'Reads the lines of every commit (one extra request per commit). Without it, lines stay at zero.',
        'Lee las líneas de cada commit (una petición más por commit). Sin ello, las líneas quedan en cero.',
      ),
    },
    filterField,
  ],
  botPattern: '^(bitbucket[- ])?pipelines$|^bitbucket-(pipelines|bot)$',
  example: 'type: bitbucket\nworkspace: my-workspace\ntoken_env: BITBUCKET_TOKEN',
};

export const bitbucketServer: PlatformInfo = {
  id: 'bitbucket-server',
  name: 'Bitbucket Server / Data Center',
  icon: 'bitbucket',
  family: 'bitbucket-server',
  kind: 'api',
  hostRequired: true,
  tokenEnv: 'BITBUCKET_SERVER_TOKEN',
  permissions: ['Project: Read', 'Repository: Read'],
  help: L(
    'An HTTP access token (personal, project or repository) with read permission.',
    'Un token de acceso HTTP (personal, de proyecto o de repositorio) con permiso de lectura.',
  ),
  capabilities: { ...NONE, lines: 'none', pulls: true, reviews: true },
  oauth: null,
  account: account(
    L('User slug', 'Identificador de usuario (slug)'),
    'ana',
    L(
      'The user slug, as it appears in the profile address.',
      'El slug de usuario, como aparece en la dirección del perfil.',
    ),
    '^[A-Za-z0-9_][A-Za-z0-9_.@+-]{0,126}$',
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
        'Path of the application when it is not at the root, for example /bitbucket.',
        'Ruta de la aplicación cuando no está en la raíz, por ejemplo /bitbucket.',
      ),
    },
    ownersField(
      'projects',
      L('Projects', 'Proyectos'),
      L(
        'Project keys (PRJ) or personal projects (~user).',
        'Claves de proyecto (PRJ) o proyectos personales (~usuario).',
      ),
    ),
    tokenField('BITBUCKET_SERVER_TOKEN'),
    filterField,
  ],
  botPattern: '^jenkins$',
  example: 'type: bitbucket-server\nhost: bitbucket.example.com\nprojects: [PRJ]\ntoken_env: BITBUCKET_SERVER_TOKEN',
};
