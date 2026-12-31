/**
 * The settings store seen from the browser: the calls to the sign-in service and what each of its answers means. Nothing is kept
 * here; the administration keeps the state (see `views/admin/saving.ts`).
 */
import { parse } from 'yaml';
import { applyOps, withoutAddresses, type Op } from '@git-wrapped/core';
import type { Session } from '../../auth/session';

/** What the service says of a saved credential: never anything of its value. */
export interface SavedCredential { name: string; saved: string; keyId: string }

export interface Saved { version: string; settings: string; rules: string | null }
export interface Revision { id: string; date: string; message: string }

/** Why something could not be saved or read, as the page says it. */
export type Refusal =
  | { kind: 'conflict'; latest: Saved }
  | { kind: 'confirm' } | { kind: 'signin' } | { kind: 'lastAdmin' }
  | { kind: 'invalid' } | { kind: 'denied' } | { kind: 'failed'; step?: string };

export type Answer<T> = { ok: true; data: T } | { ok: false; refusal: Refusal };

/** Only the platforms the service can tie to the application of the site may read and save; a personal link never does. */
export const canSave = (s: Session): boolean => (s.provider === 'github' || s.provider === 'gitlab') && !!s.token;

export function refusalOf(status: number, body: Record<string, unknown>): Refusal {
  const error = String(body.error ?? '');
  if (error === 'conflict') return { kind: 'conflict', latest: { version: String(body.version), settings: String(body.settings), rules: typeof body.rules === 'string' ? body.rules : null } };
  if (error === 'confirm_required') return { kind: 'confirm' };
  if (error === 'recent_sign_in_required') return { kind: 'signin' };
  if (error === 'last_admin') return { kind: 'lastAdmin' };
  if (error === 'invalid_settings' || error === 'not_editable' || error === 'invalid_request' || error === 'not_storable' || error === 'invalid_value') return { kind: 'invalid' };
  if (status === 401 || status === 403) return { kind: 'denied' };
  return { kind: 'failed', ...(error === 'store_unavailable' && typeof body.step === 'string' ? { step: body.step } : {}) };
}

/** The sentence for the step at which the store of the service failed, where there is something to say about it. */
export function stepText(step: string | undefined): 'adm.live.unreachableText' | 'adm.live.appText' | undefined {
  if (step === 'connect') return 'adm.live.unreachableText';
  return step === 'key' || step === 'app' || step === 'token' ? 'adm.live.appText' : undefined;
}

const mapOf = (text: string | null): Record<string, unknown> => { try { return (parse(text ?? '') ?? {}) as Record<string, unknown>; } catch { return {}; } };

/**
 * The operations as they can be applied to what is saved. An operation on one entry of a list (a person, an administrator, a
 * badge) means “this entry of the list in view”: where the settings do not hold that list yet, the list the site was published
 * with is written first, so the others are not lost.
 */
export function completeOps(ops: readonly Op[], saved: Saved, published: { config: string; rules: string | null }): Op[] {
  const first: Op[] = [];
  const settings = mapOf(saved.settings);
  const base = mapOf(published.config);
  const done = new Set<string>();
  for (const o of ops) {
    if (o.file !== 'config' || o.k === 'set' || o.k === 'unset' || done.has(o.key)) continue;
    done.add(o.key);
    if (!(o.key in settings) && base[o.key] !== undefined) first.push({ k: 'set', file: 'config', key: o.key, value: withoutAddresses(o.key, base[o.key]) });
  }
  if (saved.rules === null && ops.some((o) => o.file === 'rules')) {
    for (const [key, value] of Object.entries(mapOf(published.rules))) first.push({ k: 'set', file: 'rules', key, value });
  }
  return [...first, ...ops];
}

async function call<T>(proxy: string, path: string, s: Session, body: unknown, f: typeof fetch): Promise<Answer<T>> {
  try {
    const res = await f(`${proxy.replace(/\/+$/, '')}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${s.token}`, 'X-Provider': s.provider,
        ...(s.host ? { 'X-Host': s.host } : {}), ...(s.signinProof ? { 'X-Signin-Proof': s.signinProof } : {}),
      },
      body: JSON.stringify(body),
    });
    const data = (await res.json()) as Record<string, unknown>;
    return res.ok ? { ok: true, data: data as T } : { ok: false, refusal: refusalOf(res.status, data) };
  } catch {
    return { ok: false, refusal: { kind: 'failed' } };
  }
}

