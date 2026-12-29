/**
 * Texto grande que debe caber en una línea: se reduce (en cqw, para que siga escalando con la caja que lo contiene) lo justo.
 * La caja es la parte (`.pane`) de la pantalla en horizontal y el escenario entero en vertical.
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

/** Deja el tamaño original de cada texto ajustado (para volver a medirlo en otra caja). */
export function resetFit(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>(FIT).forEach((el) => { if (el.dataset.fs0 !== undefined) { el.style.fontSize = el.dataset.fs0; delete el.dataset.fs0; } });
}
