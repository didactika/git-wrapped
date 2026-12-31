import { msg } from '../shared/messages';
import type { MessageCode } from '../shared/dictionary';
import '../shared/zodcfg';
import { z } from 'zod';
import { ACCOUNT_NAME, ENV_NAME, HOSTNAME } from '../shared/security';

/** “gitlab.example.com” or “localhost:3000”. */
export const serverHost = z.string().regex(HOSTNAME, msg('server.name'));
export const accountName = z.string().max(200).regex(ACCOUNT_NAME, msg('name.account'));
export const envName = z.string().regex(ENV_NAME, msg('name.env'));
/** Project of Bitbucket Server (`PRJ`, `~user`), of Azure DevOps (with spaces) or of SourceHut (`~user`). */
/** Azure DevOps organisation or collection: accepts a path (`tfs/DefaultCollection`) on Azure DevOps Server. */
const orgPath = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9_][A-Za-z0-9_. -]*(\/[A-Za-z0-9_][A-Za-z0-9_. -]*)*$/, msg('name.orgPath'));
const ownerName = z
  .string()
  .min(1)
  .max(200)
  .regex(/^~?[A-Za-z0-9_][A-Za-z0-9_. -]*$/, msg('name.owner'));
const contextPath = z
  .string()
  .max(100)
  .regex(/^(\/[A-Za-z0-9._~-]+)*$/, msg('name.contextPath'));

export const repoFilter = z
  .object({
    include: z.array(z.string()).default(['*']),
    exclude: z.array(z.string()).default([]),
    archived: z.boolean().default(true),
    forks: z.boolean().default(false),
    /** Commits of every branch or of the default one only. Honoured by GitHub and GitLab. */
    branches: z.enum(['all', 'default']).default('all'),
  })
  .prefault({});
export type RepoFilter = z.infer<typeof repoFilter>;

/** Servers on this machine: the only case where http is accepted (for tests and local labs). */
export const isLoopbackHost = (host: string): boolean =>
  /^(localhost|127(\.\d{1,3}){3}|\[::1\])(:\d{1,5})?$/i.test(host);

/** `https` except with `insecure: true` on a local server: a token is never sent unencrypted over the network. */
export function originOf(host: string, insecure = false): string {
  return `${insecure && isLoopbackHost(host) ? 'http' : 'https'}://${host}`;
}

const insecure = z.boolean().default(false);
const withInsecure = <T extends { host?: string; insecure?: boolean }>(v: T, ctx: z.RefinementCtx): void => {
  if (v.insecure && !(v.host && isLoopbackHost(v.host))) {
    ctx.addIssue({ code: 'custom', path: ['insecure'], message: msg('insecure.loopback') });
  }
};

// ---------------------------------------------------------------- source schemas

const giteaLike = <T extends 'gitea' | 'forgejo' | 'codeberg'>(type: T, env: string) =>
  z
    .object({
      type: z.literal(type),
      host: serverHost
        .default(type === 'codeberg' ? 'codeberg.org' : '')
        .refine((h) => h !== '', msg('server.required')),
      owners: z.array(accountName).min(1, msg('list.owners')),
      token_env: envName.default(env),
      repos: repoFilter,
      insecure,
    })
    .superRefine(withInsecure);

