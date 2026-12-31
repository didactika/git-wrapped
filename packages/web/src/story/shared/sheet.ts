/*
 * Frame of the sheets of the story (detail and share). On phones it rises from the bottom as a bottom sheet over the
 * screen; on wide screens it is a panel inside the stage, on the right, and the screen recomposes in the width left
 * free (the player does that, with `.paneled`). It closes with
 * the cross, with Escape, by touching outside (bottom sheet) or by dragging. No libraries: plain DOM; all text goes in through textContent.
 */

export const NS = 'http://www.w3.org/2000/svg';
export const ICON = {
  chevron: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
};

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', txt?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt !== undefined) e.textContent = txt;
  return e;
}
export function s<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}
export const svgIcon = (html: string): HTMLSpanElement => {
  const e = h('span', 'dt-ic');
  e.innerHTML = html;
  return e;
};

export interface ShellOptions {
  /** Where it is mounted: the container of the story. */
  host: HTMLElement;
  /** What stays inert behind a bottom sheet. */
  behind?: HTMLElement | null;
  side: boolean;
  reduce: boolean;
  /** Element that opened it: gets the focus back on closing. */
  origin?: HTMLElement | null;
  /** Where the focus goes if the origin is gone. */
  fallbackFocus?: HTMLElement | null;
  labels: { back: string; close: string };
  cls?: string;
  /** There is a level to go back to (shows the back button and the gesture). */
  canBack?: () => boolean;
  onBack?: () => void;
  /** Keys inside the sheet; returns true if it handled them. */
  onKey?: (e: KeyboardEvent) => boolean;
  /** Called as soon as it starts closing, before the animation. */
  onClosing?: () => void;
  onClose?: () => void;
}

export interface Shell {
  layer: HTMLElement;
  sheet: HTMLElement;
  head: HTMLElement;
  scroll: HTMLElement;
  back: HTMLButtonElement;
  backLabel: HTMLElement;
  live: HTMLElement;
  side: boolean;
  close(): void;
  readonly isOpen: boolean;
}

const EASE = 'cubic-bezier(.2,1.12,.3,1)';
let shellId = 0;

