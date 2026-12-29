import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { addTokens, tokenBreak } from '../../admin/tokens';
import { Button } from '../../ui/kit';
import { Icon, type IconName } from '../../ui/icons';
import { useMounted } from '../../ui/hooks';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export function PageHead({ title, lede, actions, eyebrow }: { title: string; lede?: ComponentChildren; actions?: ComponentChildren; eyebrow?: string }) {
  return (
    <header class="adm-head">
      <div class="adm-head-text">{eyebrow && <p class="eyebrow">{eyebrow}</p>}<h1 tabIndex={-1} data-page-title>{title}</h1>{lede && <p class="lede">{lede}</p>}</div>
      {actions && <div class="adm-head-actions">{actions}</div>}
    </header>
  );
}

/** Copies a text and says so for a moment. */
export function CopyButton({ text, label, done, size }: { text: string; label: string; done: string; size?: 'sm' }) {
  const [ok, setOk] = useState(false);
  return <Button variant="outline" size={size} icon={ok ? 'check' : 'copy'} onClick={async () => { try { await navigator.clipboard.writeText(text); setOk(true); window.setTimeout(() => setOk(false), 2000); } catch { /* the text stays selectable */ } }}>{ok ? done : label}</Button>;
}

/** One choice among a few, each one with a short explanation: real radio buttons drawn as cards. */
export function RadioCards<T extends string>({ label, value, options, onChange, cols }: { label: string; value: T; options: { value: T; label: string; hint?: string; icon?: IconName; badge?: string }[]; onChange: (v: T) => void; cols?: 2 | 3 }) {
  const name = useId();
  return (
    <fieldset class={cx('radio-cards', cols === 3 && 'is-3')}>
      <legend class="sr">{label}</legend>
      {options.map((o) => (
        <label key={o.value} class={cx('radio-card', o.value === value && 'is-on')}>
          <input type="radio" name={name} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} />
          {o.icon && <span class="radio-icon" aria-hidden="true"><Icon name={o.icon} size={18} /></span>}
          <span class="radio-text"><b>{o.label}</b>{o.hint && <small>{o.hint}</small>}</span>
          {o.badge && <span class="badge badge-primary">{o.badge}</span>}
          <span class="radio-dot" aria-hidden="true" />
        </label>
      ))}
    </fieldset>
  );
}

/**
 * A list of short texts that are typed and removed one by one: Enter adds, Backspace in the empty field removes the last one, and a
 * pasted list adds them all. Leaving the field adds what is still written. What is not valid stays in the field with the reason.
 */
export function TokenInput({ label, values, onChange, placeholder, hint, removeLabel, validate, error, spaces = true, onText }: { error?: string | null; label: string; values: string[]; onChange: (v: string[]) => void; placeholder?: string; hint?: string; removeLabel: (v: string) => string; validate?: (v: string) => string | null; /** Off for values that may hold spaces. */ spaces?: boolean; /** What is written and not yet added. */ onText?: (text: string) => void }) {
  const id = useId(); const [text, setText] = useState(''); const [bad, setBad] = useState<string | null>(null);
  const write = (v: string, why: string | null = null) => { setText(v); setBad(why); onText?.(v); };
  const add = (raw: string) => {
    const next = addTokens(raw, values, spaces, validate);
    if (next.values.length > values.length) onChange(next.values);
    write(next.rejected.join(', '), next.reason);
  };
  const paste = (e: ClipboardEvent) => {
    const clip = e.clipboardData?.getData('text') ?? '';
    if (!tokenBreak(spaces).test(clip.trim())) return;
    e.preventDefault();
    const box = e.target as HTMLInputElement;
    add(`${text.slice(0, box.selectionStart ?? text.length)}${clip}${text.slice(box.selectionEnd ?? text.length)}`);
  };
  const problem = bad ?? error;
  return (
    <div class="field">
      <label class="form-label" for={id}>{label}</label>
      <div class="form-control" data-region="tokens" onClick={(e) => { if (e.target === e.currentTarget) document.getElementById(id)?.focus(); }}>
        {values.map((v) => <span key={v} class="badge badge-secondary"><code title={v}>{v}</code><button type="button" class="btn btn-link btn-icon btn-sm" aria-label={removeLabel(v)} onClick={() => { onChange(values.filter((x) => x !== v)); document.getElementById(id)?.focus(); }}><Icon name="close" size={12} /></button></span>)}
        <input id={id} value={text} placeholder={values.length ? '' : placeholder} autocomplete="off" autocapitalize="off" spellcheck={false} enterkeyhint="enter" aria-describedby={problem || hint ? `${id}-h` : undefined} aria-invalid={problem ? true : undefined}
          onInput={(e) => { const v = (e.target as HTMLInputElement).value; if (v.endsWith(',')) add(v); else write(v); }}
          onPaste={paste}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!e.isComposing) add(text); } else if (e.key === 'Backspace' && !text && values.length) onChange(values.slice(0, -1)); }}
          onBlur={() => text.trim() && add(text)} />
      </div>
      {problem ? <span id={`${id}-h`} class="form-error" role="alert"><Icon name="alert" size={14} />{problem}</span> : hint && <span id={`${id}-h`} class="form-hint">{hint}</span>}
    </div>
  );
}

