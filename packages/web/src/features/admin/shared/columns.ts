import { useLayoutEffect, useRef } from 'preact/hooks';

/**
 * The columns of a list stay where they are when a filter, a sort or another page changes its rows: the widths the browser gives them
 * the first time the table has rows are kept, and measured again only when the box changes its width. The cards of a phone have none.
 */
export function useSteadyColumns(
  box: { current: HTMLElement | null },
  table: { current: HTMLTableElement | null },
  hasRows: boolean,
): void {
  const kept = useRef<{ box: number; widths: number[] } | null>(null);
  const settle = () => {
    const b = box.current;
    const t = table.current;
    const heads = t?.tHead?.rows[0]?.cells;
    if (!b || !t || !heads) return;
    const cells = [...heads];
    const free = () => {
      t.style.tableLayout = '';
      for (const c of cells) c.style.width = '';
    };
    if (getComputedStyle(t).display !== 'table') {
      free();
      kept.current = null;
      return;
    }
    if (!b.clientWidth) return;
    if (kept.current?.box !== b.clientWidth || kept.current.widths.length !== cells.length) {
      free();
      kept.current = { box: b.clientWidth, widths: cells.map((c) => c.getBoundingClientRect().width) };
    }
    const { widths } = kept.current;
    cells.forEach((c, i) => {
      c.style.width = widths[i] ? `${widths[i]}px` : '';
    });
    t.style.tableLayout = 'fixed';
  };
  const latest = useRef(settle);
  latest.current = settle;
  useLayoutEffect(() => latest.current());
  useLayoutEffect(() => {
    const b = box.current;
    if (!b || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => latest.current());
    watch.observe(b);
    // A font that arrives late changes what each column needs.
    void document.fonts?.ready.then(() => {
      kept.current = null;
      latest.current();
    });
    return () => watch.disconnect();
  }, [hasRows]);
}
