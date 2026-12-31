import type { ComponentChildren } from 'preact';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Button } from './kit';
import { Icon, type IconName } from './icons';
import { useInside } from './inside';
import { cx } from '../utils/cx';

/** Whether the last thing done on the page was with the keyboard: only then does what a dialog focuses show its ring. */
let keyed = false;
if (typeof document !== 'undefined') {
  document.addEventListener(
    'keydown',
    (e) => {
      if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) keyed = true;
    },
    true,
  );
  document.addEventListener(
    'pointerdown',
    () => {
      keyed = false;
    },
    true,
  );
}

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Keeps the keyboard inside `box`, moves focus in when it opens and gives it back to what opened it. */
function useDialogFocus(
  box: { current: HTMLElement | null },
  onClose: () => void,
  initial?: { current: HTMLElement | null },
) {
  const latest = useRef(onClose);
  latest.current = onClose;
  // Before the dialog is painted: with an effect run afterwards, a key pressed right away (Tab, Escape) still reached the page behind.
  useLayoutEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const el = box.current;
    document.documentElement.classList.add('has-overlay');
    // Escape also works when the focus was lost (a button that disappeared): it closes the overlay on top, once.
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const all = document.querySelectorAll('.overlay');
      if (all[all.length - 1] === el?.closest('.overlay')) {
        e.preventDefault();
        latest.current();
      }
    };
    document.addEventListener('keydown', esc);
    // On a phone the virtual keyboard covers the lower half: the field that takes the focus is brought into view once the keyboard is up.
    const reveal = (e: FocusEvent) => {
      const t = e.target;
      if (
        !(t instanceof HTMLElement) ||
        !t.matches('input:not([type=checkbox]):not([type=radio]),textarea,select') ||
        !window.matchMedia('(pointer:coarse)').matches
      )
        return;
      window.setTimeout(() => {
        if (document.activeElement === t) t.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }, 300);
    };
    el?.addEventListener('focusin', reveal);
    const first =
      initial?.current ??
      el?.querySelector<HTMLElement>('[data-autofocus]') ??
      el?.querySelector<HTMLElement>('.overlay-body')?.querySelector<HTMLElement>(FOCUSABLE) ??
      el;
    // A field keeps its ring: it says where the typing goes.
    if (first && !keyed && !first.matches('input:not([type=checkbox]):not([type=radio]):not([type=file]),textarea')) {
      first.dataset.quiet = '';
      const loud = () => {
        delete first.dataset.quiet;
        first.removeEventListener('blur', loud);
        document.removeEventListener('keydown', loud, true);
      };
      first.addEventListener('blur', loud);
      document.addEventListener('keydown', loud, true);
    }
    first?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('keydown', esc);
      el?.removeEventListener('focusin', reveal);
      document.documentElement.classList.remove('has-overlay');
      if (before && document.contains(before)) before.focus({ preventScroll: true });
    };
  }, []);
  return (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key !== 'Tab' || !box.current) return;
    const list = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (x) => x.offsetParent !== null || x === document.activeElement,
    );
    if (!list.length) {
      e.preventDefault();
      return;
    }
    const first = list[0] as HTMLElement;
    const last = list[list.length - 1] as HTMLElement;
    const a = document.activeElement;
    if (e.shiftKey && (a === first || a === box.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && a === last) {
      e.preventDefault();
      first.focus();
    }
  };
}

interface OverlayProps {
  title: string;
  onClose: () => void;
  closeLabel: string;
  children: ComponentChildren;
  footer?: ComponentChildren;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  lede?: ComponentChildren;
  icon?: IconName;
  /** A step indicator or similar, shown above the title. */ eyebrow?: ComponentChildren;
  dismissible?: boolean;
}

