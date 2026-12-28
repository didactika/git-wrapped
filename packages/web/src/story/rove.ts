/**
 * Foco itinerante: un grupo de muchos controles (los días del calendario, las barras de un gráfico…) ocupa una sola
 * parada del tabulador y se recorre con las flechas. Si no hay vecino en esa dirección, la tecla no se consume
 * (así, en el primero y en el último, las flechas siguen cambiando de pantalla).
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

/** Vecino al que llevan las flechas desde `from`, o null. */
export function roveTarget(items: readonly HTMLElement[], from: HTMLElement, key: string): HTMLElement | null {
  const i = items.indexOf(from);
  if (i < 0) return null;
  if (key === 'ArrowRight' || key === 'ArrowDown') return items[i + 1] ?? null;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return items[i - 1] ?? null;
  return null;
}

/** Atiende una flecha dentro de un grupo `[data-rove]`. Devuelve true si movió el foco. */
export function roveKey(e: KeyboardEvent, sel = '[data-d]'): boolean {
  if (!e.key.startsWith('Arrow') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return false;
  const from = (e.target as HTMLElement).closest<HTMLElement>(sel);
  const group = from?.closest<HTMLElement>('[data-rove]');
  if (!from || !group) return false;
  const next = roveTarget([...group.querySelectorAll<HTMLElement>(sel)], from, e.key);
  if (!next) return false;
  e.preventDefault(); next.focus();
  return true;
}
