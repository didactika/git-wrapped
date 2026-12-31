import type { Caller } from '../../services/caller.types';
import type { SettingsFiles, Snapshot } from '../../storage/store.types';
import { refusal } from './access';
import type { AdminContext } from './admin.types';

export const conflict = (ctx: AdminContext, s: Snapshot) =>
  ctx.reply({ error: 'conflict', version: s.version, settings: s.settings, rules: s.rules }, 409);

export async function save(
  ctx: AdminContext,
  caller: Caller,
  current: Snapshot,
  next: SettingsFiles,
  what: string,
  confirmed: boolean,
): Promise<Response> {
  const no = refusal(ctx, caller, current, next, confirmed);
  if (no) return ctx.reply({ error: no.error }, no.status);
  const written = await ctx.store.write(current.version, next, `Settings: ${what} (by ${caller.account})`);
  if (written !== 'conflict') return ctx.reply({ version: written.version });
  const latest = await ctx.store.read();
  return latest ? conflict(ctx, latest) : ctx.reply({ error: 'settings_not_initialized' }, 501);
}
