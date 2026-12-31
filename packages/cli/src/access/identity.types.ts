import type { Account } from '@git-wrapped/core';

export interface Identity {
  id?: string;
  /** `changed`: the username now has an identifier other than the fixed one. `unresolved`: it could not be known. */
  problem?: 'changed' | 'unresolved';
}
export type Identify = (a: Account) => Identity;
