import { useLayoutEffect } from 'preact/hooks';

/** Room kept between a floating list and the edge of the screen. */
const EDGE = 8;

/** How far a box from `left` to `right` has to move sideways to be whole on a screen this wide. A box wider than the screen shows its start. */
export const shiftInside = (left: number, right: number, width: number): number =>
  left < EDGE ? EDGE - left : right > width - EDGE ? Math.max(width - EDGE - right, EDGE - left) : 0;

/** A menu floats beside its button; a button near an edge would take part of it off the screen. */
export function useInside(box: { current: HTMLElement | null }, selector: string, open: boolean): void {
  useLayoutEffect(() => {
    const list = open ? box.current?.querySelector<HTMLElement>(selector) : null;
    if (!list) return;
    // The layout box, not the painted one: the opening animation scales it.
    const left = (list.offsetParent as HTMLElement | null)?.getBoundingClientRect().left ?? 0;
    const x = shiftInside(
      left + list.offsetLeft,
      left + list.offsetLeft + list.offsetWidth,
      document.documentElement.clientWidth,
    );
    if (x) list.style.translate = `${x}px 0`;
  }, [open]);
}
