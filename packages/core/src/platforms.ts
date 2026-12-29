import './zodcfg';
import { z } from 'zod';
import { ACCOUNT_NAME, ENV_NAME, HOSTNAME, trimSlashes } from './security';

/**
 * Catálogo de plataformas de git que el motor sabe leer. Cada entrada describe, en un solo sitio:
 *  - el esquema de configuración de su fuente (`sources[]`),
 *  - los datos que la interfaz necesita para ofrecerla (nombre, icono, campos, ayuda, variable de entorno, permisos),
 *  - qué métricas aporta, para que las pantallas sin datos se omitan,
 *  - cómo se reconocen sus cuentas (familia, servidor por defecto, bots) y si admite inicio de sesión.
 * El colector de cada plataforma vive en `@git-wrapped/collect`; aquí no hay nada que dependa de Node.
 */

export type PlatformId =
  | 'github' | 'gitlab' | 'bitbucket' | 'bitbucket-server' | 'gitea' | 'forgejo' | 'codeberg' | 'gogs'
  | 'azure-devops' | 'sourcehut' | 'gerrit' | 'git' | 'git-remote';

export interface Localized { en: string; es: string }

export interface PlatformField {
  name: string;
  /** Nombre del campo en los formularios. */
  label: Localized;
  required: boolean;
  kind: 'text' | 'list' | 'number' | 'boolean' | 'env' | 'host' | 'choice' | 'filter';
  default?: string | number | boolean | string[];
  help: Localized;
}

export type LineSupport = 'exact' | 'estimated' | 'files' | 'none';

export interface Capabilities {
  commits: boolean;
  /** Líneas añadidas y borradas por commit. */
  lines: LineSupport;
  /** Líneas por lenguaje: exactas (por archivo), estimadas (según los lenguajes del repositorio) o ninguna. */
  languages: 'exact' | 'estimated' | 'none';
  pulls: boolean;
  reviews: boolean;
  issues: boolean;
  pipelines: boolean;
}

export interface OAuthInfo {
  /** `pkce`: el navegador intercambia el código sin secreto. `proxy`: el servicio de autenticación guarda el secreto. */
  flow: 'pkce' | 'proxy';
  scope: string;
  hostRequired: boolean;
  /** Si el inicio de sesión necesita la dirección del servicio de autenticación (`required`), la admite (`optional`) o no la usa (`none`). */
  proxy: 'required' | 'optional' | 'none';
  /** Con `true`, la plataforma tiene inquilinos (Azure DevOps usa Microsoft Entra). */
  tenant?: boolean;
  /** Si el proveedor lleva el servidor de la instancia (`auth.providers[].host`). */
  host: boolean;
  /** Cómo crear la aplicación de inicio de sesión: qué se crea, dónde y con qué permisos. */
  app: { create: Localized; where: Localized; settings: Localized };
}

/** Un identificador adicional de una cuenta (Azure DevOps: inquilino y objeto de Microsoft Entra). Van todos o ninguno. */
export interface AccountIdentity { name: 'tenant' | 'subject'; label: Localized; pattern: string }

/** Cómo se escribe una cuenta de la plataforma en `people[].accounts`, para ofrecerla y comprobarla en un formulario. */
export interface AccountFormat {
  /** Nombre con el que se ofrece la cuenta, si no es el de la plataforma. */
  name?: Localized;
  /** Qué es el `login`. */
  label: Localized;
  placeholder: string;
  hint: Localized;
  /** Expresión que debe cumplir el `login`. Solo la aplican los formularios: el esquema admite cualquier texto. */
  pattern: string;
  /** Si la cuenta lleva `host`. */
  host: 'required' | 'optional' | 'none';
  /** Signo que antecede al `login` y se añade si falta (SourceHut, «~»). */
  prefix?: string;
  /** El `login` es una dirección de correo de la que solo se publica la parte anterior a «@». */
  email?: boolean;
  /** El navegador puede preguntar a la plataforma si la cuenta existe (solo en su servidor por defecto). */
  lookup?: boolean;
  identity?: AccountIdentity[];
  identityHint?: Localized;
}

export interface PlatformInfo {
  id: PlatformId;
  name: string;
  /** Identificador de icono (nombre en Simple Icons, o «git»). */
  icon: string;
  /** Plataformas que comparten cuentas y colector: «forgejo» y «codeberg» son «gitea». */
  family: string;
  /** `api`: se lee por la API web. `git`: se lee con git. */
  kind: 'api' | 'git';
  defaultHost?: string;
  hostRequired: boolean;
  /** Variable de entorno del token por defecto. */
  tokenEnv?: string;
  /** Variable de entorno del usuario, cuando la autenticación necesita usuario y contraseña. */
  userEnv?: string;
  /** Permisos mínimos del token, tal como los nombra la plataforma. */
  permissions: string[];
  /** Nota de credenciales. */
  help: Localized;
  capabilities: Capabilities;
  /** Con `null`, la plataforma no ofrece inicio de sesión web con la que construir un botón. */
  oauth: OAuthInfo | null;
  /** Con `null`, sus autores se identifican solo por el correo: se escriben como cuentas de `git`. */
  account: AccountFormat | null;
  fields: PlatformField[];
  /** Expresión que reconoce cuentas de automatización (el nombre ya está en minúsculas). */
  botPattern: string;
  /** Fragmento YAML de una fuente de ejemplo. */
  example: string;
}

