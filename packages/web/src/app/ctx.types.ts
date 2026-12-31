import type { TFn } from '@git-wrapped/core';
import type { Target } from '../features/auth/oauth.types';
import type { Role, Session } from '../features/auth/session.types';
import type { PersonFile, PublicConfig } from '../data/site.types';

export type PersonState =
  | { status: 'loading' }
  | { status: 'ready'; file: PersonFile; live: boolean }
  | { status: 'none' | 'denied' | 'error' };

export interface AppCtx {
  cfg: PublicConfig;
  t: TFn;
  locale: string;
  setLocale: (l: string) => void;
  session: Session;
  roles: Role[];
  person: PersonState;
  /** Replaces the loaded Wrapped with one computed in the browser. */
  setLive: (f: PersonFile) => void;
  reloadPerson: () => void;
  signOut: () => void;
  /** Starts an OAuth sign-in (also used to ask for more scopes). `next` is the hash to return to. */
  signIn: (target: Target, o?: { scope?: string; next?: string }) => Promise<void>;
}