export interface FilterOption { value: string; label: string; count?: number; icon?: IconName }
/** A filter shaped like a select: a button that opens a short list. With `multi` several values can be on; once one is chosen the button says so and clears it with its cross. */
export function FilterMenu({ label, options, value, onChange, multi, allLabel, clearLabel }: { label: string; options: FilterOption[]; value: ReadonlySet<string> | string; onChange: (v: any) => void; multi?: boolean; allLabel: string; clearLabel: string }) {
  const [open, setOpen] = useState(false); const box = useRef<HTMLDivElement>(null); const id = useId();
  const sel = multi ? (value as ReadonlySet<string>) : new Set(value && value !== 'any' && value !== '' ? [value as string] : []);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (e.target instanceof Node && !box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', away); return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  const shown = sel.size === 0 ? label : sel.size === 1 ? (options.find((o) => sel.has(o.value))?.label ?? label) : `${label} · ${sel.size}`;
  const pick = (v: string) => { if (multi) { const n = new Set(sel); if (n.has(v)) n.delete(v); else n.add(v); onChange(n); } else { onChange(v); setOpen(false); (box.current?.querySelector('button.filter-btn') as HTMLElement | null)?.focus(); } };
  return (
    <div class="filter" ref={box} onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); (box.current?.querySelector('button.filter-btn') as HTMLElement | null)?.focus(); } }}>
      <button type="button" class={cx('form-select filter-btn', sel.size > 0 && 'is-set')} aria-haspopup="true" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>{shown}</button>
      {sel.size > 0 && <button type="button" class="filter-clear" aria-label={clearLabel} onClick={() => onChange(multi ? new Set() : 'any')}><Icon name="close" size={14} /></button>}
      {open && (
        <div class="dropdown-menu filter-list" id={id} role="group" aria-label={label}>
          {!multi && <label class="dropdown-item"><span>{allLabel}</span><input type="radio" name={id} checked={sel.size === 0} onChange={() => { onChange('any'); setOpen(false); }} /></label>}
          {options.map((o) => (
            <label key={o.value} class="dropdown-item">
              <span class="filter-option">{o.icon && <Icon name={o.icon} size={14} />}<span>{o.label}{o.count !== undefined && <small class="muted"> {o.count}</small>}</span></span>
              <input type={multi ? 'checkbox' : 'radio'} name={id} checked={sel.has(o.value)} onChange={() => pick(o.value)} />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

export function Stepper({ steps, current, label }: { steps: string[]; current: number; label: string }) {
  return (
    <ol class="stepper" aria-label={label}>
      {steps.map((s, i) => <li key={s} class={cx(i === current && 'is-current', i < current && 'is-done')} aria-current={i === current ? 'step' : undefined}><span class="step-dot" aria-hidden="true">{i < current ? <Icon name="check" size={12} /> : i + 1}</span><span class="step-name">{s}</span></li>)}
    </ol>
  );
}

/* ----- charts: plain SVG that follows the colours of the theme ----- */

/** A tiny line with an area under it, for a row or a card. It is decoration: the numbers are always written next to it. */
export function Sparkline({ values, width = 96, height = 28 }: { values: readonly number[]; width?: number; height?: number }) {
  const max = Math.max(1, ...values); const n = values.length;
  if (n < 2) return null;
  const pts = values.map((v, i) => [(i / (n - 1)) * width, height - 2 - (v / max) * (height - 4)] as const);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  return <svg class="mini-spark" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false"><path class="mini-area" d={`${line}L${width} ${height}L0 ${height}Z`} /><path class="mini-line" d={line} /></svg>;
}

/** The commits of each month as an area. Pointer or arrow keys read one month at a time. */
export function AreaChart({ data, label, format, monthLabel }: { data: { month: string; commits: number }[]; label: string; format: (n: number) => string; monthLabel: (m: string) => string }) {
  const on = useMounted(); const box = useRef<SVGSVGElement>(null); const [W, setW] = useState(640); const [at, setAt] = useState<number | null>(null);
  useEffect(() => { const el = box.current; if (!el || !('ResizeObserver' in window)) return; const ro = new ResizeObserver(() => setW(Math.max(240, Math.round(el.clientWidth)))); ro.observe(el); return () => ro.disconnect(); }, []);
  const H = 190; const pad = { l: 8, r: 8, t: 12, b: 24 }; const n = data.length;
  const max = Math.max(1, ...data.map((d) => d.commits)); const cw = W - pad.l - pad.r; const ch = H - pad.t - pad.b;
  const x = (i: number) => pad.l + (n < 2 ? cw / 2 : (i / (n - 1)) * cw); const y = (v: number) => pad.t + ch - (v / max) * ch;
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d.commits).toFixed(1)}`).join('');
  const cur = at ?? n - 1; const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(W / 64))));
  const move = (e: PointerEvent) => { const r = (e.currentTarget as SVGElement).getBoundingClientRect(); setAt(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left - pad.l) / Math.max(1, cw)) * (n - 1))))); };
  if (!n) return null;
  return (
    <figure class="area">
      <figcaption class="area-read" aria-live="polite"><b>{format(data[cur]?.commits ?? 0)}</b><span class="muted">{monthLabel(data[cur]?.month ?? '')}</span></figcaption>
      <svg ref={box} class="area-svg" viewBox={`0 0 ${W} ${H}`} style={{ height: `${H}px` }} role="img" aria-label={label} tabIndex={0} focusable="true"
        onPointerMove={move} onPointerLeave={() => setAt(null)} onKeyDown={(e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); setAt(Math.max(0, cur - 1)); } else if (e.key === 'ArrowRight') { e.preventDefault(); setAt(Math.min(n - 1, cur + 1)); } else if (e.key === 'Home') { e.preventDefault(); setAt(0); } else if (e.key === 'End') { e.preventDefault(); setAt(n - 1); } }} onBlur={() => setAt(null)}>
        {[0, 0.5, 1].map((f) => <line key={f} class="area-grid" x1={pad.l} x2={W - pad.r} y1={pad.t + ch * f} y2={pad.t + ch * f} />)}
        <g style={{ opacity: on ? 1 : 0 }} class="area-fade"><path class="area-fill" d={`${line}L${x(n - 1)} ${pad.t + ch}L${x(0)} ${pad.t + ch}Z`} /><path class="area-line" d={line} /></g>
        {data.map((d, i) => (i % every === 0 ? <text key={d.month} class="chart-label" x={x(i)} y={H - 6} text-anchor={i === 0 ? 'start' : 'middle'}>{monthLabel(d.month)}</text> : null))}
        <line class="area-cursor" x1={x(cur)} x2={x(cur)} y1={pad.t} y2={pad.t + ch} /><circle class="area-dot" cx={x(cur)} cy={y(data[cur]?.commits ?? 0)} r="4.5" />
      </svg>
    </figure>
  );
}

/** Years by months, the shade says how much happened. Every cell is readable by screen readers. */
export function Heatmap({ years, cells, max, months, format, label }: { years: string[]; cells: Record<string, number[]>; max: number; months: string[]; format: (n: number) => string; label: string }) {
  return (
    <div class="heat" role="table" aria-label={label}>
      <div class="heat-row heat-head" role="row"><span role="columnheader" class="heat-year" /> {months.map((m) => <span key={m} role="columnheader" class="heat-m">{m}</span>)}</div>
      {years.map((y) => (
        <div key={y} class="heat-row" role="row">
          <b role="rowheader" class="heat-year">{y}</b>
          {(cells[y] ?? []).map((v, i) => <span key={i} role="cell" class={cx('heat-cell', v === 0 && 'is-zero')} style={{ '--v': String(max ? Math.max(0.08, v / max) : 0) }} title={`${months[i]} ${y}: ${format(v)}`} aria-label={`${months[i]} ${y}: ${format(v)}`}>{v ? format(v) : ''}</span>)}
        </div>
      ))}
    </div>
  );
}

/** Horizontal bars with a name and a number. */
export function HBars({ rows, label }: { rows: { key: string; name: string; value: number; text: string; hint?: string }[]; label: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value)); const on = useMounted();
  return (
    <ol class="hbars" aria-label={label}>
      {rows.map((r, i) => (
        <li key={r.key}>
          <span class="hbar-name" title={r.name}>{r.name}</span><b class="hbar-val">{r.text}</b>
          <span class="hbar-track" aria-hidden="true"><span class="hbar-fill" style={{ width: on ? `${Math.max(2, (r.value / max) * 100)}%` : '0%', transitionDelay: `${i * 40}ms` }} /></span>
          {r.hint && <span class="hbar-hint muted">{r.hint}</span>}
        </li>
      ))}
    </ol>
  );
}

/** One bar split in parts, with a legend that says what each one is. */
export function SplitBar({ parts, label }: { parts: { key: string; value: number; name: ComponentChildren; tone: 'success' | 'secondary' | 'info' }[]; label: string }) {
  const total = Math.max(1, parts.reduce((a, p) => a + p.value, 0));
  return (
    <div class="split">
      <div class="split-bar" role="img" aria-label={label}>{parts.filter((p) => p.value).map((p) => <span key={p.key} class={`split-${p.tone}`} style={{ flexGrow: p.value / total }} />)}</div>
      <ul class="split-legend">{parts.map((p) => <li key={p.key}>{p.name}<b>{p.value}</b></li>)}</ul>
    </div>
  );
}
