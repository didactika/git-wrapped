import type { Role } from '../features/auth/session';
import { hrefs } from './route';

/** The last side of the app the visitor used. It is a preference, not a credential, so it may outlive the session. */
export type Mode = 'admin' | 'person';
const KEY = 'gw:mode';

export function rememberMode(m: Mode, store: Pick<Storage, 'setItem'> | null = safe()): void { try { store?.setItem(KEY, m); } catch { /* the choice is only not remembered */ } }
export function recalledMode(store: Pick<Storage, 'getItem'> | null = safe()): Mode | null {
  try { const v = store?.getItem(KEY); return v === 'admin' || v === 'person' ? v : null; } catch { return null; }
}
function safe(): Storage | null { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } }

/** Where a signed-in visitor lands: an administrator who also has a Wrapped goes to the dashboard unless they last chose their Wrapped. */
export function landing(roles: readonly Role[], last: Mode | null): string {
  const admin = roles.includes('admin'); const person = roles.includes('person');
  if (admin && person) return last === 'person' ? hrefs.home : hrefs.admin();
  return admin ? hrefs.admin() : hrefs.home;
}
