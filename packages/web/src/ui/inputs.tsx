import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { Button } from './kit';
import { Icon, type IconName } from './icons';
import { cx } from '../utils/cx';

interface FieldBase {
  label: string;
  hint?: string;
  error?: string | null;
  ok?: boolean;
}
const note = (id: string, p: FieldBase) =>
  p.error ? (
    <span id={`${id}-m`} class="form-error" role="alert">
      <Icon name="alert" size={14} />
      {p.error}
    </span>
  ) : p.hint ? (
    <span id={`${id}-m`} class="form-hint">
      {p.hint}
    </span>
  ) : null;

/** A text field whose label floats above the value; it shows its focus, error and success states. */
export function TextField(
  p: FieldBase & {
    value: string;
    onInput: (v: string) => void;
    type?: 'text' | 'number' | 'url' | 'password';
    placeholder?: string;
    mono?: boolean;
    min?: number;
    max?: number;
    disabled?: boolean;
    autoComplete?: string;
    inputMode?: 'numeric' | 'text' | 'url';
    list?: string;
  },
) {
  const id = useId();
  return (
    <div class={cx('float-field', p.error && 'is-invalid', p.ok && !p.error && 'is-valid', p.mono && 'is-mono')}>
      <div class="float-box">
        <input
          id={id}
          class="form-control"
          type={(p.type ?? 'text') as 'text'}
          value={p.value}
          placeholder={p.placeholder ?? ' '}
          min={p.min}
          max={p.max}
          disabled={p.disabled}
          autocomplete={p.autoComplete ?? 'off'}
          spellcheck={false}
          inputMode={p.inputMode}
          aria-invalid={p.error ? true : undefined}
          aria-describedby={p.error || p.hint ? `${id}-m` : undefined}
          onInput={(e) => p.onInput((e.target as HTMLInputElement).value)}
        />
        <label for={id}>{p.label}</label>
        {p.ok && !p.error && (
          <span class="float-state" aria-hidden="true">
            <Icon name="check" size={16} />
          </span>
        )}
      </div>
      {note(id, p)}
    </div>
  );
}

export interface Option<T extends string> {
  value: T;
  label: string;
  hint?: string;
  icon?: IconName;
}