/** «gitlab.example.com» o «localhost:3000». */
export const serverHost = z.string().regex(HOSTNAME, 'debe ser un nombre de servidor sin esquema ni ruta, por ejemplo gitlab.example.com');
export const accountName = z.string().max(200).regex(ACCOUNT_NAME, 'solo puede tener letras, cifras, punto, guion y guion bajo');
export const envName = z.string().regex(ENV_NAME, 'debe ser el nombre de una variable de entorno');
/** Proyecto de Bitbucket Server (`PRJ`, `~usuario`), de Azure DevOps (con espacios) o de SourceHut (`~usuario`). */
/** Organización o colección de Azure DevOps: admite una ruta (`tfs/DefaultCollection`) en Azure DevOps Server. */
const orgPath = z.string().min(1).max(200).regex(/^[A-Za-z0-9_][A-Za-z0-9_. -]*(\/[A-Za-z0-9_][A-Za-z0-9_. -]*)*$/, 'solo puede tener letras, cifras, espacios, punto, guion y guion bajo, con «/» entre partes');
const ownerName = z.string().min(1).max(200).regex(/^~?[A-Za-z0-9_][A-Za-z0-9_. -]*$/, 'solo puede tener letras, cifras, espacios, punto, guion y guion bajo (y «~» al inicio)');
const contextPath = z.string().max(100).regex(/^(\/[A-Za-z0-9._~-]+)*$/, 'debe ser una ruta como /bitbucket, sin barra final ni caracteres especiales');

export const repoFilter = z.object({
  include: z.array(z.string()).default(['*']),
  exclude: z.array(z.string()).default([]),
  archived: z.boolean().default(false),
  forks: z.boolean().default(false),
}).prefault({});
export type RepoFilter = z.infer<typeof repoFilter>;

/** Servidores de este equipo: el único caso en que se admite http (para pruebas y laboratorios locales). */
export const isLoopbackHost = (host: string): boolean => /^(localhost|127(\.\d{1,3}){3}|\[::1\])(:\d{1,5})?$/i.test(host);

/** `https` salvo con `insecure: true` en un servidor local: nunca se envía un token sin cifrar por la red. */
export function originOf(host: string, insecure = false): string {
  return `${insecure && isLoopbackHost(host) ? 'http' : 'https'}://${host}`;
}

const insecure = z.boolean().default(false);
const withInsecure = <T extends { host?: string; insecure?: boolean }>(v: T, ctx: z.RefinementCtx): void => {
  if (v.insecure && !(v.host && isLoopbackHost(v.host))) {
    ctx.addIssue({ code: 'custom', path: ['insecure'], message: 'http solo se admite con «localhost» o «127.0.0.1»; use https en cualquier otro servidor' });
  }
};

const L = (en: string, es: string): Localized => ({ en, es });
const GUID_PATTERN = '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
const account = (label: Localized, placeholder: string, hint: Localized, pattern: string, host: AccountFormat['host'], extra: Partial<AccountFormat> = {}): AccountFormat => ({ label, placeholder, hint, pattern, host, ...extra });
const NONE: Capabilities = { commits: true, lines: 'none', languages: 'none', pulls: false, reviews: false, issues: false, pipelines: false };

const filterField: PlatformField = { name: 'repos', label: L('Repositories', 'Repositorios'), required: false, kind: 'filter', help: L('Which repositories to read: include, exclude (patterns with *), archived and forks.', 'Qué repositorios se leen: include, exclude (patrones con *), archived y forks.') };
const tokenField = (def: string): PlatformField => ({ name: 'token_env', label: L('Token variable', 'Variable del token'), required: false, kind: 'env', default: def, help: L('Name of the environment variable that holds the read-only token.', 'Nombre de la variable de entorno que contiene el token de solo lectura.') });
const userField = (def: string): PlatformField => ({ name: 'user_env', label: L('User variable', 'Variable del usuario'), required: false, kind: 'env', default: def, help: L('Name of the environment variable that holds the user name, when the credential is a user and a password.', 'Nombre de la variable de entorno con el nombre de usuario, cuando la credencial es usuario y contraseña.') });
const hostField = (required: boolean, def?: string): PlatformField => ({ name: 'host', label: L('Server', 'Servidor'), required, kind: 'host', ...(def ? { default: def } : {}), help: L('Server name without scheme or path, for example git.example.com.', 'Nombre del servidor, sin esquema ni ruta, por ejemplo git.example.com.') });
const insecureField: PlatformField = { name: 'insecure', label: L('Allow http on this computer', 'Permitir http en este equipo'), required: false, kind: 'boolean', default: false, help: L('Allows http on a local server (localhost, 127.0.0.1) for tests. Never on a network.', 'Permite http en un servidor local (localhost, 127.0.0.1) para pruebas. Nunca en una red.') };
const ownersField = (name: string, label: Localized, help: Localized): PlatformField => ({ name, label, required: true, kind: 'list', help });
/** Un único propietario (organización o espacio de trabajo), no una lista. */
const ownerField = (name: string, label: Localized, help: Localized): PlatformField => ({ name, label, required: true, kind: 'text', help });

// ---------------------------------------------------------------- esquemas de las fuentes

const giteaLike = <T extends 'gitea' | 'forgejo' | 'codeberg'>(type: T, env: string) =>
  z.object({
    type: z.literal(type),
    host: serverHost.default(type === 'codeberg' ? 'codeberg.org' : '').refine((h) => h !== '', 'es obligatorio: nombre del servidor, por ejemplo git.example.com'),
    owners: z.array(accountName).min(1, 'indica al menos una organización o usuario'),
    token_env: envName.default(env),
    repos: repoFilter,
    insecure,
  }).superRefine(withInsecure);

