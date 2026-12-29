import type { AuthConfig, AuthProvider } from '../types';

/** A sign-in the visitor can use, already validated and ordered. */
export interface Provider { id: string; type: 'github' | 'gitlab'; label?: string; host?: string; clientId: string; proxy?: string; order: number }

const host = (h: string) => h.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '');

/** Every provider in the configuration, shown or hidden, in the order given. The older github/gitlab keys are read as providers too. */
export function allProviders(auth: AuthConfig | undefined): (AuthProvider & { order: number })[] {
  if (!auth) return [];
  const list: AuthProvider[] = Array.isArray(auth.providers) ? [...auth.providers]
    : [
      ...(auth.github ? [{ type: 'github' as const, clientId: auth.github.clientId, proxy: auth.github.proxy }] : []),
      ...(auth.gitlab ?? []).map((g) => ({ type: 'gitlab' as const, host: g.host, clientId: g.clientId })),
    ];
  return list.map((p, i) => ({ ...p, order: typeof p.order === 'number' ? p.order : i })).sort((a, b) => a.order - b.order);
}

/** Only what is configured and switched on appears on the login screen. */
export function visibleProviders(auth: AuthConfig | undefined): Provider[] {
  const out: Provider[] = [];
  for (const p of allProviders(auth)) {
    if (p.visible === false || !p.clientId) continue;
    if (p.type === 'github' && p.proxy) out.push({ id: 'github', type: 'github', label: customLabel('github', p.label), clientId: p.clientId, proxy: p.proxy.replace(/\/+$/, ''), order: p.order });
    else if (p.type === 'gitlab' && p.host) out.push({ id: `gitlab:${host(p.host)}`, type: 'gitlab', label: customLabel('gitlab', p.label, p.host), host: host(p.host), clientId: p.clientId, order: p.order });
  }
  return out;
}

export const findProvider = (auth: AuthConfig | undefined, type: 'github' | 'gitlab', h?: string): Provider | undefined =>
  visibleProviders(auth).find((p) => p.type === type && (type === 'github' || p.host === (h ? host(h) : '')));

/** The roles the demo offers; both unless the configuration says otherwise. */
/** An instance that offers «Sign in as…» with test roles: a demonstration site, or a real one that also publishes a demo person. */
export const isDemo = (cfg: { demo: boolean; demoId: string | null }): boolean => cfg.demo || !!cfg.demoId;

export function demoRoles(cfg: { demo: boolean; demoId: string | null; demoRoles?: ('person' | 'admin')[] }): ('person' | 'admin')[] {
  if (!cfg.demo && !cfg.demoId) return [];
  const r = (cfg.demoRoles ?? ['person', 'admin']).filter((x) => x === 'person' || x === 'admin');
  return r.length ? [...new Set(r)] : [];
}

/** The build fills a missing label with «GitHub» or the host; only a label somebody wrote counts as custom. */
export function customLabel(type: 'github' | 'gitlab', label: string | undefined, h?: string): string | undefined {
  if (!label) return undefined;
  if (type === 'github' && label === 'GitHub') return undefined;
  if (type === 'gitlab' && h && host(label) === host(h)) return undefined;
  return label;
}
