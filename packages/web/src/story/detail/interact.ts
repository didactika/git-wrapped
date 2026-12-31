import { openDetail } from './detail';
import type { Ctx } from '../shared/ctx';
import { setupRove } from '../shared/rove';
import { viewFor } from './views';

/** Controls that handle the touch themselves: touching them does not move to another screen. */
export const INTERACTIVE = 'button,a,input,select,textarea,summary,[data-d],[role="button"],[data-drag],[data-replay]';
export const isInteractive = (el: Element | null): boolean => !!el?.closest(INTERACTIVE);

/**
 * Readies the detail controls of a screen: what is not a button gets a role and keyboard, and the `[data-rove]`
 * groups take a single tab stop.
 */
export function prepareDetail(stage: HTMLElement): void {
  stage.querySelectorAll<HTMLElement>('[data-d]:not(button):not([tabindex]):not([aria-hidden="true"])').forEach((n) => {
    if (n.closest('[data-rove]')) return;
    n.setAttribute('role', 'button');
    n.tabIndex = 0;
  });
  stage.querySelectorAll<HTMLElement>('[data-rove]').forEach((g) => {
    g.querySelectorAll<HTMLElement>('[data-d]:not(button)').forEach((n) => n.setAttribute('role', 'button'));
    setupRove(g, '[data-d]');
  });
}

export interface DetailHooks {
  /** Side panel (wide screen) instead of bottom sheet. */
  side?: boolean;
  reduce: boolean;
  /** Palette of the screen it is opened from. */
  tone?: string;
  /** La hoja empieza a cerrarse. */
  onClosing?: () => void;
  /** Tells that a sheet opens (true) or closes (false): the player is paused while it is open. */
  onToggle: (open: boolean) => void;
}

/** Opens the view `key` in a sheet over `root`, if the datum exists. Returns whether it opened. */
export function openKey(
  root: HTMLElement,
  x: Ctx,
  key: string,
  origin: HTMLElement | null,
  hooks: DetailHooks,
): boolean {
  const v = viewFor(x, key);
  if (!v) return false;
  openDetail(root, v, {
    resolve: (k) => viewFor(x, k),
    t: x.t,
    locale: x.locale,
    reduce: hooks.reduce,
    side: hooks.side,
    tone: hooks.tone,
    origin,
    onClosing: hooks.onClosing,
    onClose: () => hooks.onToggle(false),
  });
  hooks.onToggle(true);
  return true;
}
