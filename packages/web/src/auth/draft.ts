import { PLATFORMS } from '@git-wrapped/core';
import type { AuthConfig } from '../types';
import { HOSTED, allProviders, customLabel, isGiteaFamily, type ProviderType } from './providers';

/** A provider as the administrator edits it: every field is text until it is checked. */
export interface Draft { type: ProviderType; label: string; host: string; clientId: string; proxy: string; visible: boolean; tenant?: string }
export type DraftErrors = Partial<Record<'label' | 'host' | 'clientId' | 'proxy' | 'tenant', 'required' | 'host' | 'url' | 'long' | 'duplicate'>>;

export const draftsFrom = (auth: AuthConfig | undefined): Draft[] =>
  allProviders(auth).map((p) => ({ type: p.type, label: customLabel(p.type, p.label, p.host) ?? '', host: p.host ?? '', clientId: p.clientId, proxy: p.proxy ?? '', visible: p.visible !== false, ...(p.tenant ? { tenant: p.tenant } : {}) }));

const HOST = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(:\d{1,5})?$/i;
const TENANT = /^(organizations|common|consumers|[0-9a-f-]{36}|[a-z0-9][a-z0-9.-]{0,100})$/i;
const normHost = (h: string) => h.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '');
/** What a provider of this type needs, from the platform catalog: a host (required or not) and the address of the sign-in service. */
const needs = (type: ProviderType): { host: boolean; hostRequired: boolean; proxy: 'required' | 'optional' | 'none' } => {
  const o = PLATFORMS[type].oauth;
  return { host: (HOSTED as readonly string[]).includes(type), hostRequired: type !== 'codeberg' && !!o?.hostRequired || type === 'gitlab', proxy: o?.proxy ?? 'none' };
};

export function validateDrafts(list: Draft[]): DraftErrors[] {
  const seen = new Set<string>();
  return list.map((d) => {
    const e: DraftErrors = {};
    const n = needs(d.type);
    if (!d.clientId.trim()) e.clientId = 'required';
    if (d.label.length > 40) e.label = 'long';
    if (n.host) {
      const h = normHost(d.host) || (d.type === 'codeberg' ? 'codeberg.org' : '');
      const key = `${isGiteaFamily(d.type) ? 'gitea' : d.type}:${h}`;
      if (!h) e.host = 'required'; else if (!HOST.test(h)) e.host = 'host'; else if (seen.has(key)) e.host = 'duplicate'; else seen.add(key);
    } else if (seen.has(d.type) || (d.type === 'azure-devops' && seen.has(`azure-devops:${d.tenant ?? 'organizations'}`))) {
      e.clientId = e.clientId ?? 'duplicate';
    } else seen.add(d.type === 'azure-devops' ? `azure-devops:${d.tenant ?? 'organizations'}` : d.type);
    if (d.type === 'azure-devops' && d.tenant && !TENANT.test(d.tenant.trim())) e.tenant = 'host';
    if (n.proxy === 'required' || (n.proxy === 'optional' && d.proxy.trim())) {
      if (!d.proxy.trim()) e.proxy = 'required';
      else { try { if (!/^https:\/\//i.test(d.proxy.trim())) e.proxy = 'url'; else new URL(d.proxy.trim()); } catch { e.proxy = 'url'; } }
    }
    return e;
  });
}
export const hasErrors = (errs: DraftErrors[]): boolean => errs.some((e) => Object.keys(e).length > 0);

/** The `auth` section of the configuration file for these drafts (snake_case, as the build reads it). */
export function authPatch(list: Draft[], keyProxy?: string): Record<string, unknown> {
  const providers = list.map((d, i) => {
    const n = needs(d.type);
    return {
      type: d.type,
      ...(d.label.trim() ? { label: d.label.trim() } : {}),
      ...(n.host && (d.host.trim() || d.type !== 'codeberg') ? { host: normHost(d.host) } : {}),
      ...(n.proxy !== 'none' && d.proxy.trim() ? { proxy: d.proxy.trim().replace(/\/+$/, '') } : {}),
      ...(d.type === 'azure-devops' && d.tenant?.trim() ? { tenant: d.tenant.trim() } : {}),
      client_id: d.clientId.trim(), order: i + 1, visible: d.visible,
    };
  });
  return { auth: { providers, ...(keyProxy ? { key_proxy: keyProxy } : {}) } };
}

export function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list]; const [x] = next.splice(from, 1); next.splice(to, 0, x as T); return next;
}
