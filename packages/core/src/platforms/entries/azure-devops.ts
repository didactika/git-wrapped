import { L, GUID_PATTERN, account, filterField, tokenField, hostField, ownerField } from '../fields';
import type { PlatformInfo } from '../platforms.types';

export const azureDevops: PlatformInfo = {
  id: 'azure-devops',
  name: 'Azure DevOps',
  icon: 'azuredevops',
  family: 'azure-devops',
  kind: 'api',
  defaultHost: 'dev.azure.com',
  hostRequired: false,
  tokenEnv: 'AZURE_DEVOPS_TOKEN',
  permissions: ['Code: Read', 'Project and Team: Read', 'Build: Read (optional)'],
  help: L(
    'A personal access token (PAT) with read scopes. Activity is assigned by the sign-in name; signing in to an encrypted instance also needs «tenant» and «subject» in the account.',
    'Un token de acceso personal (PAT) con alcances de lectura. La actividad se asigna por el nombre de inicio de sesión; iniciar sesión en una instancia cifrada necesita además «tenant» y «subject» en la cuenta.',
  ),
  capabilities: {
    commits: true,
    lines: 'files',
    languages: 'none',
    pulls: true,
    reviews: true,
    issues: false,
    pipelines: true,
  },
  oauth: {
    flow: 'pkce',
    scope: '499b84ac-1321-427f-aa17-267ca6975798/user_impersonation openid profile email',
    hostRequired: false,
    proxy: 'none',
    tenant: true,
    host: false,
    app: {
      create: L('Register an application in Microsoft Entra ID', 'Registra una aplicación en Microsoft Entra ID'),
      where: L(
        'In the Microsoft Entra admin centre: App registrations, New registration, as a single-page application.',
        'En el centro de administración de Microsoft Entra: App registrations, New registration, como aplicación de una sola página.',
      ),
      settings: L(
        'Add the delegated permission user_impersonation of Azure DevOps. The sign-in uses PKCE and no secret.',
        'Añade el permiso delegado user_impersonation de Azure DevOps. El acceso usa PKCE, sin secreto.',
      ),
    },
  },
  account: account(
    L('Sign-in name', 'Nombre de inicio de sesión'),
    'ana@example.com',
    L(
      'The sign-in name, usually an e-mail address. Only the part before @ is published.',
      'El nombre de inicio de sesión, normalmente un correo. Solo se publica la parte anterior a @.',
    ),
    '^[^\\s<>/]{1,200}[@\\\\][^\\s<>/]{1,200}$',
    'optional',
    {
      email: true,
      identity: [
        {
          name: 'tenant',
          label: L('Directory (tenant) ID', 'Identificador del directorio (tenant)'),
          pattern: GUID_PATTERN,
        },
        {
          name: 'subject',
          label: L('Object ID of the person', 'Identificador de objeto de la persona'),
          pattern: GUID_PATTERN,
        },
      ],
      identityHint: L(
        'Only needed to sign in to an encrypted site. Fill both or leave both empty. Neither is published.',
        'Solo hacen falta para iniciar sesión en un sitio cifrado. Rellena los dos o ninguno. Ninguno se publica.',
      ),
    },
  ),
  fields: [
    hostField(false, 'dev.azure.com'),
    ownerField(
      'organization',
      L('Organization', 'Organización'),
      L('Organization (or collection in Azure DevOps Server).', 'Organización (o colección en Azure DevOps Server).'),
    ),
    {
      name: 'projects',
      label: L('Projects', 'Proyectos'),
      required: false,
      kind: 'list',
      help: L(
        'Projects to read. With none, every project of the organization.',
        'Proyectos que se leen. Sin ninguno, todos los de la organización.',
      ),
    },
    tokenField('AZURE_DEVOPS_TOKEN'),
    filterField,
  ],
  botPattern: 'build service|project collection|^svc[-_.]|^azure[- ]?(devops|pipelines|boards|repos)$',
  example: 'type: azure-devops\norganization: my-organization\nprojects: [my-project]\ntoken_env: AZURE_DEVOPS_TOKEN',
};
