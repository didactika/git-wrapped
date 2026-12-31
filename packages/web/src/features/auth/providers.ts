import { AUTH_TYPES, PLATFORMS } from '@git-wrapped/core';
import type { AuthConfig, AuthProvider } from '../../data/site.types';
import { hostName as host } from '../../utils/text';
import type { Provider, ProviderType } from './providers.types';

/** Platforms whose sign-in lives on a server the visitor's organization runs (the host is part of the address). */
export const HOSTED: readonly ProviderType[] = AUTH_TYPES.filter((t) => PLATFORMS[t].oauth?.host);
const GITEA: readonly ProviderType[] = ['gitea', 'forgejo', 'codeberg'];
export const isGiteaFamily = (t: string): boolean => (GITEA as readonly string[]).includes(t);

/** Every provider in the configuration, shown or hidden, in the order given. The older github/gitlab keys are read as providers too. */
export function allProviders(auth: AuthConfig | undefined): (AuthProvider & { order: number })[] {
  if (!auth) return [];
  const list: AuthProvider[] = Array.isArray(auth.providers)
    ? [...auth.providers]
    : [
        ...(auth.github ? [{ type: 'github' as const, clientId: auth.github.clientId, proxy: auth.github.proxy }] : []),
        ...(auth.gitlab ?? []).map((g) => ({ type: 'gitlab' as const, host: g.host, clientId: g.clientId })),
      ];
  return list
    .map((p, i) => ({ ...p, order: typeof p.order === 'number' ? p.order : i }))
    .sort((a, b) => a.order - b.order);
}

/** Only what is configured and switched on appears on the login screen. */
export function visibleProviders(auth: AuthConfig | undefined): Provider[] {
  const out: Provider[] = [];
  for (const p of allProviders(auth)) {
    if (p.visible === false || !p.clientId) continue;
    const proxy = p.proxy ? p.proxy.replace(/\/+$/, '') : undefined;
    if (p.type === 'github' && proxy)
      out.push({
        id: 'github',
        type: 'github',
        label: customLabel('github', p.label),
        clientId: p.clientId,
        proxy,
        order: p.order,
      });
    else if (p.type === 'bitbucket' && proxy)
      out.push({
        id: 'bitbucket',
        type: 'bitbucket',
        label: customLabel('bitbucket', p.label),
        clientId: p.clientId,
        proxy,
        order: p.order,
      });
    else if (p.type === 'azure-devops')
      out.push({
        id: `azure-devops:${p.tenant ?? 'organizations'}`,
        type: 'azure-devops',
        label: customLabel('azure-devops', p.label),
        tenant: p.tenant ?? 'organizations',
        clientId: p.clientId,
        order: p.order,
      });
    else if ((p.type === 'gitlab' || isGiteaFamily(p.type)) && (p.host || p.type === 'codeberg')) {
      const h = host(p.host ?? 'codeberg.org');
      out.push({
        id: `${p.type === 'gitlab' ? 'gitlab' : 'gitea'}:${h}`,
        type: p.type,
        label: customLabel(p.type, p.label, h),
        host: h,
        clientId: p.clientId,
        ...(proxy && isGiteaFamily(p.type) ? { proxy } : {}),
        order: p.order,
      });
    }
  }
  return out;
}

/** The platform behind a type: Forgejo and Codeberg are served by the same login as Gitea. */
export const familyOf = (type: string): string => (isGiteaFamily(type) ? 'gitea' : type);

export const findProvider = (
  auth: AuthConfig | undefined,
  type: ProviderType,
  h?: string,
  tenant?: string,
): Provider | undefined =>
  visibleProviders(auth).find(
    (p) =>
      p.type === type &&
      (!(HOSTED as readonly string[]).includes(type) || p.host === (h ? host(h) : '')) &&
      (type !== 'azure-devops' || p.tenant === (tenant ?? p.tenant)),
  );

/** The roles the demo offers; both unless the configuration says otherwise. */
export function demoRoles(cfg: {
  demo: boolean;
  demoId: string | null;
  demoRoles?: ('person' | 'admin')[];
}): ('person' | 'admin')[] {
  if (!cfg.demo && !cfg.demoId) return [];
  const r = (cfg.demoRoles ?? ['person', 'admin']).filter((x) => x === 'person' || x === 'admin');
  return r.length ? [...new Set(r)] : [];
}

/** The build fills a missing label with the platform name or the host; only a label somebody wrote counts as custom. */
export function customLabel(type: ProviderType, label: string | undefined, h?: string): string | undefined {
  if (!label) return undefined;
  const names: Record<string, string> = {
    github: 'GitHub',
    bitbucket: 'Bitbucket Cloud',
    'azure-devops': 'Azure DevOps',
    codeberg: 'Codeberg',
  };
  if (names[type] === label) return undefined;
  if (HOSTED.includes(type) && h && host(label) === host(h)) return undefined;
  return label;
}
