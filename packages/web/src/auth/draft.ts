import type { AuthConfig } from '../types';
import { allProviders, customLabel } from './providers';

/** A provider as the administrator edits it: every field is text until it is checked. */
export interface Draft { type: 'github' | 'gitlab'; label: string; host: string; clientId: string; proxy: string; visible: boolean }
export type DraftErrors = Partial<Record<'label' | 'host' | 'clientId' | 'proxy', 'required' | 'host' | 'url' | 'long' | 'duplicate'>>;

export const draftsFrom = (auth: AuthConfig | undefined): Draft[] =>
  allProviders(auth).map((p) => ({ type: p.type, label: customLabel(p.type, p.label, p.host) ?? '', host: p.host ?? '', clientId: p.clientId, proxy: p.proxy ?? '', visible: p.visible !== false }));

const HOST = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(:\d{1,5})?$/i;
const normHost = (h: string) => h.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '');

export function validateDrafts(list: Draft[]): DraftErrors[] {
  const seen = new Set<string>();
  return list.map((d) => {
    const e: DraftErrors = {};
    if (!d.clientId.trim()) e.clientId = 'required';
    if (d.label.length > 40) e.label = 'long';
    if (d.type === 'gitlab') {
      const h = normHost(d.host);
      if (!h) e.host = 'required'; else if (!HOST.test(h)) e.host = 'host'; else if (seen.has(h)) e.host = 'duplicate'; else seen.add(h);
    } else {
      if (!d.proxy.trim()) e.proxy = 'required';
      else { try { if (!/^https:\/\//i.test(d.proxy.trim())) e.proxy = 'url'; else new URL(d.proxy.trim()); } catch { e.proxy = 'url'; } }
      if (seen.has('github')) e.clientId = e.clientId ?? 'duplicate'; seen.add('github');
    }
    return e;
  });
}
export const hasErrors = (errs: DraftErrors[]): boolean => errs.some((e) => Object.keys(e).length > 0);

/** The `auth` section of the configuration file for these drafts (snake_case, as the build reads it). */
export function authPatch(list: Draft[], keyProxy?: string): Record<string, unknown> {
  const providers = list.map((d, i) => ({
    type: d.type,
    ...(d.label.trim() ? { label: d.label.trim() } : {}),
    ...(d.type === 'gitlab' ? { host: normHost(d.host) } : { proxy: d.proxy.trim().replace(/\/+$/, '') }),
    client_id: d.clientId.trim(), order: i + 1, visible: d.visible,
  }));
  return { auth: { providers, ...(keyProxy ? { key_proxy: keyProxy } : {}) } };
}

export function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list]; const [x] = next.splice(from, 1); next.splice(to, 0, x as T); return next;
}
