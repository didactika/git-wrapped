import type { Ctx } from '../shared/ctx';
import { $$ } from '../shared/util';

/** The numbers of a screen that count up when it arrives. */
export function counters(ctx: Ctx, reduce: boolean) {
  let counter = 0;
  const run = (el: HTMLElement): void => {
    const items = $$('[data-count]', el);
    cancelAnimationFrame(counter);
    if (reduce || !items.length) return;
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - t0) / 1500));
      const e = 1 - Math.pow(1 - p, 3);
      items.forEach((n) => {
        n.textContent = (n.dataset.pre ?? '') + ctx.n(Math.round(Number(n.dataset.count) * e)) + (n.dataset.suf ?? '');
      });
      if (p < 1) counter = requestAnimationFrame(step);
    };
    step(t0);
  };
  return { run, stop: () => cancelAnimationFrame(counter) };
}