export const SOURCE_SCHEMAS = {
  github: z.object({
    type: z.literal('github'),
    org: accountName,
    host: serverHost.optional(),
    token_env: envName.default('GITHUB_TOKEN'),
    repos: repoFilter,
  }),
  gitlab: z.object({
    type: z.literal('gitlab'),
    host: serverHost.default('gitlab.com'),
    groups: z.array(accountName),
    token_env: envName.default('GITLAB_TOKEN'),
    repos: repoFilter,
  }),
  bitbucket: z.object({
    type: z.literal('bitbucket'),
    workspace: accountName,
    token_env: envName.default('BITBUCKET_TOKEN'),
    user_env: envName.optional(),
    repos: repoFilter,
    line_stats: z.boolean().default(true),
  }),
  'bitbucket-server': z
    .object({
      type: z.literal('bitbucket-server'),
      host: serverHost,
      context_path: contextPath.optional(),
      projects: z.array(ownerName).min(1, msg('list.projects')),
      token_env: envName.default('BITBUCKET_SERVER_TOKEN'),
      repos: repoFilter,
      insecure,
    })
    .superRefine(withInsecure),
  gitea: giteaLike('gitea', 'GITEA_TOKEN'),
  forgejo: giteaLike('forgejo', 'FORGEJO_TOKEN'),
  codeberg: giteaLike('codeberg', 'CODEBERG_TOKEN'),
  gogs: z
    .object({
      type: z.literal('gogs'),
      host: serverHost,
      owners: z.array(accountName).min(1, msg('list.owners')),
      token_env: envName.default('GOGS_TOKEN'),
      repos: repoFilter,
      depth: z.number().int().min(1).max(1_000_000).optional(),
      insecure,
    })
    .superRefine(withInsecure),
  'azure-devops': z
    .object({
      type: z.literal('azure-devops'),
      host: serverHost.default('dev.azure.com'),
      organization: orgPath,
      projects: z.array(ownerName).default([]),
      token_env: envName.default('AZURE_DEVOPS_TOKEN'),
      repos: repoFilter,
      insecure,
    })
    .superRefine(withInsecure),
  sourcehut: z.object({
    type: z.literal('sourcehut'),
    host: serverHost.default('sr.ht'),
    users: z.array(ownerName).min(1, msg('list.users')),
    token_env: envName.default('SOURCEHUT_TOKEN'),
    repos: repoFilter,
  }),
  gerrit: z
    .object({
      type: z.literal('gerrit'),
      host: serverHost,
      context_path: contextPath.optional(),
      user_env: envName.default('GERRIT_USER'),
      token_env: envName.default('GERRIT_TOKEN'),
      repos: repoFilter,
      insecure,
    })
    .superRefine(withInsecure),
  git: z.object({
    type: z.literal('git'),
    path: z.string(),
    name: z.string().optional(),
    branches: z.enum(['all', 'default']).optional(),
  }),
  'git-remote': z
    .object({
      type: z.literal('git-remote'),
      url: z
        .string()
        .min(1)
        .max(2000)
        .superRefine((u, ctx) => {
          const m = checkRemoteUrl(u);
          if (m) ctx.addIssue({ code: 'custom', message: msg(m) });
        }),
      name: z.string().min(1).max(200).optional(),
      branch: z
        .string()
        .regex(/^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$/, msg('name.branch'))
        .optional(),
      /** Without it, every branch; with `branch` set, only that one. */
      branches: z.enum(['all', 'default']).optional(),
      depth: z.number().int().min(1).max(10_000_000).optional(),
      token_env: envName.optional(),
      token_user: z
        .string()
        .regex(/^[A-Za-z0-9._-]{1,100}$/, msg('name.tokenUser'))
        .default('x-access-token'),
      ssh_key_env: envName.optional(),
      known_hosts_env: envName.optional(),
      insecure,
    })
    .superRefine((s, ctx) => {
      if (/^(http|git):/i.test(s.url) && !s.insecure)
        ctx.addIssue({ code: 'custom', path: ['insecure'], message: msg('insecure.required') });
      if (s.ssh_key_env && !s.known_hosts_env)
        ctx.addIssue({ code: 'custom', path: ['known_hosts_env'], message: msg('ssh.knownHosts') });
      if (s.insecure && !/^(http|git):\/\/(localhost|127(\.\d{1,3}){3})(:\d{1,5})?(\/|$)/i.test(s.url))
        ctx.addIssue({ code: 'custom', path: ['insecure'], message: msg('insecure.address') });
    }),
} as const;

/** Checks the URL of a remote repository. Returns the code of the problem or `null`. */
export function checkRemoteUrl(u: string): MessageCode | null {
  if (/[\s\0]/.test(u)) return 'remote.spaces';
  if (u.startsWith('-')) return 'remote.dash';
  const scp = /^[A-Za-z0-9_][A-Za-z0-9._-]*@[A-Za-z0-9][A-Za-z0-9.-]*:.+$/.exec(u);
  if (scp) return null; // git@host:group/repo.git
  let parsed: URL;
  try {
    parsed = new URL(u);
  } catch {
    return 'remote.format';
  }
  if (parsed.password || (parsed.username && parsed.protocol !== 'ssh:')) return 'remote.credentials';
  if (parsed.hostname.startsWith('-') || parsed.username.startsWith('-')) return 'remote.hostDash';
  if (!['https:', 'ssh:', 'http:', 'git:'].includes(parsed.protocol)) return 'remote.protocol';
  if (parsed.protocol === 'http:' || parsed.protocol === 'git:') {
    if (!isLoopbackHost(parsed.host)) return 'remote.loopback';
  }
  return null;
}

export type SourceType = keyof typeof SOURCE_SCHEMAS;
export const SOURCE_TYPES = Object.keys(SOURCE_SCHEMAS) as SourceType[];
