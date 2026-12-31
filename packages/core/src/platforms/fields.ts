import type { Localized, AccountFormat, Capabilities, PlatformField } from './platforms.types';

export const L = (en: string, es: string): Localized => ({ en, es });
export const GUID_PATTERN = '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
export const account = (
  label: Localized,
  placeholder: string,
  hint: Localized,
  pattern: string,
  host: AccountFormat['host'],
  extra: Partial<AccountFormat> = {},
): AccountFormat => ({ label, placeholder, hint, pattern, host, ...extra });
export const NONE: Capabilities = {
  commits: true,
  lines: 'none',
  languages: 'none',
  pulls: false,
  reviews: false,
  issues: false,
  pipelines: false,
};

export const filterField: PlatformField = {
  name: 'repos',
  label: L('Repositories', 'Repositorios'),
  required: false,
  kind: 'filter',
  help: L(
    'Which repositories to read: include, exclude (patterns with *), archived and forks. In GitHub and GitLab, also branches: all of them or the default one.',
    'Qué repositorios se leen: include, exclude (patrones con *), archived y forks. En GitHub y GitLab, también branches: todas las ramas o la principal.',
  ),
};
export const tokenField = (def: string): PlatformField => ({
  name: 'token_env',
  label: L('Credential', 'Credencial'),
  required: false,
  kind: 'env',
  default: def,
  help: L(
    'Name of the environment variable that holds the read-only token.',
    'Nombre de la variable de entorno que contiene el token de solo lectura.',
  ),
});
export const userField = (def: string): PlatformField => ({
  name: 'user_env',
  label: L('User of the credential', 'Usuario de la credencial'),
  required: false,
  kind: 'env',
  default: def,
  help: L(
    'Name of the environment variable that holds the user name, when the credential is a user and a password.',
    'Nombre de la variable de entorno con el nombre de usuario, cuando la credencial es usuario y contraseña.',
  ),
});
export const hostField = (required: boolean, def?: string): PlatformField => ({
  name: 'host',
  label: L('Server', 'Servidor'),
  required,
  kind: 'host',
  ...(def ? { default: def } : {}),
  help: L(
    'Server name without scheme or path, for example git.example.com.',
    'Nombre del servidor, sin esquema ni ruta, por ejemplo git.example.com.',
  ),
});
export const insecureField: PlatformField = {
  name: 'insecure',
  label: L('Allow http on this computer', 'Permitir http en este equipo'),
  required: false,
  kind: 'boolean',
  default: false,
  help: L(
    'Allows http on a local server (localhost, 127.0.0.1) for tests. Never on a network.',
    'Permite http en un servidor local (localhost, 127.0.0.1) para pruebas. Nunca en una red.',
  ),
};
export const ownersField = (name: string, label: Localized, help: Localized): PlatformField => ({
  name,
  label,
  required: true,
  kind: 'list',
  help,
});
/** A single owner (organisation or workspace), not a list. */
export const ownerField = (name: string, label: Localized, help: Localized): PlatformField => ({
  name,
  label,
  required: true,
  kind: 'text',
  help,
});
