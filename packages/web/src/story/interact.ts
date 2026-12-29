import { openDetail } from './detail';
import type { Ctx } from './ctx';
import { setupRove } from './rove';
import { viewFor } from './views';

/** Controles que atienden el toque por sí mismos: ahí no se avanza ni se retrocede de pantalla. */
export const INTERACTIVE = 'button,a,input,select,textarea,summary,[data-d],[role="button"],[data-drag],[data-replay]';
export const isInteractive = (el: Element | null): boolean => !!el?.closest(INTERACTIVE);

/**
 * Deja listos los controles de detalle de una pantalla: lo que no es un botón recibe rol y teclado, y los grupos
 * `[data-rove]` ocupan una sola parada del tabulador.
 */
export function prepareDetail(stage: HTMLElement): void {
  stage.querySelectorAll<HTMLElement>('[data-d]:not(button):not([tabindex]):not([aria-hidden="true"])').forEach((n) => {
    if (n.closest('[data-rove]')) return;
    n.setAttribute('role', 'button'); n.tabIndex = 0;
  });
  stage.querySelectorAll<HTMLElement>('[data-rove]').forEach((g) => {
    g.querySelectorAll<HTMLElement>('[data-d]:not(button)').forEach((n) => n.setAttribute('role', 'button'));
    setupRove(g, '[data-d]');
  });
}

export interface DetailHooks {
  /** Panel lateral (pantalla ancha) en lugar de hoja inferior. */
  side?: boolean;
  reduce: boolean;
  /** Paleta de la pantalla desde la que se abre. */
  tone?: string;
  /** La hoja empieza a cerrarse. */
  onClosing?: () => void;
  /** Avisa de que se abre (true) o se cierra (false) una hoja: el reproductor se pausa mientras está abierta. */
  onToggle: (open: boolean) => void;
}

/** Abre la vista `key` en una hoja sobre `root`, si el dato existe. Devuelve si se abrió. */
export function openKey(root: HTMLElement, x: Ctx, key: string, origin: HTMLElement | null, hooks: DetailHooks): boolean {
  const v = viewFor(x, key);
  if (!v) return false;
  openDetail(root, v, { resolve: (k) => viewFor(x, k), t: x.t, locale: x.locale, reduce: hooks.reduce, side: hooks.side, tone: hooks.tone, origin, onClosing: hooks.onClosing, onClose: () => hooks.onToggle(false) });
  hooks.onToggle(true);
  return true;
}