export const SOURCE_SCHEMAS = {
  github: z.object({ type: z.literal('github'), org: accountName, host: serverHost.optional(), token_env: envName.default('GITHUB_TOKEN'), repos: repoFilter }),
  gitlab: z.object({ type: z.literal('gitlab'), host: serverHost.default('gitlab.com'), groups: z.array(accountName), token_env: envName.default('GITLAB_TOKEN'), repos: repoFilter }),
  bitbucket: z.object({
    type: z.literal('bitbucket'), workspace: accountName, token_env: envName.default('BITBUCKET_TOKEN'), user_env: envName.optional(), repos: repoFilter,
    line_stats: z.boolean().default(true),
  }),
  'bitbucket-server': z.object({
    type: z.literal('bitbucket-server'), host: serverHost, context_path: contextPath.optional(), projects: z.array(ownerName).min(1, 'indica al menos un proyecto'),
    token_env: envName.default('BITBUCKET_SERVER_TOKEN'), repos: repoFilter, insecure,
  }).superRefine(withInsecure),
  gitea: giteaLike('gitea', 'GITEA_TOKEN'),
  forgejo: giteaLike('forgejo', 'FORGEJO_TOKEN'),
  codeberg: giteaLike('codeberg', 'CODEBERG_TOKEN'),
  gogs: z.object({
    type: z.literal('gogs'), host: serverHost, owners: z.array(accountName).min(1, 'indica al menos una organización o usuario'),
    token_env: envName.default('GOGS_TOKEN'), repos: repoFilter, depth: z.number().int().min(1).max(1_000_000).optional(), insecure,
  }).superRefine(withInsecure),
  'azure-devops': z.object({
    type: z.literal('azure-devops'), host: serverHost.default('dev.azure.com'), organization: orgPath, projects: z.array(ownerName).default([]),
    token_env: envName.default('AZURE_DEVOPS_TOKEN'), repos: repoFilter, insecure,
  }).superRefine(withInsecure),
  sourcehut: z.object({
    type: z.literal('sourcehut'), host: serverHost.default('sr.ht'), users: z.array(ownerName).min(1, 'indica al menos un usuario, por ejemplo ~ana'),
    token_env: envName.default('SOURCEHUT_TOKEN'), repos: repoFilter,
  }),
  gerrit: z.object({
    type: z.literal('gerrit'), host: serverHost, context_path: contextPath.optional(), user_env: envName.default('GERRIT_USER'), token_env: envName.default('GERRIT_TOKEN'),
    repos: repoFilter, insecure,
  }).superRefine(withInsecure),
  git: z.object({ type: z.literal('git'), path: z.string(), name: z.string().optional() }),
  'git-remote': z.object({
    type: z.literal('git-remote'),
    url: z.string().min(1).max(2000).superRefine((u, ctx) => { const m = checkRemoteUrl(u); if (m) ctx.addIssue({ code: 'custom', message: m }); }),
    name: z.string().min(1).max(200).optional(),
    branch: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$/, 'no es un nombre de rama válido').optional(),
    depth: z.number().int().min(1).max(10_000_000).optional(),
    token_env: envName.optional(),
    token_user: z.string().regex(/^[A-Za-z0-9._-]{1,100}$/, 'solo letras, cifras, punto, guion y guion bajo').default('x-access-token'),
    ssh_key_env: envName.optional(),
    known_hosts_env: envName.optional(),
    insecure,
  }).superRefine((s, ctx) => {
    if (/^(http|git):/i.test(s.url) && !s.insecure) ctx.addIssue({ code: 'custom', path: ['insecure'], message: 'http y git solo se admiten con insecure: true en localhost; use https' });
    if (s.ssh_key_env && !s.known_hosts_env) ctx.addIssue({ code: 'custom', path: ['known_hosts_env'], message: 'es obligatorio con ssh_key_env: la línea known_hosts del servidor' });
    if (s.insecure && !/^(http|git):\/\/(localhost|127(\.\d{1,3}){3})(:\d{1,5})?(\/|$)/i.test(s.url)) ctx.addIssue({ code: 'custom', path: ['insecure'], message: 'insecure solo vale con una dirección http o git en localhost' });
  }),
} as const;

/** Comprueba la URL de un repositorio remoto. Devuelve un mensaje de error o `null`. */
export function checkRemoteUrl(u: string): string | null {
  if (/[\s\0]/.test(u)) return 'no puede contener espacios ni caracteres de control';
  if (u.startsWith('-')) return 'no puede empezar por «-»';
  const scp = /^[A-Za-z0-9_][A-Za-z0-9._-]*@[A-Za-z0-9][A-Za-z0-9.-]*:.+$/.exec(u);
  if (scp) return null; // git@host:grupo/repo.git
  let parsed: URL;
  try { parsed = new URL(u); } catch { return 'debe ser una URL (https://…, ssh://…) o una dirección SSH como git@host:grupo/repo.git'; }
  if (parsed.password || (parsed.username && parsed.protocol !== 'ssh:')) return 'no debe llevar usuario ni contraseña; use token_env';
  if (parsed.hostname.startsWith('-') || parsed.username.startsWith('-')) return 'el servidor no puede empezar por «-»';
  if (!['https:', 'ssh:', 'http:', 'git:'].includes(parsed.protocol)) return 'solo se admiten los protocolos https y ssh (http y git, únicamente en localhost con insecure: true)';
  if (parsed.protocol === 'http:' || parsed.protocol === 'git:') {
    if (!isLoopbackHost(parsed.host)) return 'http y git solo se admiten en localhost o 127.0.0.1; use https';
  }
  return null;
}

export type SourceType = keyof typeof SOURCE_SCHEMAS;
export const SOURCE_TYPES = Object.keys(SOURCE_SCHEMAS) as SourceType[];

// ---------------------------------------------------------------- el catálogo

