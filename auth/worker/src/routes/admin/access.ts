import { parse } from 'yaml';
import { identityOf, type Settings } from '../../../../../packages/core/src/settings';
import { adminName } from '../../../../../packages/core/src/platforms';
import type { Caller } from '../../services/caller.types';
import type { SettingsFiles, Snapshot } from '../../storage/store.types';
import { RECENT_SECONDS } from './admin.limits';
import type { AdminContext } from './admin.types';

/** “github:login” and “gitlab:host:login”, as the “admins” of the configuration write them. */
export function nameOfAccount(account: string): string {
  const [platform = '', ...rest] = account.split(':');
  const login = rest.pop() ?? '';
  return adminName({ platform, login, host: rest.join(':') || undefined });
}

export const settingsOf = (text: string): Settings => (parse(text) ?? {}) as Settings;
export const adminsOf = (s: Settings): string[] | undefined =>
  Array.isArray(s.admins) ? s.admins.map((a) => String(a).toLowerCase()) : undefined;
export const allowed = (caller: Caller, current: Snapshot): boolean => {
  const listed = adminsOf(settingsOf(current.settings));
  return caller.admin && (!listed || listed.includes(nameOfAccount(caller.account)));
};

/** Why a change to who can see what is refused, if it is. */
export function refusal(
  ctx: AdminContext,
  caller: Caller,
  before: SettingsFiles,
  after: SettingsFiles,
  confirmed: boolean,
): { error: string; status: number } | undefined {
  const was = settingsOf(before.settings);
  const is = settingsOf(after.settings);
  if (identityOf(was) === identityOf(is)) return undefined;
  const admins = adminsOf(is);
  // Someone who can sign in today must remain: a list of accounts the service does not know yet would lock everyone out.
  const able = new Set(
    Object.entries(ctx.accounts)
      .filter(([, a]) => a.admin === true && a.id)
      .map(([k]) => nameOfAccount(k)),
  );
  if (admins ? !admins.some((a) => able.has(a)) : adminsOf(was) !== undefined)
    return { error: 'last_admin', status: 409 };
  if (!confirmed) return { error: 'confirm_required', status: 403 };
  const age = caller.signedInAt === undefined ? Infinity : ctx.now / 1000 - caller.signedInAt;
  if (!(age < RECENT_SECONDS && age > -60)) return { error: 'recent_sign_in_required', status: 403 };
  return undefined;
}
