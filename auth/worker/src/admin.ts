/**
 * Saving from the administration. Every route is a POST, so that the browser names the origin also when the service is on the
 * address of the site. Who may: an account that is an administrator of the service (ACCOUNTS, with the numeric identifier
 * the provider gives) and, if the settings name administrators, is one of them. What: only the editable keys, checked as a whole.
 * Changing who administers or whose accounts are whose also asks for a confirmation and a sign-in of the last ten minutes.
 *
 * With `CREDENTIALS_PUBLIC_KEY`, the same administrators save credentials of the sources. They are sealed here and can only be
 * opened by a build: no answer carries a value, not even part of one. The service does not know the sources (they are in the
 * repository), so it refuses the names of its own and of the instance's keys, and the build opens only what its sources declare.
 */
import { parse } from 'yaml';
import { LOOK_KEYS, applySettingsOps, checkFiles, identityOf, type Settings } from '../../../packages/core/src/settings';
import { MAX_IMAGES_BYTES } from '../../../packages/core/src/images';
import { isOp, type Op } from '../../../packages/core/src/ops';
import { adminName } from '../../../packages/core/src/platforms';
import { MAX_CREDENTIAL_BYTES, isBinding, readPublicKey, seal, type PublicKey, type SealedCredential } from '../../../packages/core/src/sealed';
import type { SettingsFiles, SettingsStore, Snapshot } from './store';

export const RECENT_SECONDS = 10 * 60;
export const ADMIN_BODY = 64 * 1024;
/** Saving may also carry own images, in base64, inside the operations of the rules file. Nothing else may weigh more than usual. */
export const SAVE_BODY = ADMIN_BODY + Math.ceil(MAX_IMAGES_BYTES / 3) * 4;
export const bodyLimit = (path: string): number => (path === '/admin/settings' ? SAVE_BODY : ADMIN_BODY);
export const ADMIN_ROUTES: readonly string[] = ['/admin/read', '/admin/settings', '/admin/history', '/admin/restore', '/admin/credentials', '/admin/credentials/save', '/admin/credentials/remove', '/settings/live'];

/** Who the provider says is asking: the account of ACCOUNTS it is, and when it signed in (seconds) if that can be proved. */
export interface Caller { account: string; admin: boolean; signedInAt?: number }

export interface AdminContext {
  store: SettingsStore;
  /** `CREDENTIALS_PUBLIC_KEY`. Without it, no credential is saved from the site. */
  publicKey?: string;
  /** The accounts of the service. */
  accounts: Record<string, { admin?: boolean; id?: string }>;
  identify: () => Promise<Caller | { status: number; error: string }>;
  body: () => Promise<Record<string, unknown> | null>;
  reply: (data: unknown, status?: number) => Response;
  now: number;
}

/** “github:login” and “gitlab:host:login”, as the “admins” of the configuration write them. */
export function nameOfAccount(account: string): string {
  const [platform = '', ...rest] = account.split(':');
  const login = rest.pop() ?? '';
  return adminName({ platform, login, host: rest.join(':') || undefined });
}

const settingsOf = (text: string): Settings => (parse(text) ?? {}) as Settings;
const adminsOf = (s: Settings): string[] | undefined => (Array.isArray(s.admins) ? s.admins.map((a) => String(a).toLowerCase()) : undefined);
const allowed = (caller: Caller, current: Snapshot): boolean => {
  const listed = adminsOf(settingsOf(current.settings));
  return caller.admin && (!listed || listed.includes(nameOfAccount(caller.account)));
};

/** Why a change to who can see what is refused, if it is. */
function refusal(ctx: AdminContext, caller: Caller, before: SettingsFiles, after: SettingsFiles, confirmed: boolean): { error: string; status: number } | undefined {
  const was = settingsOf(before.settings);
  const is = settingsOf(after.settings);
  if (identityOf(was) === identityOf(is)) return undefined;
  const admins = adminsOf(is);
  // Someone who can sign in today must remain: a list of accounts the service does not know yet would lock everyone out.
  const able = new Set(Object.entries(ctx.accounts).filter(([, a]) => a.admin === true && a.id).map(([k]) => nameOfAccount(k)));
  if (admins ? !admins.some((a) => able.has(a)) : adminsOf(was) !== undefined) return { error: 'last_admin', status: 409 };
  if (!confirmed) return { error: 'confirm_required', status: 403 };
  const age = caller.signedInAt === undefined ? Infinity : ctx.now / 1000 - caller.signedInAt;
  if (!(age < RECENT_SECONDS && age > -60)) return { error: 'recent_sign_in_required', status: 403 };
  return undefined;
}

/** What the history says of a change: the keys and the identifiers of people, never a value, an address or a token. */
export function describeOps(ops: readonly Op[]): string {
  const safe = (s: string) => (/^[\w.-]{1,64}$/.test(s) ? s : '…');
  const parts = ops.map((o) => `${o.file === 'rules' ? 'rules.' : ''}${safe(o.key)}${o.k === 'upsert' || o.k === 'drop' ? `.${safe(o.id)}` : ''}`);
  const unique = [...new Set(parts)];
  return `${unique.slice(0, 6).join(', ')}${unique.length > 6 ? ` and ${unique.length - 6} more` : ''}`;
}

const conflict = (ctx: AdminContext, s: Snapshot) => ctx.reply({ error: 'conflict', version: s.version, settings: s.settings, rules: s.rules }, 409);

