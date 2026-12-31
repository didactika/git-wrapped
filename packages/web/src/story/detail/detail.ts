/*
 * Detail sheet of the story. On phones it rises from the bottom (bottom sheet); on wide screens it is a side panel that
 * goes inside the stage while the screen recomposes beside it. Each pressable row opens one more level and the back button (or a swipe to the right) returns.
 * No libraries: plain DOM. All text goes in through textContent.
 */

import { roveKey } from '../shared/rove';
import { h, hostFor, openShell, type Shell } from '../shared/sheet';
import { metricFormat } from './blocks/format';
import { renderView } from './blocks/view';
import type { DetailHandle, DetailOptions } from './detail.types';
import { NavStack, type DetailView } from './model';

export type { DetailHandle, DetailOptions } from './detail.types';

let current: DetailHandle | null = null;
/** The sheet open right now, if any. */
export const openSheet = (): DetailHandle | null => (current?.isOpen ? current : null);

export function openDetail(root: HTMLElement, view: DetailView, o: DetailOptions): DetailHandle {
  const side = !!o.side;
  if (current?.isOpen) {
    if (side && current.isOpen && (current as DetailHandle & { __side?: boolean }).__side) {
      current.replace(view.key);
      return current;
    }
    current.close();
  }
  const { t } = o;
  let nav = new NavStack(view.key);
  const cache = new Map<string, DetailView>([[view.key, view]]);
  const cancels: (() => void)[] = [];
  let busy = false;
  const host = hostFor(root, side);

  const worn = new Set(host.querySelectorAll('.dt-layer'));
  const shell: Shell = openShell({
    host,
    behind: root.querySelector<HTMLElement>('.story-main'),
    side,
    reduce: o.reduce,
    origin: o.origin ?? null,
    fallbackFocus: root.querySelector<HTMLElement>('.player'),
    labels: { back: t('d.back'), close: t('d.close') },
    canBack: () => nav.canBack,
    onBack: () => goBack(),
    onKey: (e) => {
      if (roveKey(e, '[data-to]')) {
        e.stopPropagation();
        return true;
      }
      if (e.key === 'ArrowLeft' && e.altKey) {
        e.preventDefault();
        goBack();
        return true;
      }
      if ((e.key === 'Enter' || e.key === ' ') && (e.target as Element).closest('g[data-to]')) {
        e.preventDefault();
        go(((e.target as Element).closest('g[data-to]') as Element).getAttribute('data-to') as string);
        return true;
      }
      return false;
    },
    onClosing: o.onClosing,
    onClose: () => {
      cancels.splice(0).forEach((c) => c());
      o.onClose?.();
    },
  });
  // The sheet wears the look of the story it opens over.
  const wrap = root.querySelector<HTMLElement>('.story-wrap');
  host.querySelectorAll<HTMLElement>('.dt-layer').forEach((layer) => {
    if (worn.has(layer) || !wrap) return;
    for (const [k, v] of Object.entries(wrap.dataset)) if (k !== 'mode') layer.dataset[k] = v;
    for (let n = 0; n < wrap.style.length; n++)
      layer.style.setProperty(wrap.style[n]!, wrap.style.getPropertyValue(wrap.style[n]!));
  });
  const { sheet, head: headSlot, scroll, back, live } = shell;
  const id = sheet.id;

  const metricText = metricFormat(o.locale);
  const blockContext = { reduce: o.reduce, metricText, cancels };

  const resolve = (key: string): DetailView | null => {
    let v = cache.get(key) ?? null;
    if (!v) {
      v = o.resolve(key);
      if (v) cache.set(key, v);
    }
    return v;
  };

  // ───── navigation ─────
  const prevTitle = () => {
    const k = nav.below?.key;
    return k ? ((cache.get(k) ?? o.resolve(k))?.title ?? '') : '';
  };
  function chrome(v: DetailView): void {
    sheet.setAttribute('aria-labelledby', `${id}-t`);
    back.hidden = !nav.canBack;
    shell.backLabel.textContent = nav.canBack ? prevTitle() : '';
    live.textContent = v.title;
  }
  function show(key: string, dir: 'in' | 'push' | 'pop', scrollTo = 0): void {
    const v = resolve(key);
    if (!v) return;
    cancels.splice(0).forEach((c) => c());
    const h0 = sheet.getBoundingClientRect().height;
    const el = renderView(v, id, blockContext, o.decorate);
    shell.layer.dataset.tone = v.tone ?? o.tone ?? 'blue';
    const head = el.querySelector<HTMLElement>(':scope > .dt-head')!;
    headSlot.replaceChildren(head);
    scroll.replaceChildren(el);
    scroll.scrollTop = scrollTo;
    chrome(v);
    const title = head.querySelector<HTMLElement>('.dt-title');
    if (dir !== 'in') title?.focus({ preventScroll: true });
    if (o.reduce || typeof el.animate !== 'function') return;
    if (dir !== 'in') {
      const dx = dir === 'push' ? 34 : -34;
      el.animate(
        [
          { opacity: 0, transform: `translateX(${dx}px)` },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 380, easing: 'cubic-bezier(.2,.9,.2,1)' },
      );
      const h1 = sheet.getBoundingClientRect().height;
      if (!side && Math.abs(h1 - h0) > 2)
        sheet.animate([{ height: `${h0}px` }, { height: `${h1}px` }], {
          duration: 380,
          easing: 'cubic-bezier(.2,.9,.2,1)',
        });
    }
  }
  function go(key: string): void {
    if (!shell.isOpen || busy) return;
    if (!resolve(key)) return;
    nav.remember(scroll.scrollTop);
    const ev = nav.go(key);
    if (ev === 'none') return;
    show(key, ev === 'pop' ? 'pop' : 'push', ev === 'pop' ? (nav.top?.scroll ?? 0) : 0);
  }
  function goBack(): void {
    if (!shell.isOpen || !nav.canBack) return;
    const prev = nav.back();
    if (!prev) return;
    show(prev.key, 'pop', prev.scroll);
  }
  function replace(key: string): void {
    if (!shell.isOpen || !resolve(key)) return;
    nav = new NavStack(key);
    show(key, 'in');
    scroll.scrollTop = 0;
    requestAnimationFrame(() => sheet.querySelector<HTMLElement>('.dt-title')?.focus({ preventScroll: true }));
  }

  shell.layer.addEventListener('click', (e) => {
    const to = (e.target as Element).closest('[data-to]')?.getAttribute('data-to');
    if (to) go(to);
  });

  // ───── entrada ─────
  show(view.key, 'in');
  sheet.focus({ preventScroll: true });
  requestAnimationFrame(() => {
    if (shell.isOpen) sheet.querySelector<HTMLElement>('.dt-title')?.focus({ preventScroll: true });
  });

  const handleObj: DetailHandle & { __side?: boolean } = {
    close: shell.close,
    go,
    back: goBack,
    replace,
    get depth() {
      return nav.depth;
    },
    get isOpen() {
      return shell.isOpen;
    },
    __side: side,
  };
  current = handleObj;
  return handleObj;
}
