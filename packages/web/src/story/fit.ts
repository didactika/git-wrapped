/**
 * Large text, or a word marked `.fit1`, that must fit on one line: it is reduced (in cqw, so it keeps scaling with its box) just enough.
 * The box is the pane (`.pane`) of the screen in landscape and the whole stage upright.
 */
export const FIT = '.mega,.h2,.arch,.say,.huge,.unit,.fit1';

export function fitText(stage: HTMLElement, root: ParentNode = stage): void {
  const cqOf = (el: HTMLElement): number => { const pane = el.closest<HTMLElement>('.pane'); return (pane && pane.clientWidth > 0 && getComputedStyle(pane).containerType !== 'normal' ? pane.clientWidth : stage.clientWidth) / 100; };
  root.querySelectorAll<HTMLElement>(FIT).forEach((el) => {
    const cq = cqOf(el); if (!cq) return;
    el.dataset.fs0 ??= el.style.fontSize; el.style.fontSize = el.dataset.fs0;
    // A marked word loses letters to a single pixel too many; large texts are allowed that pixel.
    const slack = el.classList.contains('fit1') ? 0 : 1;
    // Measured again after reducing: a face with optical sizes draws its letters wider as they get smaller.
    for (let pass = 0; pass < 3; pass++) {
      let ratio = 1;
      for (const n of [el, ...el.querySelectorAll<HTMLElement>('.rv')]) if (n.clientWidth > 0 && n.scrollWidth > n.clientWidth + slack) ratio = Math.min(ratio, n.clientWidth / n.scrollWidth);
      if (ratio === 1) return;
      el.style.fontSize = `${((parseFloat(getComputedStyle(el).fontSize) * ratio * 0.97) / cq).toFixed(2)}cqw`;
    }
  });
  // After the texts: the height a headline takes is what is left for the badges.
  fitGrid(root);
}

/** A grid of badges that shows every name: its design draws it smaller by `--k`, as far as needed for it to fit its box. */
export function fitGrid(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>('.bo-seeds').forEach((el) => {
    el.style.removeProperty('--k');
    for (let k = 0.92; k > 0.35 && el.clientHeight > 0 && el.scrollHeight > el.clientHeight + 1; k -= 0.08) el.style.setProperty('--k', k.toFixed(2));
  });
}

/**
 * Writes larger whatever text of the stage would be seen under `min` px: a stage scaled down whole shrinks every px minimum
 * of the style sheets with it. Drawn text (SVG) is measured through the scale of its own drawing.
 */
export function raiseText(stage: HTMLElement, scale: number, min: number): void {
  const small: [HTMLElement | SVGElement, number][] = [];
  // Every size is read before any is written: a size in `em` would otherwise grow twice.
  stage.querySelectorAll<HTMLElement | SVGElement>('.slide *').forEach((el) => {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) || el.closest('.bgfx,.sr,title')) return;
    const m = el instanceof SVGGraphicsElement ? el.getScreenCTM() : null;
    const by = m ? Math.hypot(m.a, m.b) : scale;
    if (by > 0 && parseFloat(getComputedStyle(el).fontSize) * by < min) small.push([el, min / by]);
  });
  for (const [el, px] of small) { el.dataset.fs1 = el.style.fontSize; el.style.fontSize = `${px.toFixed(2)}px`; }
}

/**
 * Whether the bubble of the hint would lie over a control or a text of the screen, counting only what is seen of each:
 * what the ancestors that hide their overflow leave. The bubble takes a fixed place at the foot, and a long screen reaches it.
 */
export function bubbleCovers(slide: HTMLElement, bubble: DOMRect): boolean {
  const over = (el: Element, r: DOMRect): boolean => {
    let { left, top, right, bottom } = r;
    for (let p: Element | null = el; p && p !== slide; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      const q = p.getBoundingClientRect(); left = Math.max(left, q.left); top = Math.max(top, q.top); right = Math.min(right, q.right); bottom = Math.min(bottom, q.bottom);
    }
    return Math.min(right, bubble.right) - Math.max(left, bubble.left) > 1 && Math.min(bottom, bubble.bottom) - Math.max(top, bubble.top) > 1;
  };
  const range = document.createRange();
  return [...slide.querySelectorAll('*')].some((el) => {
    if (el.closest('.bgfx,.conf,.sr') || getComputedStyle(el).visibility === 'hidden') return false;
    if (el.matches('button,a,input,[data-d],[data-drag],[data-replay]') && over(el, el.getBoundingClientRect())) return true;
    return [...el.childNodes].some((n) => {
      if (n.nodeType !== 3 || !n.textContent?.trim()) return false;
      range.selectNodeContents(n);
      return [...range.getClientRects()].some((r) => over(el, r));
    });
  });
}

/** Restores the original size of each fitted or raised text (to measure it again in another box). */
export function resetFit(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>('[data-fs1]').forEach((el) => { el.style.fontSize = el.dataset.fs1!; delete el.dataset.fs1; });
  root.querySelectorAll<HTMLElement>(FIT).forEach((el) => { if (el.dataset.fs0 !== undefined) { el.style.fontSize = el.dataset.fs0; delete el.dataset.fs0; } });
}