/** A select that opens its own menu: full keyboard support (arrows, Home, End, Enter, Escape, type to jump). */
export function SelectField<T extends string>(
  p: FieldBase & { value: T; options: Option<T>[]; onChange: (v: T) => void; disabled?: boolean },
) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState(0);
  const [place, setPlace] = useState<'' | 'is-up' | 'is-flow'>('');
  const box = useRef<HTMLDivElement>(null);
  const selected = Math.max(
    0,
    p.options.findIndex((o) => o.value === p.value),
  );
  const openMenu = () => {
    if (p.disabled) return;
    const r = box.current?.getBoundingClientRect();
    if (r) {
      /* A dialog or a drawer clips what leaves its body: when the menu fits neither below nor above, it takes its own room. */
      const clip = box.current?.closest('.overlay-body')?.getBoundingClientRect();
      const below = (clip?.bottom ?? window.innerHeight) - r.bottom;
      const above = r.top - (clip?.top ?? 0);
      const need = Math.min(280, p.options.length * 40 + 16);
      setPlace(below >= need ? '' : clip && above < need ? 'is-flow' : above > below ? 'is-up' : '');
    }
    setCur(selected);
    setOpen(true);
  };
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (e.target instanceof Node && !box.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  useEffect(() => {
    if (open) document.getElementById(`${id}-o${cur}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, cur]);
  const pick = (i: number) => {
    const o = p.options[i];
    if (o) p.onChange(o.value);
    setOpen(false);
    (box.current?.querySelector('button.select-btn') as HTMLElement | null)?.focus();
  };
  const key = (e: KeyboardEvent) => {
    const n = p.options.length;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        openMenu();
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCur((cur + 1) % n);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCur((cur - 1 + n) % n);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setCur(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setCur(n - 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pick(cur);
    } else if (e.key === 'Tab') setOpen(false);
    else if (e.key.length === 1) {
      const i = p.options.findIndex((o, k) => k > cur && o.label.toLowerCase().startsWith(e.key.toLowerCase()));
      const j = i >= 0 ? i : p.options.findIndex((o) => o.label.toLowerCase().startsWith(e.key.toLowerCase()));
      if (j >= 0) setCur(j);
    }
  };
  return (
    <div class={cx('float-field select-field', p.error && 'is-invalid', p.ok && !p.error && 'is-valid')} ref={box}>
      <div class="float-box">
        <button
          type="button"
          id={id}
          class="form-control select-btn"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={`${id}-l`}
          aria-labelledby={`${id}-lb ${id}`}
          aria-activedescendant={open ? `${id}-o${cur}` : undefined}
          disabled={p.disabled}
          onClick={() => (open ? setOpen(false) : openMenu())}
          onKeyDown={key}
        >
          <span class="select-value">
            {p.options[selected]?.icon && <Icon name={p.options[selected].icon} size={16} />}
            {p.options[selected]?.label}
          </span>
          <Icon name="sort" size={16} class="select-caret" />
        </button>
        <span id={`${id}-lb`} class="float-label is-up">
          {p.label}
        </span>
        {open && (
          <ul class={cx('dropdown-menu', place)} id={`${id}-l`} role="listbox" aria-labelledby={`${id}-lb`}>
            {p.options.map((o, i) => (
              <li
                key={o.value}
                id={`${id}-o${i}`}
                role="option"
                aria-selected={i === selected}
                class={cx('dropdown-item', i === cur && 'is-active', i === selected && 'is-selected')}
                onPointerMove={() => setCur(i)}
                onClick={() => pick(i)}
              >
                <span class={o.icon && 'opt-icon'}>
                  {o.icon && <Icon name={o.icon} size={16} />}
                  <span>
                    {o.label}
                    {o.hint && <small>{o.hint}</small>}
                  </span>
                </span>
                {i === selected && <Icon name="check" size={16} />}
              </li>
            ))}
          </ul>
        )}
      </div>
      {note(id, p)}
    </div>
  );
}

/** A search field with suggestions: type to filter, arrows to move, Enter to choose, a round button to clear. */
export function SearchBox(p: {
  label: string;
  value: string;
  onInput: (v: string) => void;
  suggestions?: string[];
  onPick?: (v: string) => void;
  clearLabel: string;
  emptyLabel?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState(-1);
  const box = useRef<HTMLDivElement>(null);
  const list = (p.suggestions ?? []).slice(0, 8);
  useEffect(() => {
    const away = (e: Event) => {
      if (e.target instanceof Node && !box.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, []);
  const choose = (v: string) => {
    p.onInput(v);
    p.onPick?.(v);
    setOpen(false);
    setCur(-1);
  };
  return (
    <div class="search-box" ref={box}>
      <Icon name="search" size={16} class="search-icon" />
      <input
        id={id}
        class="form-control"
        type="search"
        role="combobox"
        list={undefined}
        aria-expanded={open && list.length > 0}
        aria-controls={`${id}-l`}
        aria-autocomplete="list"
        aria-activedescendant={cur >= 0 ? `${id}-o${cur}` : undefined}
        aria-label={p.label}
        placeholder={p.label}
        value={p.value}
        autocomplete="off"
        onInput={(e) => {
          p.onInput((e.target as HTMLInputElement).value);
          setOpen(true);
          setCur(-1);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setCur((cur + 1) % Math.max(1, list.length));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setCur((cur - 1 + list.length) % Math.max(1, list.length));
          } else if (e.key === 'Enter' && cur >= 0 && list[cur]) {
            e.preventDefault();
            choose(list[cur] as string);
          } else if (e.key === 'Escape') {
            // Only when its list is shown: otherwise Escape is for the dialog around it.
            if (open && list.length > 0 && p.value) {
              e.stopPropagation();
              setOpen(false);
            } else if (p.value) p.onInput('');
          }
        }}
      />
      {p.value && (
        <Button
          round
          size="sm"
          variant="link"
          icon="close"
          label={p.clearLabel}
          onClick={() => {
            p.onInput('');
            setCur(-1);
          }}
          class="search-clear"
        />
      )}
      {open && list.length > 0 && p.value && (
        <ul class="dropdown-menu" id={`${id}-l`} role="listbox" aria-label={p.label}>
          {list.map((s, i) => (
            <li
              key={s}
              id={`${id}-o${i}`}
              role="option"
              aria-selected={i === cur}
              class={cx('dropdown-item', i === cur && 'is-active')}
              onPointerMove={() => setCur(i)}
              onClick={() => choose(s)}
            >
              {s}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Section({ title, hint, children }: { title: string; hint?: string; children: ComponentChildren }) {
  return (
    <fieldset class="form-section">
      <legend>{title}</legend>
      {hint && <p class="muted">{hint}</p>}
      <div class="form-grid">{children}</div>
    </fieldset>
  );
}
