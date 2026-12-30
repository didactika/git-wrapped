/**
 * Large text that must fit on one line: it is reduced (in cqw, so it keeps scaling with its box) just enough.
 * The box is the pane (`.pane`) of the screen in landscape and the whole stage upright.
 */
export const FIT = '.mega,.h2,.arch,.say,.huge,.unit';

export function fitText(stage: HTMLElement, root: ParentNode = stage): void {
  const cqOf = (el: HTMLElement): number => { const pane = el.closest<HTMLElement>('.pane'); return (pane && pane.clientWidth > 0 ? pane.clientWidth : stage.clientWidth) / 100; };
  root.querySelectorAll<HTMLElement>(FIT).forEach((el) => {
    const cq = cqOf(el); if (!cq) return;
    el.dataset.fs0 ??= el.style.fontSize; el.style.fontSize = el.dataset.fs0;
    let ratio = 1;
    for (const n of [el, ...el.querySelectorAll<HTMLElement>('.rv')]) if (n.clientWidth > 0 && n.scrollWidth > n.clientWidth + 1) ratio = Math.min(ratio, n.clientWidth / n.scrollWidth);
    if (ratio < 1) el.style.fontSize = `${((parseFloat(getComputedStyle(el).fontSize) * ratio * 0.97) / cq).toFixed(2)}cqw`;
  });
}

/** Restores the original size of each fitted text (to measure it again in another box). */
export function resetFit(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>(FIT).forEach((el) => { if (el.dataset.fs0 !== undefined) { el.style.fontSize = el.dataset.fs0; delete el.dataset.fs0; } });
}
