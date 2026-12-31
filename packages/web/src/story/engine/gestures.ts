import { swipeDir } from '../layout/layout';
import type { Listen } from './listen';

/** The parts of the stage a finger or a mouse moves: parallax, swipe and the touches the browser would swallow. */
export function stageGestures(
  root: HTMLElement,
  stage: HTMLElement,
  on: Listen,
  cleanups: (() => void)[],
  nav: (dir: number) => void,
) {
  on(stage, 'pointermove', (e: PointerEvent) => {
    const r = stage.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    stage.style.setProperty('--px', ((x - 0.5) * 2).toFixed(2));
    stage.style.setProperty('--py', ((y - 0.5) * 2).toFixed(2));
    stage.style.setProperty('--mx', `${(x * 100).toFixed(0)}%`);
    stage.style.setProperty('--my', `${(y * 100).toFixed(0)}%`);
  });
  // A swipe across the screen. What can be dragged (the needle, the print) keeps a finger that drags it; a flick over it moves on all the same.
  let sx: number | null = null;
  let sy = 0;
  let dx0 = 0;
  let dy0 = 0;
  let t0 = 0;
  let onDrag = false;
  on(stage, 'pointerdown', (e: PointerEvent) => {
    onDrag = !!(e.target as HTMLElement).closest('[data-drag]');
    sx = onDrag && e.pointerType === 'mouse' ? null : e.clientX;
    sy = e.clientY;
    dx0 = e.clientX;
    dy0 = e.clientY;
    t0 = e.timeStamp;
  });
  on(stage, 'pointerup', (e: PointerEvent) => {
    if (sx === null) return;
    const dir = swipeDir(e.clientX - sx, e.clientY - sy, e.timeStamp - t0, onDrag);
    sx = null;
    if (dir) nav(dir);
  });
  // Where the browser may not scroll (a story that fills a phone, what is dragged) Chromium still keeps the inertia of a flick, and
  // a tap soon after only stops it: it never becomes a click. A finger that moves there is taken whole; two still zoom.
  let held = false;
  const feel = (e: TouchEvent) => {
    held = /^(none|pinch-zoom)$/.test(getComputedStyle(e.target as Element).touchAction);
  };
  const hold = (e: TouchEvent) => {
    if (held && e.touches.length === 1 && e.cancelable) e.preventDefault();
  };
  root.addEventListener('touchstart', feel, { passive: true });
  root.addEventListener('touchmove', hold, { passive: false });
  cleanups.push(() => {
    root.removeEventListener('touchstart', feel);
    root.removeEventListener('touchmove', hold);
  });

  /** Whether the pointer moved away from where it went down, so what follows is a drag and no tap. */
  return { moved: (e: MouseEvent): boolean => Math.hypot(e.clientX - dx0, e.clientY - dy0) > 10 };
}