async function save(ctx: AdminContext, caller: Caller, current: Snapshot, next: SettingsFiles, what: string, confirmed: boolean): Promise<Response> {
  const no = refusal(ctx, caller, current, next, confirmed);
  if (no) return ctx.reply({ error: no.error }, no.status);
  const written = await ctx.store.write(current.version, next, `Settings: ${what} (by ${caller.account})`);
  if (written !== 'conflict') return ctx.reply({ version: written.version });
  const latest = await ctx.store.read();
  return latest ? conflict(ctx, latest) : ctx.reply({ error: 'settings_not_initialized' }, 501);
}

/** What is said of a saved credential: never anything of its value. */
const summary = ({ name, saved, kid }: SealedCredential) => ({ name, saved, keyId: kid });

/** The value as a build will use it: one line without its final break, or the lines of a key, each one ended. */
function normalise(value: string): string {
  const unix = value.replace(/\r\n?/g, '\n');
  let end = unix.length;
  while (end > 0 && unix[end - 1] === '\n') end--;
  const body = unix.slice(0, end);
  return body.includes('\n') ? `${body}\n` : body;
}

async function credentialRoute(path: string, ctx: AdminContext, caller: Caller): Promise<Response> {
  // Listing without a key is no failure: the page asks it to know whether to offer anything.
  const list = path === '/admin/credentials';
  const off = () => (list ? ctx.reply({ enabled: false, entries: [] }) : ctx.reply({ error: 'credentials_not_configured' }, 501));
  let to: PublicKey;
  try {
    if (!ctx.publicKey) return off();
    to = await readPublicKey(ctx.publicKey);
  } catch {
    console.error('CREDENTIALS_PUBLIC_KEY is not a public key: create the pair with “git-wrapped credentials keys”.');
    return off();
  }
  if (list) return ctx.reply({ enabled: true, keyId: to.kid, entries: (await ctx.store.credentials()).map(summary) });

  const body = await ctx.body();
  if (!body) return ctx.reply({ error: 'invalid_request' }, 400);
  if (path === '/admin/credentials/remove') {
    const found = (await ctx.store.credentials()).find((c) => c.name === body.name);
    if (!found) return ctx.reply({ error: 'unknown_credential' }, 404);
    await ctx.store.removeCredential(found.name, `${found.name} removed (by ${caller.account})`);
    return ctx.reply({ name: found.name });
  }
  const binding = { name: body.name, type: body.type, host: body.host };
  if (!isBinding(binding)) return ctx.reply({ error: 'not_storable' }, 400);
  const value = typeof body.value === 'string' ? normalise(body.value) : '';
  if (!value || value.includes('\0') || new TextEncoder().encode(value).length > MAX_CREDENTIAL_BYTES) return ctx.reply({ error: 'invalid_value' }, 400);
  const sealed = await seal(value, to, binding, new Date(ctx.now));
  await ctx.store.putCredential(sealed, `${sealed.name} saved (by ${caller.account})`);
  return ctx.reply(summary(sealed));
}

export async function adminRoute(path: string, ctx: AdminContext): Promise<Response> {
  const caller = await ctx.identify();
  if ('error' in caller) return ctx.reply({ error: caller.error }, caller.status);
  const live = path === '/settings/live';
  // Before reading anything of the store: an account that is no administrator learns nothing about it.
  if (!live && !caller.admin) return ctx.reply({ error: 'not_admin' }, 403);
  const current = await ctx.store.read();
  if (!current) return ctx.reply({ error: 'settings_not_initialized' }, 501);
  if (live) {
    const s = settingsOf(current.settings);
    return ctx.reply({ version: current.version, ...Object.fromEntries(LOOK_KEYS.filter((k) => k in s).map((k) => [k, s[k]])) });
  }
  if (!allowed(caller, current)) return ctx.reply({ error: 'not_admin' }, 403);
  if (path.startsWith('/admin/credentials')) return credentialRoute(path, ctx, caller);
  if (path === '/admin/history') return ctx.reply({ version: current.version, entries: await ctx.store.history() });
  if (path === '/admin/read') return ctx.reply({ version: current.version, settings: current.settings, rules: current.rules });

  const body = await ctx.body();
  if (!body || typeof body.version !== 'string') return ctx.reply({ error: 'invalid_request' }, 400);
  if (body.version !== current.version) return conflict(ctx, current);
  const confirmed = body.confirm === true;

  if (path === '/admin/restore') {
    // Only a revision of the settings: not any commit that name may reach.
    const revision = (await ctx.store.history()).find((r) => r.id === body.id);
    const old = revision && (await ctx.store.read(revision.id));
    if (!revision || !old) return ctx.reply({ error: 'unknown_revision' }, 404);
    const checked = checkFiles({ settings: old.settings, rules: old.rules });
    if (!checked.ok) return ctx.reply({ error: checked.error, issues: checked.issues }, 400);
    return save(ctx, caller, current, checked.files, `restore of ${revision.id.slice(0, 7)}`, confirmed);
  }

  const ops = Array.isArray(body.ops) && body.ops.every(isOp) ? (body.ops as Op[]) : undefined;
  if (!ops) return ctx.reply({ error: 'invalid_request' }, 400);
  if (new TextEncoder().encode(JSON.stringify({ ...body, ops: ops.filter((o) => o.file !== 'rules') })).length > ADMIN_BODY) return ctx.reply({ error: 'payload_too_large' }, 413);
  const applied = applySettingsOps(current, ops);
  if (!applied.ok) return ctx.reply({ error: applied.error, ...(applied.issues ? { issues: applied.issues } : {}) }, 400);
  return save(ctx, caller, current, applied.files, describeOps(ops), confirmed);
}
