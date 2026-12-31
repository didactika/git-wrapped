import '../shared/zodcfg';
import { z } from 'zod';
import { trimSlashes } from '../shared/security';
import { PLATFORMS } from '../platforms';
import { msg } from '../shared/messages';
import type { MessageCode } from '../shared/dictionary';
import type { MessageParams } from '../shared/messages.types';

export const httpsUrl = z
  .string()
  .url(msg('url.full'))
  .refine((u) => /^https?:\/\//i.test(u), msg('url.protocol'));

const hostname = z
  .string()
  .min(1)
  .transform((h) =>
    trimSlashes(
      h
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, ''),
    ),
  )
  .refine((h) => /^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?(:\d{1,5})?$/.test(h), msg('hostname.example'));

/** Types of sign-in provider: the platforms of the catalogue that offer a web flow. */
export const AUTH_TYPES = ['github', 'gitlab', 'gitea', 'forgejo', 'codeberg', 'bitbucket', 'azure-devops'] as const;
export type AuthType = (typeof AUTH_TYPES)[number];
const tenant = z
  .string()
  .regex(/^(organizations|common|consumers|[0-9a-fA-F-]{36}|[A-Za-z0-9][A-Za-z0-9.-]{0,100})$/, msg('tenant.value'));
const GITEA_FAMILY = ['gitea', 'forgejo', 'codeberg'];

/**
 * A sign-in provider. GitHub and Bitbucket Cloud need the sign-in service (`proxy`), which keeps the secret of the
 * application. GitLab, Gitea, Forgejo, Codeberg and Azure DevOps use PKCE, without a secret; the service is only used with Gitea, Forgejo and
 * Codeberg when the instance does not allow CORS.
 */
const provider = z
  .object({
    type: z.enum(AUTH_TYPES, { message: msg('provider.type', { types: AUTH_TYPES.join(', ') }) }),
    /** Text of the button. By default, the name of the platform or the address of the instance. */
    label: z.string().trim().min(1).max(40).optional(),
    /** GitLab, Gitea, Forgejo y Codeberg (incluye instancias autoalojadas). */
    host: hostname.optional(),
    client_id: z.string().trim().min(1, msg('empty')),
    /** Address of the sign-in service. */
    proxy: httpsUrl.optional(),
    /** Azure DevOps only: Microsoft Entra tenant. “organizations” by default. */
    tenant: tenant.optional(),
    /** Position of the button: from low to high. By default, the order of the list. */
    order: z.number().int().optional(),
    /** With `false` the provider is configured but neither published nor offered. */
    visible: z.boolean().default(true),
  })
  .strict()
  .superRefine((p, ctx) => {
    const bad = (path: string, code: MessageCode, params?: MessageParams) =>
      ctx.addIssue({ code: 'custom', path: [path], message: msg(code, params) });
    const name = PLATFORMS[p.type].name;
    const family = GITEA_FAMILY.includes(p.type);
    if (p.type === 'github' || p.type === 'bitbucket') {
      if (!p.proxy) bad('proxy', 'provider.proxyRequired', { name });
    } else if (p.proxy && !family) {
      bad('proxy', 'provider.proxyUnused', { name });
    }
    if (!(p.type === 'gitlab' || family) && p.host)
      bad('host', p.type === 'github' ? 'provider.noHostGithub' : 'provider.noHost', { name });
    if ((p.type === 'gitea' || p.type === 'forgejo') && !p.host) bad('host', 'provider.hostRequired', { name });
    if (p.tenant && p.type !== 'azure-devops') bad('tenant', 'provider.tenantOnlyAzure');
  });

/** Sign-in in the browser. Public data only: never secrets. */
export const AuthSchema = z
  .object({
    /** Sign-in providers, in the order they are offered. */
    providers: z.array(provider).default([]),
    /** Short form of a GitHub provider (the same as an item of `providers`). */
    github: z
      .object({ client_id: z.string().trim().min(1), proxy: httpsUrl })
      .strict()
      .optional(),
    /** Short form of GitLab providers (the same as items of `providers`). */
    gitlab: z.array(z.object({ host: hostname, client_id: z.string().trim().min(1) }).strict()).default([]),
    /** Service that hands out the personal keys, for encrypted instances only. */
    key_proxy: httpsUrl.optional(),
  })
  .strict()
  .superRefine((a, ctx) => {
    const seen = new Set<string>();
    resolveProviders(a as AuthInput).forEach((p) => {
      const k = `${p.type}:${p.host ?? ''}:${p.tenant ?? ''}`;
      if (seen.has(k))
        ctx.addIssue({
          code: 'custom',
          path: ['providers'],
          message: msg('provider.duplicate', { provider: `${p.type}${p.host ? ' ' + p.host : ''}` }),
        });
      seen.add(k);
    });
  })
  .prefault({});

type AuthInput = {
  providers: z.infer<typeof provider>[];
  github?: { client_id: string; proxy: string };
  gitlab: { host: string; client_id: string }[];
  key_proxy?: string;
};

/** Visible providers, short forms included, sorted and with default values. */
export interface ResolvedProvider {
  type: AuthType;
  label: string;
  host?: string;
  tenant?: string;
  clientId: string;
  proxy?: string;
  order: number;
}

export function resolveProviders(a: AuthInput): ResolvedProvider[] {
  const all: z.infer<typeof provider>[] = [
    ...(a.github
      ? [{ type: 'github' as const, client_id: a.github.client_id, proxy: a.github.proxy, visible: true }]
      : []),
    ...a.gitlab.map((g) => ({ type: 'gitlab' as const, host: g.host, client_id: g.client_id, visible: true })),
    ...a.providers,
  ];
  return all
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => p.visible)
    .map(({ p, i }): ResolvedProvider => {
      const host =
        p.type === 'gitlab'
          ? (p.host ?? 'gitlab.com')
          : p.type === 'codeberg'
            ? (p.host ?? 'codeberg.org')
            : GITEA_FAMILY.includes(p.type)
              ? p.host
              : undefined;
      const tenantId = p.type === 'azure-devops' ? (p.tenant ?? 'organizations') : undefined;
      const hostLabel = p.type === 'codeberg' ? 'Codeberg' : host;
      return {
        type: p.type,
        label: p.label ?? hostLabel ?? PLATFORMS[p.type].name,
        ...(host ? { host } : {}),
        ...(tenantId ? { tenant: tenantId } : {}),
        clientId: p.client_id,
        ...(p.proxy ? { proxy: trimSlashes(p.proxy) } : {}),
        order: p.order ?? i,
      };
    })
    .sort((x, y) => x.order - y.order);
}
