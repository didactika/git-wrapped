/**
 * Roving focus: a group of many controls (the days of the calendar, the bars of a chart…) takes a single
 * tab stop and is walked with the arrows. With no neighbour in that direction the key is not consumed
 * (so on the first and the last one the arrows keep changing screens).
 */
export function setupRove(container: HTMLElement, sel: string): void {
  const items = [...container.querySelectorAll<HTMLElement>(sel)];
  items.forEach((n, i) => n.setAttribute('tabindex', i === 0 ? '0' : '-1'));
  container.addEventListener('focusin', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>(sel);
    if (!t || !container.contains(t)) return;
    container.querySelectorAll<HTMLElement>(sel).forEach((n) => n.setAttribute('tabindex', n === t ? '0' : '-1'));
  });
}

/** Neighbour the arrows lead to from `from`, or null. */
export function roveTarget(items: readonly HTMLElement[], from: HTMLElement, key: string): HTMLElement | null {
  const i = items.indexOf(from);
  if (i < 0) return null;
  if (key === 'ArrowRight' || key === 'ArrowDown') return items[i + 1] ?? null;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return items[i - 1] ?? null;
  return null;
}

/** Handles an arrow inside a `[data-rove]` group. Returns true if it moved the focus. */
export function roveKey(e: KeyboardEvent, sel = '[data-d]'): boolean {
  if (!e.key.startsWith('Arrow') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return false;
  const from = (e.target as HTMLElement).closest<HTMLElement>(sel);
  const group = from?.closest<HTMLElement>('[data-rove]');
  if (!from || !group) return false;
  const next = roveTarget([...group.querySelectorAll<HTMLElement>(sel)], from, e.key);
  if (!next) return false;
  e.preventDefault();
  next.focus();
  return true;
}