export const PLATFORMS: Record<PlatformId, PlatformInfo> = {
  github: {
    id: 'github', name: 'GitHub', icon: 'github', family: 'github', kind: 'api', defaultHost: 'github.com', hostRequired: false, tokenEnv: 'GITHUB_TOKEN',
    permissions: ['Contents: Read', 'Pull requests: Read', 'Issues: Read', 'Metadata: Read'],
    help: L('A fine-grained token or a GitHub App installation. GitHub Enterprise Server is read with the host field.', 'Un token de grano fino o una instalación de GitHub App. GitHub Enterprise Server se lee con el campo host.'),
    capabilities: { commits: true, lines: 'exact', languages: 'estimated', pulls: true, reviews: true, issues: true, pipelines: false },
    oauth: { flow: 'proxy', scope: 'read:user', hostRequired: false, proxy: 'required', host: false, app: { create: L('Create a GitHub App', 'Crea una GitHub App'), where: L('In GitHub: Settings, Developer settings, GitHub Apps, New GitHub App.', 'En GitHub: Settings, Developer settings, GitHub Apps, New GitHub App.'), settings: L('Read-only permissions. Generate a client secret and keep it in the sign-in service, never in the browser.', 'Permisos de solo lectura. Genera un client secret y guárdalo en el servicio de acceso, nunca en el navegador.') } },
    account: account(L('User name', 'Usuario'), 'octocat', L('For example octocat, @octocat or https://github.com/octocat', 'Por ejemplo octocat, @octocat o https://github.com/octocat'), '^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$', 'optional', { lookup: true }),
    fields: [ownerField('org', L('Organization', 'Organización'), L('Organization (or user).', 'Organización (o usuario).')), hostField(false), tokenField('GITHUB_TOKEN'), filterField],
    botPattern: '^(copilot|copilot-swe-agent|copilot-pull-request-reviewer|github-advanced-security|advanced-security|google-labs-jules)$',
    example: 'type: github\norg: my-organization\ntoken_env: GITHUB_TOKEN',
  },
  gitlab: {
    id: 'gitlab', name: 'GitLab', icon: 'gitlab', family: 'gitlab', kind: 'api', defaultHost: 'gitlab.com', hostRequired: false, tokenEnv: 'GITLAB_TOKEN',
    permissions: ['read_api', 'read_repository'],
    help: L('A personal, group or project access token with the Reporter role or higher. It works with gitlab.com and with self-managed servers.', 'Un token personal, de grupo o de proyecto con rol Reporter o superior. Sirve para gitlab.com y para servidores propios.'),
    capabilities: { commits: true, lines: 'exact', languages: 'none', pulls: true, reviews: true, issues: true, pipelines: true },
    oauth: { flow: 'pkce', scope: 'read_user', hostRequired: false, proxy: 'none', host: true, app: { create: L('Create an application in GitLab', 'Crea una aplicación en GitLab'), where: L('In GitLab: Preferences, Applications, Add new application.', 'En GitLab: Preferences, Applications, Add new application.'), settings: L('Ask for the read_user scope only and leave “Confidential” off: the sign-in uses PKCE and no secret.', 'Pide solo el alcance read_user y deja sin marcar «Confidential»: el acceso usa PKCE, sin secreto.') } },
    account: account(L('User name', 'Usuario'), 'ana', L('The user name, without @, or the profile address.', 'El nombre de usuario, sin @, o la dirección del perfil.'), '^[A-Za-z0-9_][A-Za-z0-9_.-]{0,254}$', 'optional'),
    fields: [ownersField('groups', L('Groups', 'Grupos'), L('Groups, with subgroups included.', 'Grupos, con sus subgrupos.')), hostField(false, 'gitlab.com'), tokenField('GITLAB_TOKEN'), filterField],
    botPattern: '^(project|group)_\\d+_bot|^ghost$',
    example: 'type: gitlab\nhost: gitlab.example.com\ngroups: [my-group]\ntoken_env: GITLAB_TOKEN',
  },
  bitbucket: {
    id: 'bitbucket', name: 'Bitbucket Cloud', icon: 'bitbucket', family: 'bitbucket', kind: 'api', defaultHost: 'bitbucket.org', hostRequired: false, tokenEnv: 'BITBUCKET_TOKEN', userEnv: 'BITBUCKET_USER',
    permissions: ['Repositories: Read', 'Pull requests: Read', 'Issues: Read', 'Pipelines: Read (optional)'],
    help: L('A repository or workspace access token (BITBUCKET_TOKEN), or an Atlassian API token with the account email (BITBUCKET_USER and BITBUCKET_TOKEN).', 'Un token de acceso de repositorio o de espacio de trabajo (BITBUCKET_TOKEN), o un token de API de Atlassian con el correo de la cuenta (BITBUCKET_USER y BITBUCKET_TOKEN).'),
    capabilities: { commits: true, lines: 'exact', languages: 'exact', pulls: true, reviews: true, issues: true, pipelines: true },
    oauth: { flow: 'proxy', scope: 'account', hostRequired: false, proxy: 'required', host: false, app: { create: L('Add an OAuth consumer', 'Añade un consumidor OAuth'), where: L('In Bitbucket: the workspace settings, OAuth consumers, Add consumer.', 'En Bitbucket: los ajustes del espacio de trabajo, OAuth consumers, Add consumer.'), settings: L('Ask for the Account: Read permission only. The secret is kept in the sign-in service, never in the browser.', 'Pide solo el permiso Account: Read. El secreto se guarda en el servicio de acceso, nunca en el navegador.') } },
    account: account(L('account_id', 'account_id'), '557058:c0b72ad0-1cb5-4018-9cdc-0cde8492c443', L('The account_id of the Atlassian account, not the nickname. The build log lists it for people without a configured account.', 'El account_id de la cuenta de Atlassian, no el apodo. El registro de la compilación lo muestra para quienes no tienen cuenta configurada.'), '^(?=.*[0-9])[A-Za-z0-9:-]{20,128}$', 'none'),
    fields: [ownerField('workspace', L('Workspace', 'Espacio de trabajo'), L('Workspace identifier.', 'Identificador del espacio de trabajo.')), tokenField('BITBUCKET_TOKEN'), userField('BITBUCKET_USER'), { name: 'line_stats', label: L('Read the lines of every commit', 'Leer las líneas de cada commit'), required: false, kind: 'boolean', default: true, help: L('Reads the lines of every commit (one extra request per commit). Without it, lines stay at zero.', 'Lee las líneas de cada commit (una petición más por commit). Sin ello, las líneas quedan en cero.') }, filterField],
    botPattern: '^(bitbucket[- ])?pipelines$|^bitbucket-(pipelines|bot)$',
    example: 'type: bitbucket\nworkspace: my-workspace\ntoken_env: BITBUCKET_TOKEN',
  },
  'bitbucket-server': {
    id: 'bitbucket-server', name: 'Bitbucket Server / Data Center', icon: 'bitbucket', family: 'bitbucket-server', kind: 'api', hostRequired: true, tokenEnv: 'BITBUCKET_SERVER_TOKEN',
    permissions: ['Project: Read', 'Repository: Read'],
    help: L('An HTTP access token (personal, project or repository) with read permission.', 'Un token de acceso HTTP (personal, de proyecto o de repositorio) con permiso de lectura.'),
    capabilities: { ...NONE, lines: 'none', pulls: true, reviews: true },
    oauth: null,
    account: account(L('User slug', 'Identificador de usuario (slug)'), 'ana', L('The user slug, as it appears in the profile address.', 'El slug de usuario, como aparece en la dirección del perfil.'), '^[A-Za-z0-9_][A-Za-z0-9_.@+-]{0,126}$', 'required'),
    fields: [hostField(true), { name: 'context_path', label: L('Application path', 'Ruta de la aplicación'), required: false, kind: 'text', help: L('Path of the application when it is not at the root, for example /bitbucket.', 'Ruta de la aplicación cuando no está en la raíz, por ejemplo /bitbucket.') }, ownersField('projects', L('Projects', 'Proyectos'), L('Project keys (PRJ) or personal projects (~user).', 'Claves de proyecto (PRJ) o proyectos personales (~usuario).')), tokenField('BITBUCKET_SERVER_TOKEN'), filterField],
    botPattern: '^jenkins$',
    example: 'type: bitbucket-server\nhost: bitbucket.example.com\nprojects: [PRJ]\ntoken_env: BITBUCKET_SERVER_TOKEN',
  },
  gitea: giteaInfo('gitea', 'Gitea', 'GITEA_TOKEN', undefined),
  forgejo: giteaInfo('forgejo', 'Forgejo', 'FORGEJO_TOKEN', undefined),
  codeberg: giteaInfo('codeberg', 'Codeberg', 'CODEBERG_TOKEN', 'codeberg.org'),
  gogs: {
    id: 'gogs', name: 'Gogs', icon: 'gogs', family: 'gogs', kind: 'api', hostRequired: true, tokenEnv: 'GOGS_TOKEN',
    permissions: ['Access token of a user who can read the repositories'],
    help: L('Gogs does not publish its commits through the API, so the repositories are listed with the API and read by cloning them (as git-remote does). It offers no pull requests or reviews through its API.', 'Gogs no publica sus commits por la API, así que los repositorios se listan con la API y se leen clonándolos (como hace git-remote). Su API no ofrece pull requests ni revisiones.'),
    capabilities: { commits: true, lines: 'exact', languages: 'exact', pulls: false, reviews: false, issues: false, pipelines: false },
    oauth: null,
    account: null,
    fields: [hostField(true), ownersField('owners', L('Organizations or users', 'Organizaciones o usuarios'), L('Organizations or users.', 'Organizaciones o usuarios.')), tokenField('GOGS_TOKEN'), { name: 'depth', label: L('Commits per clone', 'Commits por clonado'), required: false, kind: 'number', help: L('Limits each clone to the last N commits.', 'Limita cada clonado a los últimos N commits.') }, filterField],
    botPattern: '',
    example: 'type: gogs\nhost: gogs.example.com\nowners: [my-team]\ntoken_env: GOGS_TOKEN',
  },
  'azure-devops': {
    id: 'azure-devops', name: 'Azure DevOps', icon: 'azuredevops', family: 'azure-devops', kind: 'api', defaultHost: 'dev.azure.com', hostRequired: false, tokenEnv: 'AZURE_DEVOPS_TOKEN',
    permissions: ['Code: Read', 'Project and Team: Read', 'Build: Read (optional)'],
    help: L('A personal access token (PAT) with read scopes. Activity is assigned by the sign-in name; signing in to an encrypted instance also needs «tenant» and «subject» in the account.', 'Un token de acceso personal (PAT) con alcances de lectura. La actividad se asigna por el nombre de inicio de sesión; iniciar sesión en una instancia cifrada necesita además «tenant» y «subject» en la cuenta.'),
    capabilities: { commits: true, lines: 'files', languages: 'none', pulls: true, reviews: true, issues: false, pipelines: true },
    oauth: { flow: 'pkce', scope: '499b84ac-1321-427f-aa17-267ca6975798/user_impersonation openid profile email', hostRequired: false, proxy: 'none', tenant: true, host: false, app: { create: L('Register an application in Microsoft Entra ID', 'Registra una aplicación en Microsoft Entra ID'), where: L('In the Microsoft Entra admin centre: App registrations, New registration, as a single-page application.', 'En el centro de administración de Microsoft Entra: App registrations, New registration, como aplicación de una sola página.'), settings: L('Add the delegated permission user_impersonation of Azure DevOps. The sign-in uses PKCE and no secret.', 'Añade el permiso delegado user_impersonation de Azure DevOps. El acceso usa PKCE, sin secreto.') } },
    account: account(L('Sign-in name', 'Nombre de inicio de sesión'), 'ana@example.com', L('The sign-in name, usually an e-mail address. Only the part before @ is published.', 'El nombre de inicio de sesión, normalmente un correo. Solo se publica la parte anterior a @.'), '^[^\\s<>/]{1,200}[@\\\\][^\\s<>/]{1,200}$', 'optional', { email: true, identity: [{ name: 'tenant', label: L('Directory (tenant) ID', 'Identificador del directorio (tenant)'), pattern: GUID_PATTERN }, { name: 'subject', label: L('Object ID of the person', 'Identificador de objeto de la persona'), pattern: GUID_PATTERN }], identityHint: L('Only needed to sign in to an encrypted site. Fill both or leave both empty. Neither is published.', 'Solo hacen falta para iniciar sesión en un sitio cifrado. Rellena los dos o ninguno. Ninguno se publica.') }),
    fields: [hostField(false, 'dev.azure.com'), ownerField('organization', L('Organization', 'Organización'), L('Organization (or collection in Azure DevOps Server).', 'Organización (o colección en Azure DevOps Server).')), { name: 'projects', label: L('Projects', 'Proyectos'), required: false, kind: 'list', help: L('Projects to read. With none, every project of the organization.', 'Proyectos que se leen. Sin ninguno, todos los de la organización.') }, tokenField('AZURE_DEVOPS_TOKEN'), filterField],
    botPattern: 'build service|project collection|^svc[-_.]|^azure[- ]?(devops|pipelines|boards|repos)$',
    example: 'type: azure-devops\norganization: my-organization\nprojects: [my-project]\ntoken_env: AZURE_DEVOPS_TOKEN',
  },
  sourcehut: {
    id: 'sourcehut', name: 'SourceHut', icon: 'sourcehut', family: 'sourcehut', kind: 'api', defaultHost: 'sr.ht', hostRequired: false, tokenEnv: 'SOURCEHUT_TOKEN',
    permissions: ['git.sr.ht: PROFILE (read)', 'git.sr.ht: REPOSITORIES (read)', 'git.sr.ht: OBJECTS (read)'],
    help: L('A personal access token for git.sr.ht (OAuth 2.0 token) with read access. SourceHut has no pull requests: patches travel by mailing list and are not read.', 'Un token de acceso personal de git.sr.ht (token OAuth 2.0) con acceso de lectura. SourceHut no tiene pull requests: los parches viajan por lista de correo y no se leen.'),
    capabilities: { commits: true, lines: 'exact', languages: 'exact', pulls: false, reviews: false, issues: false, pipelines: false },
    oauth: null,
    account: account(L('User', 'Usuario'), '~ana', L('The user of SourceHut, with the ~ prefix.', 'El usuario de SourceHut, con el prefijo ~.'), '^~[A-Za-z0-9_][A-Za-z0-9_.-]{0,100}$', 'optional', { prefix: '~' }),
    fields: [ownersField('users', L('Users', 'Usuarios'), L('Users, with the ~ prefix.', 'Usuarios, con el prefijo ~.')), hostField(false, 'sr.ht'), tokenField('SOURCEHUT_TOKEN'), filterField],
    botPattern: '^builds\\.sr\\.ht$',
    example: 'type: sourcehut\nusers: ["~my-user"]\ntoken_env: SOURCEHUT_TOKEN',
  },
  gerrit: {
    id: 'gerrit', name: 'Gerrit', icon: 'gerrit', family: 'gerrit', kind: 'api', hostRequired: true, tokenEnv: 'GERRIT_TOKEN', userEnv: 'GERRIT_USER',
    permissions: ['Read on refs/* of the projects', 'HTTP password of a user who can see the changes'],
    help: L('The user name and the HTTP password of the account (Settings, HTTP Credentials). Commits come from merged changes; reviews are Code-Review votes.', 'El nombre de usuario y la contraseña HTTP de la cuenta (Settings, HTTP Credentials). Los commits salen de los cambios integrados; las revisiones son los votos de Code-Review.'),
    capabilities: { commits: true, lines: 'exact', languages: 'exact', pulls: true, reviews: true, issues: false, pipelines: false },
    oauth: null,
    account: account(L('User name', 'Usuario'), 'ana', L('The user name of the account; without one, its account number.', 'El nombre de usuario de la cuenta; si no tiene, su número de cuenta.'), '^[A-Za-z0-9_][A-Za-z0-9_.@-]{0,126}$', 'required'),
    fields: [hostField(true), { name: 'context_path', label: L('Application path', 'Ruta de la aplicación'), required: false, kind: 'text', help: L('Path of Gerrit when it is not at the root, for example /r.', 'Ruta de Gerrit cuando no está en la raíz, por ejemplo /r.') }, userField('GERRIT_USER'), tokenField('GERRIT_TOKEN'), filterField],
    botPattern: '^(jenkins|zuul|ci)$|^gerrit code review$',
    example: 'type: gerrit\nhost: gerrit.example.com\nuser_env: GERRIT_USER\ntoken_env: GERRIT_TOKEN',
  },
  git: {
    id: 'git', name: 'Git (local)', icon: 'git', family: 'git', kind: 'git', hostRequired: false,
    permissions: ['Read access to the folder'],
    help: L('A repository already on the disk of the machine that builds the site. The authors are identified by the local part of their email, which is not published.', 'Un repositorio que ya está en el disco de la máquina que construye el sitio. Los autores se identifican por la parte local de su correo, que no se publica.'),
    capabilities: { commits: true, lines: 'exact', languages: 'exact', pulls: false, reviews: false, issues: false, pipelines: false },
    oauth: null,
    account: account(L('E-mail address', 'Correo electrónico'), 'ana@example.com', L('The address of the commits, also for Gogs and remote repositories. Only the part before @ is published.', 'El correo de los commits, también para Gogs y los repositorios remotos. Solo se publica la parte anterior a @.'), '^[^\\s<>@]+@[^\\s<>@]+$', 'none', { email: true, name: L('Git (e-mail address)', 'Git (correo)') }),
    fields: [{ name: 'path', label: L('Folder', 'Carpeta'), required: true, kind: 'text', help: L('Folder of the repository.', 'Carpeta del repositorio.') }, { name: 'name', label: L('Name shown', 'Nombre que se muestra'), required: false, kind: 'text', help: L('Name shown for the repository.', 'Nombre con el que se muestra el repositorio.') }],
    botPattern: '',
    example: 'type: git\npath: ./my-repository',
  },
  'git-remote': {
    id: 'git-remote', name: 'Git (remote URL)', icon: 'git', family: 'git', kind: 'git', hostRequired: false,
    permissions: ['Read access to the repository (token, or deploy key with read access)'],
    help: L('Any server that speaks git over https or ssh. The repository is cloned without hooks into a temporary folder, read and deleted. Authors are identified by the local part of their email.', 'Cualquier servidor que hable git por https o ssh. El repositorio se clona sin hooks en una carpeta temporal, se lee y se borra. Los autores se identifican por la parte local de su correo.'),
    capabilities: { commits: true, lines: 'exact', languages: 'exact', pulls: false, reviews: false, issues: false, pipelines: false },
    oauth: null,
    account: null,
    fields: [{ name: 'url', label: L('Repository address', 'Dirección del repositorio'), required: true, kind: 'text', help: L('https://, ssh:// or git@host:path address of the repository, without credentials.', 'Dirección https://, ssh:// o git@host:ruta del repositorio, sin credenciales.') }, { name: 'name', label: L('Name shown', 'Nombre que se muestra'), required: false, kind: 'text', help: L('Name shown for the repository.', 'Nombre con el que se muestra el repositorio.') }, { name: 'branch', label: L('Branch', 'Rama'), required: false, kind: 'text', help: L('Branch to read. By default, the one the server marks as default.', 'Rama que se lee. Por defecto, la que marca el servidor.') }, { name: 'depth', label: L('Commits to read', 'Commits que se leen'), required: false, kind: 'number', help: L('Reads only the last N commits.', 'Lee solo los últimos N commits.') }, { name: 'token_env', label: L('Token variable', 'Variable del token'), required: false, kind: 'env', help: L('Name of the environment variable that holds the token (https). Without it the repository is read anonymously.', 'Nombre de la variable de entorno que contiene el token (https). Sin ella, el repositorio se lee sin credenciales.') }, { name: 'token_user', label: L('User sent with the token', 'Usuario que acompaña al token'), required: false, kind: 'text', default: 'x-access-token', help: L('User name sent with the token, for servers that ask for a specific one (for example oauth2).', 'Nombre de usuario que acompaña al token, para los servidores que piden uno concreto (por ejemplo oauth2).') }, { name: 'ssh_key_env', label: L('Deploy key variable', 'Variable de la clave de despliegue'), required: false, kind: 'env', help: L('Environment variable with the private deploy key (ssh).', 'Variable de entorno con la clave de despliegue privada (ssh).') }, { name: 'known_hosts_env', label: L('known_hosts variable', 'Variable de known_hosts'), required: false, kind: 'env', help: L('Environment variable with the known_hosts line of the server (required with ssh).', 'Variable de entorno con la línea known_hosts del servidor (obligatoria con ssh).') }],
    botPattern: '',
    example: 'type: git-remote\nurl: https://git.example.com/team/app.git\ntoken_env: REPO_TOKEN',
  },
};

