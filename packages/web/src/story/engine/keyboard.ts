import { openSheet } from '../detail/detail';
import { roveKey } from '../shared/rove';
import { $ } from '../shared/util';

/** What the keys can ask of the player. */
export interface Keys {
  root: HTMLElement;
  player: HTMLElement;
  tiles: HTMLElement[];
  last: number;
  reduce: boolean;
  side: () => boolean;
  shareOpened: () => boolean | undefined;
  cancelShare: () => void;
  nav: (dir: number) => void;
  act: (dir: -1 | 1) => void;
  go: (i: number) => void;
  wipe: (x: string, y: string) => void;
  share: (origin: HTMLElement | null) => void;
  pause: () => void;
}

/** Arrows, home and end from any control of the player; space pauses with the focus on the screen. */
export function playerKeys(k: Keys): (e: KeyboardEvent) => void {
  const { root, player, tiles } = k;
  return (e) => {
    const tg = e.target as HTMLElement;
    if (e.key === 'Escape') k.cancelShare();
    if (tg.closest('select,input,textarea') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (tg.closest('.dt-layer')) return;
    if ((openSheet() || k.shareOpened()) && !k.side()) return;
    if (tg.closest('.rail')) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        e.stopPropagation();
        const at = tiles.indexOf(tg.closest<HTMLElement>('.th') as HTMLElement);
        const to =
          e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? tiles.length - 1
              : Math.max(0, Math.min(tiles.length - 1, at + (e.key === 'ArrowRight' ? 1 : -1)));
        const el = tiles[to];
        if (el) {
          tiles.forEach((n) => {
            n.tabIndex = n === el ? 0 : -1;
          });
          el.focus();
        }
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') return;
    }
    if (roveKey(e)) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      k.nav(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      k.nav(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      k.wipe('8%', '50%');
      k.go(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      k.wipe('92%', '50%');
      k.go(k.last);
    } else if (e.key === ']' || e.key === 'PageDown') {
      e.preventDefault();
      k.act(1);
    } else if (e.key === '[' || e.key === 'PageUp') {
      e.preventDefault();
      k.act(-1);
    } else if (e.key === 's' || e.key === 'S') {
      e.preventDefault();
      k.share($('.shr-btn', root));
    } else if ((e.key === ' ' || e.key === 'Spacebar') && tg === player && !k.reduce) {
      e.preventDefault();
      k.pause();
    } else if ((e.key === 'Enter' || e.key === ' ') && tg.matches('[data-replay],[data-d]:not(button)')) {
      e.preventDefault();
      // What is drawn in SVG has no click() of its own.
      tg.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  };
}
