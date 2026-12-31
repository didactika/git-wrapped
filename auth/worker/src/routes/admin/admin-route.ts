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
import { LOOK_KEYS, applySettingsOps, checkFiles } from '../../../../../packages/core/src/settings';
import { isOp, type Op } from '../../../../../packages/core/src/ops';
import { allowed, settingsOf } from './access';
import { ADMIN_BODY } from './admin.limits';
import type { AdminContext } from './admin.types';
import { credentialRoute } from './credentials-route';
import { describeOps } from './describe-ops';
import { conflict, save } from './save';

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
    return ctx.reply({
      version: current.version,
      ...Object.fromEntries(LOOK_KEYS.filter((k) => k in s).map((k) => [k, s[k]])),
    });
  }
  if (!allowed(caller, current)) return ctx.reply({ error: 'not_admin' }, 403);
  if (path.startsWith('/admin/credentials')) return credentialRoute(path, ctx, caller);
  if (path === '/admin/history') return ctx.reply({ version: current.version, entries: await ctx.store.history() });
  if (path === '/admin/read')
    return ctx.reply({ version: current.version, settings: current.settings, rules: current.rules });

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
  if (
    new TextEncoder().encode(JSON.stringify({ ...body, ops: ops.filter((o) => o.file !== 'rules') })).length >
    ADMIN_BODY
  )
    return ctx.reply({ error: 'payload_too_large' }, 413);
  const applied = applySettingsOps(current, ops);
  if (!applied.ok)
    return ctx.reply({ error: applied.error, ...(applied.issues ? { issues: applied.issues } : {}) }, 400);
  return save(ctx, caller, current, applied.files, describeOps(ops), confirmed);
}