export const settingsApi = (proxy: string, s: Session, f: typeof fetch = (...a) => fetch(...a)) => ({
  read: () => call<Saved>(proxy, '/admin/read', s, {}, f),
  save: (version: string, ops: readonly Op[], confirm: boolean) => call<{ version: string }>(proxy, '/admin/settings', s, { version, ops, ...(confirm ? { confirm } : {}) }, f),
  history: () => call<{ version: string; entries: Revision[] }>(proxy, '/admin/history', s, {}, f),
  restore: (id: string, version: string, confirm: boolean) => call<{ version: string }>(proxy, '/admin/restore', s, { id, version, ...(confirm ? { confirm } : {}) }, f),
  look: () => call<{ title?: string; languages?: string[]; story?: { slide_seconds?: number } }>(proxy, '/settings/live', s, {}, f),
  /** Where the service has no public key it is not enabled, and nothing about saved credentials is shown. */
  credentials: () => call<{ enabled: boolean; entries: SavedCredential[] }>(proxy, '/admin/credentials', s, {}, f),
  saveCredential: (binding: { name: string; type: string; host: string }, value: string) => call<SavedCredential>(proxy, '/admin/credentials/save', s, { ...binding, value }, f),
  removeCredential: (name: string) => call<{ name: string }>(proxy, '/admin/credentials/remove', s, { name }, f),
});

export type CredentialsApi = Pick<ReturnType<typeof settingsApi>, 'credentials' | 'saveCredential' | 'removeCredential'>;

export type SettingsApi = Omit<ReturnType<typeof settingsApi>, keyof CredentialsApi>;

const DEMO_KEY = 'gw:demo-settings';
interface DemoRevision extends Revision { settings: string; rules: string | null }

/**
 * The store of a demonstration site: the same answers as the service, kept in this tab of the visitor and sent nowhere.
 * `config` is the example configuration the demonstration starts from.
 */
export function demoApi(config: string, who: string, store: Pick<Storage, 'getItem' | 'setItem'> | null, now: () => Date = () => new Date()): SettingsApi {
  let kept: DemoRevision[] = [{ id: '1', date: now().toISOString(), message: 'Demonstration', settings: config, rules: null }];
  try { const was = JSON.parse(store?.getItem(DEMO_KEY) ?? 'null') as DemoRevision[] | null; if (Array.isArray(was) && was.length) kept = was; } catch { /* start again */ }
  const ok = <T,>(data: T): Promise<Answer<T>> => Promise.resolve({ ok: true, data });
  const current = () => kept[0] as DemoRevision;
  const add = (what: string, settings: string, rules: string | null) => {
    kept = [{ id: String(Number(current().id) + 1), date: now().toISOString(), message: `Settings: ${what} (by ${who})`, settings, rules }, ...kept].slice(0, 50);
    try { store?.setItem(DEMO_KEY, JSON.stringify(kept)); } catch { /* kept while the page is open */ }
    return ok({ version: current().id });
  };
  const stale = <T,>(): Promise<Answer<T>> => Promise.resolve({ ok: false, refusal: { kind: 'conflict', latest: { version: current().id, settings: current().settings, rules: current().rules } } });
  return {
    read: () => ok({ version: current().id, settings: current().settings, rules: current().rules }),
    save: (version, ops) => (version !== current().id ? stale() : add([...new Set(ops.map((o) => `${o.file === 'rules' ? 'rules.' : ''}${o.key}`))].join(', '),
      ops.some((o) => o.file === 'config') ? applyOps(current().settings, ops, 'config') : current().settings,
      ops.some((o) => o.file === 'rules') ? applyOps(current().rules, ops, 'rules') : current().rules)),
    history: () => ok({ version: current().id, entries: kept.map(({ id, date, message }) => ({ id, date, message })) }),
    restore: (id, version) => {
      const to = kept.find((r) => r.id === id);
      return version !== current().id || !to ? stale() : add(`restore of ${id}`, to.settings, to.rules);
    },
    look: () => ok({}),
  };
}

/** The message of a revision as “what” and “who”. One written by hand keeps its whole line as what. */
export function revisionOf(message: string): { what: string; who: string } {
  const by = message.lastIndexOf(' (by ');
  if (!message.startsWith('Settings: ') || by < 0 || !message.endsWith(')')) return { what: message, who: '' };
  return { what: message.slice('Settings: '.length, by), who: message.slice(by + 5, -1).split(':').pop() ?? '' };
}
