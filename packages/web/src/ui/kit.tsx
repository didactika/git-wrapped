import type { ComponentChildren, HTMLAttributes, JSX } from 'preact';
import { useEffect, useId, useMemo, useRef, useState } from 'preact/hooks';
import { Icon, type IconName } from './icons';
import { cx } from '../utils/cx';

type Variant = 'primary' | 'outline' | 'link' | 'danger' | 'success' | 'light';
interface BtnProps {
  variant?: Variant;
  size?: 'sm' | 'lg';
  icon?: IconName;
  round?: boolean;
  label?: string;
  class?: string;
  busy?: boolean;
}

const btnClass = (p: BtnProps) =>
  cx(
    'btn',
    `btn-${p.variant ?? 'outline'}`,
    p.size && `btn-${p.size}`,
    p.round && 'btn-icon',
    p.busy && 'is-busy',
    p.class,
  );

/** A solid primary button is used once per area; row actions are round icon buttons with a label for screen readers. */
export function Button(p: BtnProps & Omit<JSX.IntrinsicElements['button'], 'size' | 'ref'>) {
  const { variant, size, icon, round, label, class: c, busy, children, ...rest } = p;
  return (
    <button
      type="button"
      {...rest}
      class={btnClass(p)}
      aria-label={round ? label : undefined}
      aria-busy={busy || undefined}
      disabled={rest.disabled || busy}
    >
      {busy ? <span class="spinner" aria-hidden="true" /> : icon && <Icon name={icon} />}
      {!round && children}
    </button>
  );
}

export function LinkButton(
  p: BtnProps & Omit<JSX.IntrinsicElements['a'], 'size' | 'ref' | 'role'> & { href: string; external?: boolean },
) {
  const { variant, size, icon, round, label, class: c, busy, external, children, ...rest } = p;
  return (
    <a
      {...rest}
      class={btnClass(p)}
      aria-label={round ? label : undefined}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {icon && <Icon name={icon} />}
      {!round && children}
    </a>
  );
}

export function Badge({
  children,
  tone = 'secondary',
}: {
  children: ComponentChildren;
  tone?: 'secondary' | 'primary' | 'success' | 'warning' | 'info' | 'danger';
}) {
  return <span class={`badge badge-${tone}`}>{children}</span>;
}

/** One choice among several, shown as chips. Years, filters. */
export function ChipGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div class="chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          type="button"
          key={o.value}
          class="chip"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Several chips that toggle on and off. */