export function openShell(o: ShellOptions): Shell {
  const { host, side, reduce } = o;
  const id = `sh${++shellId}`;
  const layer = h(
    'div',
    `dt-layer ${side ? 'dt-side' : 'dt-bottom'}${reduce ? ' dt-still' : ''}${o.cls ? ' ' + o.cls : ''}`,
  );
  const scrim = h('div', 'dt-scrim');
  const sheet = h('div', 'dt-sheet');
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', side ? 'false' : 'true');
  sheet.tabIndex = -1;
  sheet.id = id;
  const grab = h('div', 'dt-grab');
  const handle = h('span', 'dt-handle');
  handle.setAttribute('aria-hidden', 'true');
  const bar = h('div', 'dt-top');
  const back = h('button', 'dt-back');
  back.type = 'button';
  const backLabel = h('span', 'dt-backl');
  back.append(svgIcon(ICON.back), backLabel);
  back.setAttribute('aria-label', o.labels.back);
  back.hidden = true;
  const x = h('button', 'dt-x');
  x.type = 'button';
  x.append(svgIcon(ICON.close));
  x.setAttribute('aria-label', o.labels.close);
  bar.append(back);
  grab.append(handle, bar);
  // The head (icon, title and close) stays fixed above the body: only the body scrolls, so its scroll bar never runs under the close button.
  const row = h('div', 'dt-hrow');
  const head = h('div', 'dt-hslot');
  row.append(head, x);
  const scroll = h('div', 'dt-scroll');
  const live = h('p', 'dt-sr');
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');
  sheet.append(grab, row, scroll, live);
  if (!side) layer.append(scrim);
  layer.append(sheet);
  host.append(layer);

  // Hint that there is more content below: the bottom edge fades.
  const edge = (): void => {
    scroll.classList.toggle('under', scroll.scrollTop > 0);
    scroll.classList.toggle('more', scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight > 4);
    // Text that only scrolls has to be reachable with the keyboard: with nothing to press in it, the body itself takes it.
    const textOnly =
      scroll.scrollHeight - scroll.clientHeight > 4 && !scroll.querySelector('button,a[href],[tabindex="0"]');
    if (textOnly) scroll.tabIndex = 0;
    else scroll.removeAttribute('tabindex');
  };
  scroll.addEventListener('scroll', edge, { passive: true });
  const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(edge) : null;
  const content = new MutationObserver(() => {
    sizes?.disconnect();
    sizes?.observe(scroll);
    for (const c of scroll.children) sizes?.observe(c);
    edge();
  });
  content.observe(scroll, { childList: true });

  let open = true;
  const behind = !side ? (o.behind ?? null) : null;

  const finish = (): void => {
    layer.remove();
    sizes?.disconnect();
    content.disconnect();
    if (behind) {
      behind.inert = false;
      behind.classList.remove('dt-behind');
    }
    document.removeEventListener('keydown', onKey, true);
    const og = o.origin;
    if (og && og.isConnected) og.focus({ preventScroll: true });
    else o.fallbackFocus?.focus({ preventScroll: true });
    o.onClose?.();
  };

  function close(): void {
    if (!open) return;
    open = false;
    o.onClosing?.();
    let over = false;
    const done = () => {
      if (over) return;
      over = true;
      finish();
    };
    layer.classList.add('closing');
    if (reduce || typeof sheet.animate !== 'function') {
      done();
      return;
    }
    if (side) {
      // The sheet leaves by the edge of the canvas.
      const a = sheet.animate(
        [
          { transform: 'none', opacity: 1 },
          { transform: 'translateX(110%)', opacity: 0.4 },
        ],
        { duration: 260, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' },
      );
      a.onfinish = done;
      a.oncancel = done;
      window.setTimeout(done, 420);
      return;
    }
    const from = sheet.style.transform || 'none';
    const a = sheet.animate([{ transform: from }, { transform: 'translateY(110%)' }], {
      duration: 260,
      easing: 'cubic-bezier(.5,0,.8,.4)',
      fill: 'forwards',
    });
    scrim.animate([{ opacity: Number(scrim.style.opacity || 1) }, { opacity: 0 }], { duration: 260, fill: 'forwards' });
    a.onfinish = done;
    a.oncancel = done;
    window.setTimeout(done, 420);
  }

  function onKey(e: KeyboardEvent): void {
    if (!open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    const inside = sheet.contains(e.target as Node);
    // With the side panel the stage stays live: what does not happen inside the sheet is left alone.
    if (side && !inside) return;
    if (e.key === 'Tab') {
      const f = [
        ...sheet.querySelectorAll<HTMLElement>('button:not([hidden]):not([disabled]),a[href],[tabindex="0"]'),
      ].filter((n) => n.offsetParent !== null || n instanceof SVGElement);
      if (!f.length) {
        e.preventDefault();
        return;
      }
      const first = f[0] as HTMLElement;
      const last = f[f.length - 1] as HTMLElement;
      const a = document.activeElement as HTMLElement | null;
      if (!sheet.contains(a)) {
        if (!side) {
          e.preventDefault();
          first.focus();
        }
      } else if (e.shiftKey && (a === first || a === sheet || a?.classList.contains('dt-title'))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && a === last) {
        e.preventDefault();
        first.focus();
      }
      return;
    }
    if (inside && o.onKey?.(e)) return;
    // The player underneath must not react to the arrows while the sheet has the focus.
    if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End' || e.key === ' ') e.stopPropagation();
  }
  document.addEventListener('keydown', onKey, true);

  // the sheet lets no touch through to the forward and back of the story
  for (const ev of ['pointerdown', 'pointerup', 'click'] as const)
    layer.addEventListener(ev, (e) => e.stopPropagation());
  layer.addEventListener('click', (e) => {
    if (e.target === scrim) close();
  });
  x.addEventListener('click', close);
  back.addEventListener('click', () => o.onBack?.());

  // ───── drag to close and back gesture ─────
  let drag: {
    x0: number;
    y0: number;
    id: number;
    kind: 'close' | 'back' | null;
    last: number;
    lt: number;
    v: number;
    from: 'grab' | 'body';
  } | null = null;
  const dist = () => (side ? sheet.offsetWidth : sheet.offsetHeight);
  const onDown = (e: PointerEvent, from: 'grab' | 'body') => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if ((e.target as Element).closest('button,[data-to],a,input') && from === 'grab') return;
    drag = { x0: e.clientX, y0: e.clientY, id: e.pointerId, kind: null, last: 0, lt: e.timeStamp, v: 0, from };
  };
  const onMove = (e: PointerEvent) => {
    const d = drag;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (!d.kind) {
      if (d.from === 'grab' && !side && dy > 6 && dy > Math.abs(dx)) d.kind = 'close';
      else if (d.from === 'body' && o.canBack?.() && dx > 14 && dx > Math.abs(dy) * 1.6) d.kind = 'back';
      else if (
        d.from === 'body' &&
        !side &&
        scroll.scrollTop <= 0 &&
        dy > 10 &&
        dy > Math.abs(dx) * 1.6 &&
        e.pointerType === 'mouse'
      )
        d.kind = 'close';
      else return;
      try {
        sheet.setPointerCapture(e.pointerId);
      } catch {
        /* puntero ya liberado */
      }
      sheet.style.transition = 'none';
    }
    if (d.kind === 'close') {
      const m = Math.max(0, dy);
      sheet.style.transform = `translateY(${m}px)`;
      scrim.style.opacity = String(Math.max(0, 1 - m / (dist() * 0.9)));
      d.v = (m - d.last) / Math.max(1, e.timeStamp - d.lt);
      d.last = m;
      d.lt = e.timeStamp;
    } else if (d.kind === 'back') {
      scroll.style.transform = `translateX(${Math.max(0, Math.min(dx, 140))}px)`;
      scroll.style.opacity = String(Math.max(0.3, 1 - dx / 300));
    }
  };
  const onUp = (e: PointerEvent) => {
    const d = drag;
    if (!d || e.pointerId !== d.id) return;
    drag = null;
    if (!d.kind) return;
    const dx = e.clientX - d.x0;
    if (d.kind === 'back') {
      scroll.style.transform = '';
      scroll.style.opacity = '';
      if (dx > 70) o.onBack?.();
      return;
    }
    const m = Math.max(0, e.clientY - d.y0);
    if (m > Math.min(150, dist() * 0.28) || d.v > 0.55) {
      close();
      return;
    }
    // springs back to its place
    const cur = sheet.style.transform;
    sheet.style.transform = '';
    scrim.style.opacity = '';
    if (!reduce && typeof sheet.animate === 'function')
      sheet.animate([{ transform: cur }, { transform: 'none' }], { duration: 480, easing: EASE });
    sheet.style.transition = '';
  };
  for (const el of [grab, row]) el.addEventListener('pointerdown', (e) => onDown(e, 'grab'));
  scroll.addEventListener('pointerdown', (e) => onDown(e, 'body'));
  sheet.addEventListener('pointermove', onMove);
  sheet.addEventListener('pointerup', onUp);
  sheet.addEventListener('pointercancel', onUp);

  // ───── entrada ─────
  if (behind) {
    behind.inert = true;
    behind.classList.add('dt-behind');
  }
  if (!reduce && typeof sheet.animate === 'function') {
    if (side)
      sheet.animate(
        [
          { transform: 'translateX(48px)', opacity: 0 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 460, easing: EASE },
      );
    else {
      sheet.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 560, easing: EASE });
      scrim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' });
    }
  }

  const shell: Shell = {
    layer,
    sheet,
    head,
    scroll,
    back,
    backLabel,
    live,
    side,
    close,
    get isOpen() {
      // If the page is painted again with the sheet open (route change), it goes without passing through close(): cleaned up here.
      if (open && !layer.isConnected) {
        open = false;
        document.removeEventListener('keydown', onKey, true);
        o.onClose?.();
      }
      return open;
    },
  };
  return shell;
}

/** Where a sheet is mounted: inside the canvas of the stage on wide screens (it stays over the screen itself), and over the whole story on phones. */
export const hostFor = (root: HTMLElement, side: boolean): HTMLElement =>
  (side ? root.querySelector<HTMLElement>('.stage') : root.querySelector<HTMLElement>('.story-wrap')) ?? root;