function giteaInfo(id: 'gitea' | 'forgejo' | 'codeberg', name: string, env: string, host: string | undefined): PlatformInfo {
  return {
    id, name, icon: id, family: 'gitea', kind: 'api', ...(host ? { defaultHost: host } : {}), hostRequired: !host, tokenEnv: env,
    permissions: ['read:repository', 'read:organization', 'read:user', 'read:issue'],
    help: L('An access token (Settings, Applications) with read scopes. The same collector reads Gitea, Forgejo and Codeberg.', 'Un token de acceso (Ajustes, Aplicaciones) con alcances de lectura. El mismo colector lee Gitea, Forgejo y Codeberg.'),
    capabilities: { commits: true, lines: 'exact', languages: 'estimated', pulls: true, reviews: true, issues: true, pipelines: false },
    oauth: { flow: 'pkce', scope: 'read:user', hostRequired: !host, proxy: 'optional', host: true, app: { create: L('Create an OAuth2 application', 'Crea una aplicación OAuth2'), where: L(`In ${name}: Settings, Applications, Create a new OAuth2 application.`, `En ${name}: Settings, Applications, Create a new OAuth2 application.`), settings: L('Leave “Confidential client” off: the sign-in uses PKCE and no secret.', 'Deja sin marcar «Confidential client»: el acceso usa PKCE, sin secreto.') } },
    account: account(L('User name', 'Usuario'), 'ana', L('The user name, without @, or the profile address.', 'El nombre de usuario, sin @, o la dirección del perfil.'), '^[A-Za-z0-9_][A-Za-z0-9_.-]{0,254}$', host ? 'none' : 'required'),
    fields: [...(host ? [hostField(false, host)] : [hostField(true)]), ownersField('owners', L('Organizations or users', 'Organizaciones o usuarios'), L('Organizations or users.', 'Organizaciones o usuarios.')), tokenField(env), insecureField, filterField],
    botPattern: '^(gitea|forgejo)-actions$',
    example: `type: ${id}\n${host ? '' : 'host: git.example.com\n'}owners: [my-organization]\ntoken_env: ${env}`,
  };
}

