import type { Op } from '@git-wrapped/core';
import type { Refusal, Saved } from './live.types';
import type { SettingsApi } from './live';

export type SaveState = 'idle' | 'saving' | 'saved' | Refusal['kind'];

export interface Saving {
  /** Where it is saved; null for a session that cannot. */
  api: SettingsApi | null;
  /** null while it is read and when it cannot be. */
  saved: Saved | null;
  loadError: Refusal['kind'] | null;
  state: SaveState;
  /** The step at which the store failed the last time, if the service said it. */
  step: string | undefined;
  /** The changes on their way. */
  inflight: Op[];
  retry: () => void;
  /** Sends again what needed a confirmation, with it. */
  confirm: () => void;
  /** After a change made elsewhere: keep what was written here over it, or leave it. */
  keepMine: () => void;
  takeTheirs: () => void;
  reload: () => void;
  /** A new change after a refusal is worth another attempt. */
  touched: () => void;
}
