import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { useApp } from '../../../app/ctx';
import { JIcon } from './icons';
import { cx } from '../../../utils/cx';

/** A panel over the page: a sheet that rises from the bottom (and goes down with a swipe) on narrow screens, and a panel on the right on wider ones. It takes the focus when it opens, gives it back when it closes, and closes with Escape. */
export function Drawer({
  title,
  onClose,
  children,
  side,
  head,
}: {
  title: string;
  onClose: () => void;
  children: ComponentChildren;
  side: 'bottom' | 'right';
  head?: ComponentChildren;
}) {
  const { t } = useApp();
  const ref = useRef<HTMLDivElement>(null);
  const was = useRef<Element | null>(null);
  const drag = useRef<{ y0: number; t0: number; dy: number } | null>(null);
  const born = useRef(performance.now());
  useLayoutEffect(() => {
    was.current = document.activeElement;
    ref.current?.focus({ preventScroll: true });
    return () => {
      const el = was.current as HTMLElement | null;
      if (el && document.contains(el)) el.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[role=listbox]')) {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  const down = (e: PointerEvent) => {
    drag.current = { y0: e.clientY, t0: performance.now(), dy: 0 };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    const el = ref.current;
    if (!d || !el) return;
    d.dy = Math.max(0, e.clientY - d.y0);
    el.style.transform = `translateY(${d.dy}px)`;
    el.style.transition = 'none';
  };
  const up = () => {
    const d = drag.current;
    const el = ref.current;
    drag.current = null;
    if (!d || !el) return;
    const v = d.dy / Math.max(1, performance.now() - d.t0);
    el.style.transition = '';
    if (d.dy > 90 || (v > 0.5 && d.dy > 30)) onClose();
    else el.style.transform = '';
  };
  return (
    <>
      {side === 'bottom' && (
        <div
          class="jx-backdrop"
          onClick={() => {
            if (performance.now() - born.current > 450) onClose();
          }}
          aria-hidden="true"
        />
      )}
      <div
        class={cx('jx-drawer', `is-${side}`)}
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal={side === 'bottom' ? true : undefined}
        aria-label={title}
      >
        {side === 'bottom' && (
          <div
            class="jx-grab"
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            aria-hidden="true"
          >
            <i />
          </div>
        )}
        <header class="jx-drawer-head">
          <div class="jx-drawer-title">{head ?? <h2>{title}</h2>}</div>
          <button
            type="button"
            class="btn btn-link btn-icon btn-sm"
            aria-label={t('ui.close')}
            title={t('ui.close')}
            onClick={onClose}
          >
            <JIcon name="close" />
          </button>
        </header>
        <div class="jx-drawer-body">{children}</div>
      </div>
    </>
  );
}
