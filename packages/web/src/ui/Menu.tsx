import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Icon, type IconName } from './icons';
import { useInside } from './inside';

export interface MenuItem {
  value: string;
  label: string;
  hint?: string;
  lang?: string;
}

interface Props {
  /** What the menu is for («Language»): read by screen readers together with the current value. */
  label: string;
  value: string;
  items: MenuItem[];
  onChange: (value: string) => void;
  icon?: IconName;
  /** Short text beside the icon (the language code). Without it the button is only an icon. */
  text?: string;
  align?: 'start' | 'end';
}

/** A button that opens a floating menu of choices (radio items). Full keyboard: arrows, Home, End, letters, Enter, Space, Escape, Tab. Focus goes into the menu and comes back. */
export function Menu({ label, value, items, onChange, icon, text, align = 'end' }: Props) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const at = useRef(0);
  const current = Math.max(
    0,
    items.findIndex((i) => i.value === value),
  );
  const typed = useRef({ s: '', t: 0 });
  useInside(root, '.menu-pop', open);

  const focusItem = (i: number) => {
    const n = items.length;
    at.current = (i + n) % n;
    root.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]')[at.current]?.focus();
  };
  const show = (i: number) => {
    at.current = i;
    setOpen(true);
  };
  const close = (back = true) => {
    setOpen(false);
    if (back) btn.current?.focus();
  };

  useLayoutEffect(() => {
    if (open) focusItem(at.current);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (e.target instanceof Node && !root.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('focusin', away);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('focusin', away);
    };
  }, [open]);

  const onButtonKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      show(e.key === 'ArrowDown' ? current : items.length - 1);
    }
  };
  const onMenuKey = (e: KeyboardEvent) => {
    const k = e.key;
    if (k === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (k === 'Tab') setOpen(false);
    else if (k === 'ArrowDown') {
      e.preventDefault();
      focusItem(at.current + 1);
    } else if (k === 'ArrowUp') {
      e.preventDefault();
      focusItem(at.current - 1);
    } else if (k === 'Home') {
      e.preventDefault();
      focusItem(0);
    } else if (k === 'End') {
      e.preventDefault();
      focusItem(items.length - 1);
    } else if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && k !== ' ') {
      const now = Date.now();
      const ty = typed.current;
      ty.s = now - ty.t < 700 ? ty.s + k.toLowerCase() : k.toLowerCase();
      ty.t = now;
      const from = at.current + (ty.s.length === 1 ? 1 : 0);
      const order = [...items.keys()].map((n) => (from + n) % items.length);
      const hit = order.find((n) => (items[n] as MenuItem).label.toLowerCase().startsWith(ty.s));
      if (hit !== undefined) focusItem(hit);
    }
  };
  const pick = (v: string) => {
    onChange(v);
    close();
  };
  const cur = items[current];

  return (
    <div class={`menu${open ? ' is-open' : ''}`} ref={root}>
      <button
        type="button"
        ref={btn}
        id={id}
        class="menu-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `${id}-m` : undefined}
        // The text shown is part of the name: who speaks to the page says what is read on the button.
        aria-label={[cur ? `${label}: ${cur.label}` : label, text && `(${text})`].filter(Boolean).join(' ')}
        onClick={() => (open ? setOpen(false) : show(current))}
        onKeyDown={onButtonKey}
      >
        {icon && <Icon name={icon} size={17} />}
        {text && <span class="menu-text">{text}</span>}
        <Icon name="chevron" size={14} class="menu-caret" />
      </button>
      {open && (
        <div class={`menu-pop menu-${align}`} id={`${id}-m`} role="menu" aria-labelledby={id} onKeyDown={onMenuKey}>
          {items.map((it, i) => (
            <button
              type="button"
              key={it.value}
              role="menuitemradio"
              aria-checked={it.value === value}
              tabIndex={-1}
              class="menu-item"
              lang={it.lang}
              onFocus={() => {
                at.current = i;
              }}
              onClick={() => pick(it.value)}
            >
              <span class="menu-item-label">{it.label}</span>
              {it.hint && (
                <span class="menu-hint" aria-hidden="true">
                  {it.hint}
                </span>
              )}
              {it.value === value && <Icon name="check" size={16} class="menu-check" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