export function ChipToggles({
  label,
  values,
  options,
  onToggle,
}: {
  label: string;
  values: ReadonlySet<string>;
  options: { value: string; label: string }[];
  onToggle: (v: string) => void;
}) {
  return (
    <div class="chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          type="button"
          key={o.value}
          class="chip"
          aria-pressed={values.has(o.value)}
          onClick={() => onToggle(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Joined buttons for switching between two or three views (roles). */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; icon?: IconName }[];
  onChange: (v: T) => void;
}) {
  return (
    <div class="btn-group" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          type="button"
          key={o.value}
          class="btn btn-outline"
          aria-pressed={o.value === value}
          title={o.icon ? o.label : undefined}
          onClick={() => onChange(o.value)}
        >
          {o.icon && <Icon name={o.icon} />}
          <span class={o.icon ? 'seg-label' : undefined}>{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon?: IconName;
}
/** Plain-text tabs: the open one in the primary colour with a line under it. Arrow keys move between them. */
export function Tabs<T extends string>({
  label,
  items,
  value,
  onSelect,
  idPrefix,
}: {
  label: string;
  items: TabItem<T>[];
  value: T;
  onSelect: (id: T) => void;
  idPrefix: string;
}) {
  const onKey = (e: KeyboardEvent, i: number) => {
    const d =
      e.key === 'ArrowRight'
        ? 1
        : e.key === 'ArrowLeft'
          ? -1
          : e.key === 'Home'
            ? -i
            : e.key === 'End'
              ? items.length
              : 0;
    if (!d) return;
    e.preventDefault();
    const n = items[Math.max(0, Math.min(items.length - 1, i + d))];
    if (n) {
      onSelect(n.id);
      requestAnimationFrame(() => document.getElementById(`${idPrefix}-tab-${n.id}`)?.focus());
    }
  };
  return (
    <div class="nav-tabs" role="tablist" aria-label={label}>
      {items.map((it, i) => (
        <button
          type="button"
          role="tab"
          key={it.id}
          id={`${idPrefix}-tab-${it.id}`}
          class="nav-link"
          aria-selected={it.id === value}
          aria-controls={`${idPrefix}-panel`}
          tabIndex={it.id === value ? 0 : -1}
          onClick={() => onSelect(it.id)}
          onKeyDown={(e) => onKey(e, i)}
        >
          {it.icon && <Icon name={it.icon} />}
          {it.label}
        </button>
      ))}
    </div>
  );
}
export const tabPanelProps = (prefix: string, id: string) => ({
  role: 'tabpanel' as const,
  id: `${prefix}-panel`,
  'aria-labelledby': `${prefix}-tab-${id}`,
  tabIndex: -1,
});

export function Card({
  title,
  actions,
  children,
  class: c,
  ...rest
}: { title?: ComponentChildren; actions?: ComponentChildren; children?: ComponentChildren; class?: string } & Omit<
  HTMLAttributes<HTMLElement>,
  'title'
>) {
  return (
    <section {...rest} class={cx('card', c)}>
      {(title || actions) && (
        <header class="card-header">
          <h2 class="card-title">{title}</h2>
          {actions && <div class="card-actions">{actions}</div>}
        </header>
      )}
      <div class="card-body">{children}</div>
    </section>
  );
}

export function Alert({
  tone = 'info',
  title,
  children,
  actions,
}: {
  tone?: 'info' | 'warning' | 'danger' | 'success';
  title?: string;
  children?: ComponentChildren;
  actions?: ComponentChildren;
}) {
  return (
    <div class={`alert alert-${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <Icon name={tone === 'success' ? 'check' : tone === 'info' ? 'info' : 'alert'} size={20} />
      <div class="alert-body">
        {title && <strong class="alert-title">{title}</strong>}
        {children && <div>{children}</div>}
        {actions && <div class="alert-actions">{actions}</div>}
      </div>
    </div>
  );
}

export function StatTile({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: ComponentChildren;
  hint?: ComponentChildren;
  tone?: 'up' | 'down';
}) {
  return (
    <div class="stat-tile">
      <span class="eyebrow">{label}</span>
      <b class="stat-value">{value}</b>
      {hint && <span class={cx('stat-hint', tone && `is-${tone}`)}>{hint}</span>}
    </div>
  );
}

export function Skeleton({ lines = 3, height, class: c }: { lines?: number; height?: string; class?: string }) {
  return (
    <div class={cx('skeleton', c)} role="status" aria-busy="true" aria-live="polite">
      {height ? (
        <span class="placeholder" data-h={height} />
      ) : (
        Array.from({ length: lines }, (_, i) => (
          <span key={i} class={cx('placeholder', i === lines - 1 && 'is-short')} />
        ))
      )}
    </div>
  );
}

export function EmptyState({
  icon = 'info',
  title,
  children,
  actions,
}: {
  icon?: IconName;
  title: string;
  children?: ComponentChildren;
  actions?: ComponentChildren;
}) {
  return (
    <div class="empty-state">
      <span class="empty-icon">
        <Icon name={icon} size={28} />
      </span>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {actions && <div class="empty-actions">{actions}</div>}
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: (id: string) => ComponentChildren;
}) {
  const id = useId();
  return (
    <div class="field">
      <label class="form-label" for={id}>
        {label}
      </label>
      {children(id)}
      {hint && <span class="form-hint">{hint}</span>}
    </div>
  );
}

export function Switch({
  label,
  checked,
  onChange,
  disabled,
  title,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  /** Why it is disabled. */ title?: string;
}) {
  return (
    <label class="switch" title={title}>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange((e.target as HTMLInputElement).checked)}
      />
      <span class="switch-track" aria-hidden="true" />
      <span>{label}</span>
    </label>
  );
}

/** A detail panel inside the page: a side column on wide screens and a bottom sheet on narrow ones. It takes focus when it opens and closes with Escape. */
export function Sheet({
  title,
  onClose,
  onPrev,
  onNext,
  closeLabel,
  prevLabel,
  nextLabel,
  children,
  position,
}: {
  title: string;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  closeLabel: string;
  prevLabel: string;
  nextLabel: string;
  children: ComponentChildren;
  position?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: false });
  }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[role=listbox]')) onClose();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <aside class="sheet" ref={ref} tabIndex={-1} aria-label={title}>
      <header class="sheet-head">
        <Button variant="link" size="sm" icon="back" onClick={onClose}>
          {closeLabel}
        </Button>
        <span class="sheet-nav">
          {position && <span class="muted">{position}</span>}
          <Button round variant="link" icon="back" label={prevLabel} disabled={!onPrev} onClick={onPrev} />
          <Button round variant="link" icon="next" label={nextLabel} disabled={!onNext} onClick={onNext} />
        </span>
      </header>
      <h3 class="sheet-title">{title}</h3>
      <div class="sheet-body">{children}</div>
    </aside>
  );
}

export interface Column<R> {
  key: string;
  label: string;
  render: (r: R) => ComponentChildren;
  sort?: (a: R, b: R) => number;
  align?: 'end';
  hideNarrow?: boolean;
  title?: (r: R) => string;
}

export function pageSizes(n: number): (number | 'all')[] {
  if (n <= 12) return ['all'];
  if (n <= 24) return [12, 'all'];
  if (n <= 48) return [12, 24, 'all'];
  if (n <= 96) return [12, 24, 48, 'all'];
  return [12, 24, 48, 96, 'all'];
}

/** A list in a box of one height that scrolls inside, with a sticky head and a pager under it. */
export function Table<R>({
  columns,
  rows,
  rowKey,
  label,
  empty,
  t,
}: {
  columns: Column<R>[];
  rows: R[];
  rowKey: (r: R) => string;
  label: string;
  empty: ComponentChildren;
  t: (k: string, v?: Record<string, string | number>) => string;
}) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [size, setSize] = useState<number | 'all'>(12);
  const [page, setPage] = useState(0);
  const sorted = useMemo(() => {
    const c = columns.find((x) => x.key === sort?.key);
    return c?.sort && sort ? [...rows].sort((a, b) => (c.sort as (a: R, b: R) => number)(a, b) * sort.dir) : rows;
  }, [rows, sort, columns]);
  const sizes = pageSizes(rows.length);
  const eff = sizes.includes(size) ? size : 'all';
  const per = eff === 'all' ? Math.max(1, sorted.length) : eff;
  const pages = Math.max(1, Math.ceil(sorted.length / per));
  const cur = Math.min(page, pages - 1);
  const slice = sorted.slice(cur * per, cur * per + per);
  useEffect(() => setPage(0), [rows.length]);
  if (!rows.length) return <div class="tablewrap is-empty">{empty}</div>;
  const from = cur * per + 1;
  const to = Math.min(sorted.length, cur * per + per);
  return (
    <div class="table-box">
      <div class="tablewrap" data-region="tablewrap" tabIndex={0} role="region" aria-label={label}>
        <table class="table">
          <thead>
            <tr>
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  class={cx(c.align === 'end' && 'text-end', c.hideNarrow && 'hide-narrow')}
                  aria-sort={
                    sort?.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : c.sort ? 'none' : undefined
                  }
                >
                  {c.sort ? (
                    <button
                      type="button"
                      class="th-sort"
                      onClick={() =>
                        setSort(
                          sort?.key === c.key
                            ? sort.dir === 1
                              ? { key: c.key, dir: -1 }
                              : null
                            : { key: c.key, dir: 1 },
                        )
                      }
                    >
                      {c.label}
                      <Icon name="sort" size={14} />
                    </button>
                  ) : (
                    c.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slice.map((r) => (
              <tr key={rowKey(r)}>
                {columns.map((c) => (
                  <td
                    key={c.key}
                    class={cx(c.align === 'end' && 'text-end', c.hideNarrow && 'hide-narrow')}
                    title={c.title?.(r)}
                  >
                    {c.render(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div class="pager">
        <label class="pager-size">
          <span>{t('table.rows')}</span>
          <select
            class="form-select"
            value={String(eff)}
            onChange={(e) => {
              const v = (e.target as HTMLSelectElement).value;
              setSize(v === 'all' ? 'all' : Number(v));
              setPage(0);
            }}
          >
            {sizes.map((s) => (
              <option key={s} value={String(s)}>
                {s === 'all' ? t('table.all') : s}
              </option>
            ))}
          </select>
        </label>
        <span class="pager-range">{t('table.range', { from, to, total: sorted.length })}</span>
        <Button
          round
          variant="link"
          icon="back"
          label={t('table.prev')}
          disabled={cur === 0}
          onClick={() => setPage(cur - 1)}
        />
        <Button
          round
          variant="link"
          icon="next"
          label={t('table.next')}
          disabled={cur >= pages - 1}
          onClick={() => setPage(cur + 1)}
        />
      </div>
    </div>
  );
}