/** A dialog: it traps the focus, closes with Escape and with the shadow around it, and has a title for screen readers. */
export function Modal({
  title,
  onClose,
  closeLabel,
  children,
  footer,
  size = 'md',
  lede,
  icon,
  eyebrow,
  dismissible = true,
}: OverlayProps) {
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const key = useDialogFocus(box, onClose);
  return (
    <div
      class="overlay"
      onPointerDown={(e) => {
        if (dismissible && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        class={cx('modal', `modal-${size}`)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-t`}
        aria-describedby={lede ? `${id}-d` : undefined}
        ref={box}
        tabIndex={-1}
        onKeyDown={key}
      >
        <header class="overlay-head">
          {icon && (
            <span class="overlay-icon" aria-hidden="true">
              <Icon name={icon} size={20} />
            </span>
          )}
          <div class="overlay-titles">
            {eyebrow && <div class="eyebrow">{eyebrow}</div>}
            <h2 id={`${id}-t`}>{title}</h2>
            {lede && (
              <p id={`${id}-d`} class="muted">
                {lede}
              </p>
            )}
          </div>
          <Button round variant="link" icon="close" label={closeLabel} onClick={onClose} class="overlay-close" />
        </header>
        <div class="overlay-body">{children}</div>
        {footer && <footer class="overlay-foot">{footer}</footer>}
      </div>
    </div>
  );
}

/** A panel that slides in from the side (from the bottom on narrow screens). */
export function Drawer({
  title,
  onClose,
  closeLabel,
  children,
  footer,
  eyebrow,
  lede,
  wide,
  media,
  meta,
  focusClose,
  class: cls,
}: Omit<OverlayProps, 'size' | 'icon'> & {
  wide?: boolean;
  /** A picture beside the title, and what goes under it. */ media?: ComponentChildren;
  meta?: ComponentChildren;
  /** The focus starts on the cross instead of the first control of the body. */ focusClose?: boolean;
  class?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const key = useDialogFocus(box, onClose);
  return (
    <div
      class="overlay is-drawer"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        class={cx('drawer', wide && 'is-wide', cls)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-t`}
        ref={box}
        tabIndex={-1}
        onKeyDown={key}
      >
        <header class="overlay-head">
          {media}
          <div class="overlay-titles">
            {eyebrow && <div class="eyebrow">{eyebrow}</div>}
            <h2 id={`${id}-t`}>{title}</h2>
            {lede && <p class="muted">{lede}</p>}
            {meta}
          </div>
          <Button
            round
            variant="link"
            icon="close"
            label={closeLabel}
            onClick={onClose}
            class="overlay-close"
            data-autofocus={focusClose || undefined}
          />
        </header>
        <div class="overlay-body">{children}</div>
        {footer && <footer class="overlay-foot">{footer}</footer>}
      </div>
    </div>
  );
}

/** A question that needs a yes or a no. The safe answer has the focus. */
export function Confirm({
  title,
  children,
  confirm,
  cancel,
  onConfirm,
  onCancel,
  danger,
  busy,
}: {
  title: string;
  children?: ComponentChildren;
  confirm: string;
  cancel: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
  busy?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const safe = useRef<HTMLButtonElement>(null);
  const key = useDialogFocus(box, onCancel, safe);
  return (
    <div
      class="overlay is-confirm"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        class="modal modal-sm"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-t`}
        aria-describedby={`${id}-d`}
        ref={box}
        tabIndex={-1}
        onKeyDown={key}
      >
        <header class="overlay-head">
          <span class={cx('overlay-icon', danger && 'is-danger')} aria-hidden="true">
            <Icon name="alert" size={20} />
          </span>
          <div class="overlay-titles">
            <h2 id={`${id}-t`}>{title}</h2>
          </div>
        </header>
        <div class="overlay-body" id={`${id}-d`}>
          {children}
        </div>
        <footer class="overlay-foot">
          <button type="button" ref={safe} class="btn btn-outline" onClick={onCancel}>
            {cancel}
          </button>
          <Button variant={danger ? 'danger' : 'primary'} busy={busy} onClick={onConfirm}>
            {confirm}
          </Button>
        </footer>
      </div>
    </div>
  );
}

export interface MenuItem {
  id: string;
  label: string;
  icon?: IconName;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
}
/** A button that opens a short list of actions. Arrow keys move, Enter chooses, Escape closes and gives the focus back. */
export function Menu({
  label,
  items,
  icon = 'sliders',
  align = 'end',
  text,
  variant = 'link',
}: {
  label: string;
  items: MenuItem[];
  icon?: IconName;
  align?: 'start' | 'end';
  text?: string;
  variant?: 'link' | 'outline';
}) {
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  useInside(box, '.menu-list', open);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (e.target instanceof Node && !box.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  useLayoutEffect(() => {
    if (open) box.current?.querySelectorAll<HTMLElement>('[role=menuitem]')[cur]?.focus();
  }, [open, cur]);
  const close = (back = true) => {
    setOpen(false);
    if (back) (box.current?.querySelector('button[aria-haspopup]') as HTMLElement | null)?.focus();
  };
  const enabled = items.map((x, i) => (x.disabled ? -1 : i)).filter((i) => i >= 0);
  const move = (d: number) =>
    setCur(enabled[(Math.max(0, enabled.indexOf(cur)) + d + enabled.length) % enabled.length] ?? 0);
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      close();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      move(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      move(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setCur(enabled[0] ?? 0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setCur(enabled[enabled.length - 1] ?? 0);
    } else if (e.key === 'Tab') close(false);
  };
  return (
    <div class="menu" ref={box} onKeyDown={key}>
      <button
        type="button"
        class={cx('btn', `btn-${variant}`, !text && 'btn-icon')}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={text ? undefined : label}
        onClick={() => {
          setCur(enabled[0] ?? 0);
          setOpen(!open);
        }}
      >
        <Icon name={icon} />
        {text}
      </button>
      {open && (
        <ul
          class={cx('dropdown-menu menu-list', align === 'start' && 'is-start')}
          id={id}
          role="menu"
          aria-label={label}
        >
          {items.map((it, i) => (
            <li key={it.id} role="none">
              <button
                type="button"
                role="menuitem"
                tabIndex={i === cur ? 0 : -1}
                disabled={it.disabled}
                class={cx('dropdown-item', it.danger && 'is-danger')}
                onClick={() => {
                  close();
                  it.onSelect();
                }}
                onPointerMove={() => !it.disabled && setCur(i)}
              >
                {it.icon && <Icon name={it.icon} size={16} />}
                <span>{it.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