export const isPlatformId = (s: string): s is PlatformId => Object.hasOwn(PLATFORMS, s);

/** Plataformas ordenadas como se ofrecen: las de API, luego las de git. */
export const PLATFORM_LIST: PlatformInfo[] = Object.values(PLATFORMS);

/** Catálogo que lee la interfaz (se puede serializar a JSON). */
export function platformCatalog(): PlatformInfo[] { return PLATFORM_LIST; }

/** Servidor de una cuenta o fuente, en minúsculas y sin esquema. */
export const normalizeHost = (h: string): string => trimSlashes(h.trim().toLowerCase().replace(/^https?:\/\//, ''));

/** Servidor por defecto de una plataforma (vacío si no tiene). */
export const defaultHostOf = (platform: string): string => (isPlatformId(platform) ? PLATFORMS[platform].defaultHost ?? '' : '');

/** Cuentas de este tipo exigen `host` (no tienen servidor propio por defecto). */
export const platformNeedsHost = (platform: string): boolean => isPlatformId(platform) && PLATFORMS[platform].hostRequired;

/** Cuenta una plataforma que se identifica solo por el correo (git local o remoto). */
const isEmailPlatform = (platform: string): boolean => platform === 'git' || platform === 'git-remote';

/**
 * Clave de cuenta, siempre en minúsculas: `github:login`, `gitlab:host:login`, `gitea:host:login`, `email:correo`.
 * GitHub solo lleva servidor si no es github.com. Las plataformas de la misma familia comparten clave
 * (`forgejo` y `codeberg` son `gitea`), de modo que una cuenta se reconoce con cualquiera de sus nombres.
 */
export function accountKey(platform: string, login: string, host?: string): string {
  if (isEmailPlatform(platform)) return `email:${login}`.toLowerCase();
  const info = isPlatformId(platform) ? PLATFORMS[platform] : undefined;
  const family = info?.family ?? platform;
  const h = normalizeHost(host ?? '') || (info?.defaultHost ?? '');
  if (family === 'github') return (h && h !== 'github.com' ? `github:${h}:${login}` : `github:${login}`).toLowerCase();
  return (h ? `${family}:${h}:${login}` : `${family}:${login}`).toLowerCase();
}

/** Parte una clave de cuenta en sus componentes. El login es lo que sigue al último «:» de la parte del servidor. */
export function parseAccountKey(key: string): { platform: string; host?: string; login: string } {
  const first = key.indexOf(':');
  const platform = first < 0 ? key : key.slice(0, first);
  const rest = first < 0 ? '' : key.slice(first + 1);
  if (platform === 'email' || platform === 'github') {
    // github:login o github:host:login; el login nunca lleva «:» ni «/» y el host puede llevar puerto.
    if (platform === 'github') {
      const m = /^(?:([^/]+?):)?([^:]+)$/.exec(rest);
      if (m && m[1] && /\.|localhost/.test(m[1])) return { platform, host: m[1], login: m[2] as string };
    }
    return { platform, login: rest };
  }
  // Un account_id de Bitbucket Cloud puede llevar «:»; su servidor (bitbucket.org) no, así que se parte por el primero.
  const idx = platform === 'bitbucket' ? rest.indexOf(':') : rest.lastIndexOf(':');
  if (idx < 0) return { platform, login: rest };
  return { platform, host: rest.slice(0, idx), login: rest.slice(idx + 1) };
}

/**
 * Automatizaciones comunes a todas las plataformas. Todo va anclado al nombre entero, a «[bot]» o a un prefijo o sufijo «bot»
 * separado: un nombre de persona que contenga esas letras («julesperez», «talbot») no es un bot.
 */
const COMMON_BOTS = /\[bot\]$|^bot[-_]|[-_]bot$|^(dependabot|renovate)([-_].*)?$|^github-actions$|^\d+\+copilot$/;

/** Si una cuenta es de automatización y no de una persona (en minúsculas). */
export function isBotAccount(platform: string, login: string): boolean {
  const l = login.toLowerCase();
  if (COMMON_BOTS.test(l)) return true;
  const info = isPlatformId(platform) ? PLATFORMS[platform] : undefined;
  if (!info?.botPattern) return false;
  try { return new RegExp(info.botPattern, 'i').test(l); } catch { return false; }
}

/** Texto de validación de una cuenta: las plataformas con servidor propio obligatorio exigen `host`. */
export function accountHostIssue(platform: string, host: string | undefined): string | null {
  if (platformNeedsHost(platform) && !host) return `la plataforma «${platform}» necesita «host» (el servidor de la cuenta)`;
  return null;
}

/** Tipos de plataforma que admiten cuentas en `people[].accounts`. */
export const ACCOUNT_PLATFORMS: string[] = [...Object.keys(PLATFORMS)];
export const ACCOUNT_PLATFORM_MESSAGE = `debe ser una de: ${ACCOUNT_PLATFORMS.join(', ')}`;
