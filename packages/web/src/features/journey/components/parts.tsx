import type { ComponentChildren } from 'preact';
import { useId, useRef, useState } from 'preact/hooks';
import { useApp } from '../../../app/ctx';
import { Button } from '../../../ui/kit';
import type { TableData } from '../lib/a11y.types';
import { JIcon } from './icons';
import { linePath, areaPath } from '../lib/path';
import type { Pt } from '../lib/path.types';
import { cx } from '../../../utils/cx';
import type { ReadRow } from './parts.types';

/** The colour of the n-th series: a token of the module, so a theme (or dark mode) changes it. */
export const seriesColor = (i: number): string => `var(--jx-c${(i % 8) + 1})`;
export const OTHER_COLOR = 'var(--jx-other)';

/* ---------- legend ---------- */
export interface LegendItem {
  key: string;
  name: string;
  color: string;
  dash?: boolean;
  note?: string;
}

/** The legend is a row of switches: a click shows or hides a series, a double click, Shift+click or a long press shows only that one (and brings all back when it is already alone). */
export function Legend({
  items,
  hidden,
  onToggle,
  onIsolate,
  label,
}: {
  items: LegendItem[];
  hidden: ReadonlySet<string>;
  onToggle: (k: string) => void;
  onIsolate: (k: string) => void;
  label: string;
}) {
  const { t } = useApp();
  const press = useRef<{ k: string; id: number } | null>(null);
  const long = useRef(false);
  return (
    <ul class="jx-legend" role="group" aria-label={label}>
      {items.map((it) => {
        const off = hidden.has(it.key);
        return (
          <li key={it.key}>
            <button
              type="button"
              class="jx-legend-item"
              aria-pressed={!off}
              title={t('jx.legend.hint')}
              onPointerDown={(e) => {
                if (e.pointerType === 'touch') {
                  long.current = false;
                  press.current = {
                    k: it.key,
                    id: window.setTimeout(() => {
                      long.current = true;
                      onIsolate(it.key);
                    }, 520),
                  };
                }
              }}
              onPointerUp={() => {
                if (press.current) {
                  clearTimeout(press.current.id);
                  press.current = null;
                }
              }}
              onPointerLeave={() => {
                if (press.current) {
                  clearTimeout(press.current.id);
                  press.current = null;
                }
              }}
              onClick={(e) => {
                if (long.current) {
                  long.current = false;
                  return;
                }
                if (e.shiftKey || e.altKey) onIsolate(it.key);
                else onToggle(it.key);
              }}
              onDblClick={() => onIsolate(it.key)}
            >
              <i class={cx('jx-swatch', it.dash && 'is-dash')} style={{ '--c': it.color }} aria-hidden="true" />
              <span class="jx-legend-name">{it.name}</span>
              {it.note && <span class="jx-legend-note">{it.note}</span>}
              <span class="sr">{off ? t('jx.legend.off') : t('jx.legend.on')}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Hidden series after clicking a legend item: toggles, isolates, and never hides all of them. */
export const toggleHidden = (hidden: ReadonlySet<string>, key: string, all: string[]): Set<string> => {
  const n = new Set(hidden);
  if (n.has(key)) n.delete(key);
  else if (all.filter((k) => !n.has(k)).length > 1) n.add(key);
  return n;
};
export const isolateHidden = (hidden: ReadonlySet<string>, key: string, all: string[]): Set<string> => {
  const alone = all.every((k) => (k === key ? !hidden.has(k) : hidden.has(k)));
  return alone ? new Set() : new Set(all.filter((k) => k !== key));
};

/** The reading of a chart: fixed above the plot, so it never covers the data and never jumps. It shows the point under the cursor, the pinned one, or a hint. */
export function Readout({
  title,
  rows,
  idle,
  pinned,
  onClear,
  reserve = 3,
  width = 600,
}: {
  title?: string;
  rows?: ReadRow[];
  idle: string;
  pinned?: boolean;
  onClear?: () => void;
  reserve?: number;
  width?: number;
}) {
  const { t } = useApp();
  return (
    <div
      class={cx('jx-readout', pinned && 'is-pinned', !title && 'is-idle')}
      data-region="readout"
      style={{
        '--rd-lines': Math.ceil((reserve + 1) / Math.max(1, Math.floor((width - 24) / (width < 520 ? 130 : 190)))),
      }}
    >
      {title ? (
        <>
          <b class="jx-rd-title">
            {pinned && <JIcon name="pin" size={13} />}
            {title}
          </b>
          <ul class="jx-rd-rows">
            {(rows ?? []).map((r) => (
              <li key={r.name} class={cx(r.strong && 'is-strong')}>
                {r.color && (
                  <i class={cx('jx-swatch', r.dash && 'is-dash')} style={{ '--c': r.color }} aria-hidden="true" />
                )}
                <span class="jx-rd-name">{r.name}</span>
                <b class="jx-rd-val">{r.value}</b>
                {r.sub && <small class={cx('jx-rd-sub', r.tone && `is-${r.tone}`)}>{r.sub}</small>}
              </li>
            ))}
          </ul>
          {pinned && onClear && (
            <Button
              round
              size="sm"
              variant="link"
              icon="close"
              label={t('jx.read.unpin')}
              onClick={onClear}
              class="jx-rd-clear"
            />
          )}
        </>
      ) : (
        <span class="jx-rd-idle">{idle}</span>
      )}
    </div>
  );
}

/** A round icon button with a label for screen readers and a tooltip. */
export function IconBtn({
  label,
  onClick,
  on,
  children,
  disabled,
  class: c,
}: {
  label: string;
  onClick: () => void;
  on?: boolean;
  children: ComponentChildren;
  disabled?: boolean;
  class?: string;
}) {
  return (
    <button
      type="button"
      class={cx('btn btn-link btn-icon btn-sm jx-tool', on && 'is-on', c)}
      aria-label={label}
      title={label}
      aria-pressed={on === undefined ? undefined : on}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/* ---------- card ---------- */
/** A card of the explorer with its title, tools, and a switch that shows the same data as a table. */
export function ChartCard({
  title,
  sub,
  tools,
  table,
  children,
  class: c,
  id,
  footer,
}: {
  title: string;
  sub?: string;
  tools?: ComponentChildren;
  table?: TableData;
  children: ComponentChildren;
  class?: string;
  id?: string;
  footer?: ComponentChildren;
}) {
  const { t } = useApp();
  const [asTable, setAsTable] = useState(false);
  const hid = useId();
  return (
    <section class={cx('card jx-card', c)} id={id} aria-labelledby={hid}>
      <header class="jx-card-head">
        <div class="jx-card-titles">
          <h2 id={hid} class="jx-card-title">
            {title}
          </h2>
          {sub && <p class="jx-card-sub">{sub}</p>}
        </div>
        <div class="jx-tools">
          {tools}
          {table && (
            <IconBtn
              label={asTable ? t('jx.table.hide') : t('jx.table.show')}
              on={asTable}
              onClick={() => setAsTable(!asTable)}
            >
              <JIcon name={asTable ? 'chart' : 'table'} />
            </IconBtn>
          )}
        </div>
      </header>
      <div class="jx-card-body">{asTable && table ? <DataTable data={table} label={title} /> : children}</div>
      {footer}
    </section>
  );
}

export function DataTable({ data, label }: { data: TableData; label: string }) {
  return (
    <div class="jx-table" tabIndex={0} role="region" aria-label={label}>
      <table class="table">
        <thead>
          <tr>
            {data.head.map((h, i) => (
              <th key={i} scope="col" class={cx(i > 0 && 'text-end')}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) =>
                j === 0 ? (
                  <th key={j} scope="row">
                    {c}
                  </th>
                ) : (
                  <td key={j} class="text-end">
                    {c}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- small marks ---------- */
/** A change as text: its sign and size, or `same` when there is none (also when it rounds to 0 %). */
export function changeText(
  from: number,
  to: number,
  nf: Intl.NumberFormat,
  same: string,
): { text: string; dir: 'up' | 'down' | 'flat' } {
  const abs = to - from;
  const pct = from === 0 ? null : Math.round((abs / from) * 100);
  const size = pct !== null ? Math.abs(pct) : Math.abs(abs);
  if (size === 0) return { text: same, dir: 'flat' };
  return { text: `${abs > 0 ? '+' : '−'}${nf.format(size)}${pct !== null ? ' %' : ''}`, dir: abs > 0 ? 'up' : 'down' };
}

/** A change; green when it goes up and red when it goes down (reversed with `invert`, for things where less is better). */
export function Delta({ from, to, nf, invert }: { from: number; to: number; nf: Intl.NumberFormat; invert?: boolean }) {
  const { t } = useApp();
  const { text, dir } = changeText(from, to, nf, t('jx.same'));
  const good = dir === 'flat' ? '' : (dir === 'up') !== !!invert ? 'is-good' : 'is-bad';
  return <span class={cx('jx-delta', good)}>{text}</span>;
}

/** A tiny line with a soft area under it. No axes, no interaction: it only shows the shape. */
export function Spark({
  values,
  color = 'var(--jx-c1)',
  w = 112,
  h = 34,
  label,
}: {
  values: (number | null)[];
  color?: string;
  w?: number;
  h?: number;
  label?: string;
}) {
  const id = useId();
  const nums = values.filter((v): v is number => v !== null);
  if (nums.length < 2) return <svg class="jx-spark" width={w} height={h} role="img" aria-label={label} />;
  const lo = Math.min(...nums);
  const hi = Math.max(...nums);
  const span = hi - lo || 1;
  const pad = 3;
  const pts: (Pt | null)[] = values.map((v, i) =>
    v === null
      ? null
      : ([pad + (i / (values.length - 1)) * (w - pad * 2), h - pad - ((v - lo) / span) * (h - pad * 2)] as Pt),
  );
  const last = [...pts].reverse().find((p): p is Pt => p !== null) as Pt;
  return (
    <svg
      class="jx-spark"
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color={color} stop-opacity=".32" />
          <stop offset="1" stop-color={color} stop-opacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath(pts, h, 'monotone')} fill={`url(#${id})`} />
      <path
        d={linePath(pts, 'monotone')}
        fill="none"
        stroke={color}
        stroke-width="1.75"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <circle cx={last[0]} cy={last[1]} r="2.6" fill={color} />
    </svg>
  );
}

/** A segmented choice made of buttons (44 px high on touch screens). */
export function Seg<T extends string>({
  label,
  value,
  options,
  onChange,
  small,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; title?: string }[];
  onChange: (v: T) => void;
  small?: boolean;
}) {
  return (
    <div class={cx('btn-group jx-seg', small && 'is-small')} role="group" aria-label={label}>
      {options.map((o) => (
        <button
          type="button"
          key={o.value}
          class="btn btn-outline btn-sm"
          aria-pressed={o.value === value}
          title={o.title}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
