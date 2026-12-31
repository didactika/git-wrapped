import type { TFn } from '@git-wrapped/core';
import type { DetailView } from './model';

export interface DetailOptions {
  /** Turns the key of a row into its view (null if that datum does not exist). */
  resolve: (key: string) => DetailView | null;
  t: TFn;
  locale: string;
  reduce: boolean;
  /** Side panel (wide screen) instead of bottom sheet. */
  side?: boolean;
  /** Element that opened it: gets the focus back on closing. */
  origin?: HTMLElement | null;
  /** Palette of the screen it was opened from (`data-tone`); a view may bring its own. */
  tone?: string;
  /** Adds to a view what its blocks cannot say (the calendar of the active days). */
  decorate?: (view: DetailView, el: HTMLElement) => void;
  onClosing?: () => void;
  onClose?: () => void;
}
export interface DetailHandle {
  close(): void;
  go(key: string): void;
  back(): void;
  /** Switches to another view from scratch (in the side panel, without closing and reopening). */ replace(
    key: string,
  ): void;
  readonly depth: number;
  readonly isOpen: boolean;
}
