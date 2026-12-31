import type { ComponentChildren } from 'preact';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Icon } from './icons';
import { fold } from '../utils/text';

export interface ComboOption {
  value: string;
  label: string;
  group?: string;
}

/**
 * A choice out of many, with a search and groups: a button that opens a list under it (above it, or in the flow, where a dialog
 * would cut it). With `values` several can be chosen and the list stays open.
 */
export function Combo({
  label,
  options,
  value,
  values,
  onPick,
  searchLabel,
  emptyLabel,
  children,
}: {
  label: string;
  options: ComboOption[];
  value?: string;
  values?: readonly string[];
  onPick: (v: string) => void;
  searchLabel: string;
  emptyLabel: string;
  children: ComponentChildren;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [cur, setCur] = useState(0);
  const [place, setPlace] = useState<'' | 'is-up' | 'is-flow'>('');
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const many = values !== undefined;
  const shown = options.filter((o) => fold(`${o.label} ${o.group ?? ''}`).includes(fold(q.trim())));
  const chosen = (v: string) => (many ? values.includes(v) : v === value);
  const openList = () => {
    const r = box.current?.getBoundingClientRect();
    if (r) {
      const clip = box.current?.closest('.ed-scroll')?.getBoundingClientRect();
      const below = (clip?.bottom ?? window.innerHeight) - r.bottom;
      const above = r.top - (clip?.top ?? 0);
      setPlace(below >= 300 ? '' : above >= 300 ? 'is-up' : 'is-flow');
    }
    setQ('');
    setCur(
      Math.max(
        0,
        options.findIndex((o) => chosen(o.value)),
      ),
    );
    setOpen(true);
  };
  const close = (back = true) => {
    setOpen(false);
    if (back) box.current?.querySelector<HTMLElement>('.combo-btn')?.focus();
  };
  useLayoutEffect(() => {
    if (open) input.current?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (e.target instanceof Node && !box.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const list = document.getElementById(`${id}-l`);
    const el = document.getElementById(`${id}-o${cur}`);
    if (!list || !el) return;
    const e = el.getBoundingClientRect();
    const l = list.getBoundingClientRect();
    if (e.top < l.top) list.scrollTop -= l.top - e.top;
    else if (e.bottom > l.bottom) list.scrollTop += e.bottom - l.bottom;
    if (place === 'is-flow') box.current?.querySelector('.combo-pop')?.scrollIntoView({ block: 'nearest' });
  }, [open, cur, place]);
  const pick = (v: string) => {
    onPick(v);
    if (!many) close();
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCur(Math.min(shown.length - 1, cur + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCur(Math.max(0, cur - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const o = shown[cur];
      if (o) pick(o.value);
    } else if (e.key === 'Tab') setOpen(false);
  };
  return (
    <div class="combo" ref={box}>
      <button
        type="button"
        class="form-control combo-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={() => (open ? close() : openList())}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault();
            openList();
          }
        }}
      >
        <span class="combo-value">{children}</span>
        <Icon name="sort" size={16} />
      </button>
      {open && (
        <div class={`combo-pop ${place}`}>
          <input
            ref={input}
            class="form-control combo-search"
            type="search"
            list={undefined}
            role="combobox"
            aria-expanded="true"
            aria-controls={`${id}-l`}
            aria-activedescendant={shown[cur] ? `${id}-o${cur}` : undefined}
            aria-label={searchLabel}
            placeholder={searchLabel}
            value={q}
            autocomplete="off"
            onInput={(e) => {
              setQ((e.target as HTMLInputElement).value);
              setCur(0);
            }}
            onKeyDown={key}
          />
          <ul
            class="combo-list"
            id={`${id}-l`}
            onPointerDown={(e) => e.preventDefault()}
            role="listbox"
            aria-label={label}
            aria-multiselectable={many || undefined}
          >
            {shown.map((o, i) => (
              <li key={o.value} role="presentation">
                {o.group && shown[i - 1]?.group !== o.group && (
                  <div class="combo-group" role="presentation">
                    {o.group}
                  </div>
                )}
                <div
                  id={`${id}-o${i}`}
                  role="option"
                  aria-selected={chosen(o.value)}
                  class={`dropdown-item${i === cur ? ' is-active' : ''}${chosen(o.value) ? ' is-selected' : ''}`}
                  onPointerMove={() => setCur(i)}
                  onClick={() => pick(o.value)}
                >
                  <span>{o.label}</span>
                  {chosen(o.value) && <Icon name="check" size={16} />}
                </div>
              </li>
            ))}
            {!shown.length && <li class="combo-none muted">{emptyLabel}</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
