import { useEffect, useId, useMemo, useRef, useState } from 'preact/hooks';
import { useApp } from '../../../app/ctx';
import { keyStep, speak } from '../lib/a11y';
import { useFrame, useSize } from '../lib/hooks';
import { Legend, Readout, isolateHidden, toggleHidden } from './parts';
import type { ReadRow } from './parts.types';
import { cx } from '../../../utils/cx';
import { areaPath, bandPath, linePath, stack } from '../lib/path';
import type { Curve, Pt, StackOffset } from '../lib/path.types';
import { linear, niceTicks } from '../lib/scale';
import { useEntrance, useTweenedMap } from '../lib/tween';
import type { Cat, CatPin, CatSeries } from './CatChart.types';

export type CatMode = 'bars' | 'stack' | 'lines' | 'areas' | 'stream';
export interface Note {
  cat: number;
  series: string;
  text: string;
}

export interface CatChartProps {
  label: string;
  cats: Cat[];
  series: CatSeries[];
  mode: CatMode;
  /** For 'stack' and 'stream': 'expand' makes every category add up to 100 %; 'silhouette' centres a stream. */
  offset?: StackOffset;
  h?: number;
  fmt: (n: number) => string;
  axisFmt?: (n: number) => string;
  pin?: CatPin | null;
  onPin?: (p: CatPin | null) => void;
  idle: string;
  summary?: string;
  /** A little text under a row of the reading, for example the change from the previous category. */
  rowSub?: (cat: number, s: CatSeries) => { sub: string; tone?: 'up' | 'down' } | null;
  total?: boolean;
  legend?: boolean;
  legendLabel?: string;
  sort?: boolean;
  curve?: Curve;
  edge?: boolean;
  labels?: boolean;
  tint?: (cat: number) => boolean;
  notes?: Note[];
  yUnit?: string;
  /** Bars may go below zero: they point down and are coloured by their sign. */
  diverge?: boolean;
}

const PAD = { t: 10, r: 10, b: 26 };

/** One chart for every chart of categories: bars, stacked bars, lines, areas and streams. It brings the reading above the plot, a cursor, the legend, the keyboard and touch. */
export function CatChart(p: CatChartProps) {
  const { t } = useApp();
  const [box, size] = useSize<HTMLDivElement>();
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [hv, setHv] = useState<number | null>(null);
  const [fs, setFs] = useState<string | null>(null);
  const [live, setLive] = useState('');
  const uid = useId();
  const helpId = `${uid}-h`;
  const touch = useRef<{ x: number; y: number; t0: number; moved: boolean } | null>(null);
  const H = p.h ?? 220;
  const keys = p.series.map((s) => s.key);
  useEffect(() => {
    setHidden((h) => {
      const n = new Set([...h].filter((k) => keys.includes(k)));
      return n.size === h.size ? h : n;
    });
  }, [keys.join('|')]);

  const vis = useMemo(() => p.series.filter((s) => !hidden.has(s.key)), [p.series, hidden]);
  const N = p.cats.length;
  const target = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of p.series)
      s.values.forEach((v, i) => {
        if (v !== null) m.set(`${s.key}|${(p.cats[i] as Cat).key}`, v);
      });
    return m;
  }, [p.series, p.cats]);
  const shown = useTweenedMap(target);
  const ent = useEntrance(`${p.mode}${p.offset ?? ''}${p.cats.length}`);
  const val = (s: CatSeries, i: number): number | null => {
    if (s.values[i] === null || s.values[i] === undefined) return null;
    return (shown.get(`${s.key}|${(p.cats[i] as Cat).key}`) ?? 0) * ent;
  };

  const W = size.w;
  const stacked = p.mode === 'stack' || p.mode === 'stream';
  const offset: StackOffset = p.offset ?? 'zero';
  // The value domain follows the data that is on show, not the one that is animating, so the axis does not wobble.
  const dom = useMemo(() => {
    if (!stacked) {
      let m = 0;
      let lo = 0;
      for (const s of vis)
        for (const v of s.values)
          if (v !== null) {
            if (v > m) m = v;
            if (v < lo) lo = v;
          }
      return niceTicks(lo, m, 4);
    }
    if (offset === 'expand') return { ticks: [0, 0.25, 0.5, 0.75, 1], min: 0, max: 1, step: 0.25 };
    let m = 0;
    for (let i = 0; i < N; i++)
      m = Math.max(
        m,
        vis.reduce((a, s) => a + (s.values[i] ?? 0), 0),
      );
    return offset === 'silhouette'
      ? { ticks: [], min: (-m / 2) * 1.04, max: (m / 2) * 1.04, step: 1 }
      : niceTicks(0, m, 4);
  }, [vis, stacked, offset, N]);
  const axis = (n: number) => (stacked && offset === 'expand' ? `${Math.round(n * 100)} %` : (p.axisFmt ?? p.fmt)(n));
  const padL =
    offset === 'silhouette' && stacked
      ? 10
      : Math.max(28, Math.max(...dom.ticks.map((v) => axis(v).length), 1) * 6.4 + 12);
  const plotW = Math.max(10, W - padL - PAD.r);
  const plotH = Math.max(10, H - PAD.t - PAD.b);
  const bw = plotW / Math.max(1, N);
  const edge = p.edge ?? p.mode === 'stream';
  const xc = (i: number): number => (edge && N > 1 ? padL + (i / (N - 1)) * plotW : padL + (i + 0.5) * bw);
  const y = linear(dom.min, dom.max, PAD.t + plotH, PAD.t);
  // The axis takes the new data at once while the shapes are still on their way from the old one, which may have been many times
  // larger: what is drawn never leaves the domain, so it never leaves the plot.
  const inside = (v: number): number => y(Math.max(dom.min, Math.min(dom.max, v)));
  const catAt = (px: number): number => {
    if (N <= 1) return 0;
    const r = edge ? ((px - padL) / plotW) * (N - 1) : (px - padL) / bw - 0.5;
    return Math.max(0, Math.min(N - 1, Math.round(r)));
  };

  // Layout of the shapes.
  const stackPos = useMemo(() => {
    if (!stacked) return null;
    const m = stack(
      vis.map((s, si) =>
        p.cats.map((_, i) => {
          const v = s.values[i];
          return v === null ? 0 : (val(s, i) ?? 0);
        }),
      ),
      offset,
    );
    return m;
  }, [vis, shown, ent, offset, stacked]);

  const active = hv ?? p.pin?.cat ?? null;
  const focusSeries = fs ?? p.pin?.series ?? null;

  const rowsAt = (i: number): ReadRow[] => {
    let rows = vis.map((s) => ({ s, v: s.values[i] ?? null })).filter((r) => r.v !== null) as {
      s: CatSeries;
      v: number;
    }[];
    if (p.sort !== false && vis.length > 2) rows = [...rows].sort((a, b) => b.v - a.v);
    const out: ReadRow[] = rows.map(({ s, v }) => {
      const sub = p.rowSub?.(i, s);
      return {
        name: s.name,
        value: p.fmt(v),
        color: s.color,
        dash: s.dash,
        sub: sub?.sub,
        tone: sub?.tone,
        strong: s.key === focusSeries,
      };
    });
    if (p.total && rows.length > 1)
      out.push({ name: t('jx.total'), value: p.fmt(rows.reduce((a, r) => a + r.v, 0)), strong: true });
    return out;
  };

  const say = (i: number) =>
    setLive(
      speak(
        (p.cats[i] as Cat).long,
        rowsAt(i).map((r) => ({ name: r.name, text: r.value })),
      ),
    );
  const locate = (e: PointerEvent): { i: number; s: string | null } => {
    const r = (box.current as HTMLDivElement).getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    const i = catAt(px);
    let s: string | null = null;
    if (p.mode === 'bars' && vis.length > 1) {
      const inner = bw * 0.78;
      const x0 = padL + i * bw + (bw - inner) / 2;
      s = (vis[Math.max(0, Math.min(vis.length - 1, Math.floor(((px - x0) / inner) * vis.length)))] as CatSeries).key;
    } else if (p.mode === 'bars' && vis.length === 1) s = (vis[0] as CatSeries).key;
    else if (stacked && stackPos) {
      const v = y.invert(py);
      const k = stackPos.findIndex((col) => {
        const [a, b] = col[i] as [number, number];
        return v >= a && v <= b;
      });
      s = k >= 0 ? (vis[k] as CatSeries).key : null;
    } else {
      let best = Infinity;
      for (const sr of vis) {
        const v = sr.values[i];
        if (v === null || v === undefined) continue;
        const d = Math.abs(y(v) - py);
        if (d < best) {
          best = d;
          s = sr.key;
        }
      }
    }
    if (p.mode === 'stack' && s === null && vis.length === 1) s = (vis[0] as CatSeries).key;
    return { i, s };
  };
  const move = useFrame((e: PointerEvent) => {
    const { i, s } = locate(e);
    setHv(i);
    setFs(s);
  });
  const togglePin = (i: number, s: string | null) => {
    if (!p.onPin) return;
    if (p.pin && p.pin.cat === i && p.pin.series === s) p.onPin(null);
    else {
      p.onPin({ cat: i, series: s });
      say(i);
    }
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (hv !== null || p.pin) {
        e.preventDefault();
        setHv(null);
        setFs(null);
        p.onPin?.(null);
      }
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && active !== null) {
      e.preventDefault();
      togglePin(active, focusSeries);
      return;
    }
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && vis.length > 1 && p.mode !== 'bars') {
      e.preventDefault();
      const k = vis.findIndex((s) => s.key === focusSeries);
      const n = (k + (e.key === 'ArrowDown' ? 1 : -1) + vis.length * 2) % vis.length;
      setFs((vis[k < 0 ? 0 : n] as CatSeries).key);
      return;
    }
    const n = keyStep(e.key, active ?? -1, N, Math.max(2, Math.round(N / 6)));
    if (n !== null) {
      e.preventDefault();
      setHv(n);
      say(n);
    }
  };

  const pd = {
    onPointerMove: (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        const s = touch.current;
        if (s && (Math.abs(e.clientX - s.x) > 8 || Math.abs(e.clientY - s.y) > 8)) s.moved = true;
      }
      move(e);
    },
    onPointerDown: (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        touch.current = { x: e.clientX, y: e.clientY, t0: performance.now(), moved: false };
        const { i, s } = locate(e);
        setHv(i);
        setFs(s);
      }
    },
    onPointerUp: (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      const s = touch.current;
      touch.current = null;
      const { i, s: sr } = locate(e);
      if (s && !s.moved && performance.now() - s.t0 < 600) togglePin(i, sr);
      else say(i);
    },
    onPointerLeave: (e: PointerEvent) => {
      if (e.pointerType !== 'touch') {
        setHv(null);
        setFs(null);
      }
    },
    onClick: (e: MouseEvent) => {
      if (
        (e as PointerEvent).pointerType === 'touch' ||
        (e as unknown as { sourceCapabilities?: { firesTouchEvents?: boolean } }).sourceCapabilities?.firesTouchEvents
      )
        return;
      const { i, s } = locate(e as unknown as PointerEvent);
      togglePin(i, s);
    },
  };

  const dimmed = (k: string) => focusSeries !== null && hv !== null && focusSeries !== k;
  const every = Math.max(
    1,
    Math.ceil(
      (Math.max(...p.cats.map((c) => c.label.length), 1) * 6.4 + 14) /
        Math.max(1, edge && N > 1 ? plotW / (N - 1) : bw),
    ),
  );
  const hasData = vis.length > 0 && N > 0;

  const shapes = () => {
    if (!hasData || W === 0) return null;
    const base = y(0);
    if (p.mode === 'bars') {
      const inner = bw * (vis.length > 1 ? 0.8 : 0.66);
      const each = inner / vis.length;
      return vis.map((s, si) =>
        p.cats.map((c, i) => {
          const v = val(s, i);
          if (v === null) return null;
          const x0 = padL + i * bw + (bw - inner) / 2 + si * each;
          const w = Math.max(1, each - (vis.length > 1 ? 1.5 : 0));
          const yy = inside(v);
          const hh = Math.abs(base - yy);
          const r = Math.min(4, w / 2, hh);
          const d =
            yy <= base
              ? `M${x0},${base}V${yy + r}Q${x0},${yy} ${x0 + r},${yy}H${x0 + w - r}Q${x0 + w},${yy} ${x0 + w},${yy + r}V${base}Z`
              : `M${x0},${base}V${yy - r}Q${x0},${yy} ${x0 + r},${yy}H${x0 + w - r}Q${x0 + w},${yy} ${x0 + w},${yy - r}V${base}Z`;
          const color = p.diverge ? (v < 0 ? 'var(--jx-down)' : 'var(--jx-up)') : s.color;
          return (
            <path
              key={`${s.key}${c.key}`}
              d={d}
              class={cx('jx-bar', dimmed(s.key) && 'is-dim', active === i && 'is-on')}
              style={{ '--c': color }}
            />
          );
        }),
      );
    }
    if (p.mode === 'stack' && stackPos) {
      return vis.map((s, si) =>
        p.cats.map((c, i) => {
          const [a, b] = (stackPos[si] as [number, number][])[i] as [number, number];
          if (b - a <= 0) return null;
          const inner = bw * 0.66;
          const x0 = padL + i * bw + (bw - inner) / 2;
          const top = !vis
            .slice(si + 1)
            .some(
              (o) =>
                (stackPos[vis.indexOf(o)] as [number, number][])[i]![1] -
                  (stackPos[vis.indexOf(o)] as [number, number][])[i]![0] >
                0,
            );
          const yy = inside(b);
          const ya = inside(a);
          const hh = ya - yy;
          const r = top ? Math.min(4, inner / 2, hh) : 0;
          const d = `M${x0},${ya}V${yy + r}${r ? `Q${x0},${yy} ${x0 + r},${yy}H${x0 + inner - r}Q${x0 + inner},${yy} ${x0 + inner},${yy + r}` : `H${x0 + inner}`}V${ya}Z`;
          return (
            <path
              key={`${s.key}${c.key}`}
              d={d}
              class={cx('jx-bar is-stack', dimmed(s.key) && 'is-dim', active === i && 'is-on')}
              style={{ '--c': s.color }}
            />
          );
        }),
      );
    }
    if (p.mode === 'stream' && stackPos) {
      return vis.map((s, si) => {
        const col = stackPos[si] as [number, number][];
        const top: Pt[] = col.map((c, i) => [xc(i), inside(c[1])]);
        const bot: Pt[] = col.map((c, i) => [xc(i), inside(c[0])]);
        return (
          <path
            key={s.key}
            d={bandPath(top, bot, p.curve ?? 'monotone')}
            class={cx('jx-area', dimmed(s.key) && 'is-dim', focusSeries === s.key && 'is-focus')}
            style={{ '--c': s.color }}
          />
        );
      });
    }
    // lines and areas
    return vis.map((s, si) => {
      const pts: (Pt | null)[] = p.cats.map((_, i) => {
        const v = val(s, i);
        return v === null ? null : ([xc(i), inside(v)] as Pt);
      });
      return (
        <g key={s.key} class={cx('jx-line', dimmed(s.key) && 'is-dim')} style={{ '--c': s.color }}>
          {p.mode === 'areas' && si === 0 && (
            <path
              d={areaPath(pts, base, p.curve ?? 'monotone')}
              class="jx-area-fill"
              style={{ fill: `url(#${uid}-g${si})` }}
            />
          )}
          <path d={linePath(pts, p.curve ?? 'monotone')} class={cx('jx-stroke', s.dash && 'is-dash')} />
          {N <= 14 &&
            pts.map((q, i) => q && <circle key={i} cx={q[0]} cy={q[1]} r={active === i ? 4.5 : 2.5} class="jx-dot" />)}
        </g>
      );
    });
  };

  const tintRuns: [number, number][] = [];
  if (p.tint)
    for (let i = 0; i < N; i++)
      if (p.tint(i)) {
        const l = tintRuns[tintRuns.length - 1];
        if (l && l[1] === i - 1) l[1] = i;
        else tintRuns.push([i, i]);
      }
  const barLabels = p.labels && p.mode === 'bars' && vis.length === 1 && bw > 30 && hasData ? vis[0] : null;
  const cursor = active !== null && hasData ? active : null;
  const readTitle = cursor !== null ? (p.cats[cursor] as Cat).long : undefined;
  const dot = (k: string, i: number): number | null => {
    const v = (vis.find((s) => s.key === k) as CatSeries | undefined)?.values[i];
    return v === null || v === undefined ? null : y(v);
  };
  const noteEls = hasData
    ? (p.notes ?? [])
        .filter((n) => !hidden.has(n.series))
        .map((n) => {
          const yy =
            stacked && stackPos
              ? y(((stackPos[vis.findIndex((s) => s.key === n.series)] ?? [])[n.cat] ?? [0, 0])[1])
              : dot(n.series, n.cat);
          if (yy === null || Number.isNaN(yy)) return null;
          const x = xc(n.cat);
          const left = x < padL + 60;
          const right = x > W - 70;
          return (
            <g key={`${n.series}${n.cat}`} class="jx-note">
              <circle cx={x} cy={yy} r="4" class="jx-note-ring" />
              <text
                x={x}
                y={Math.max(PAD.t + 9, yy - 10)}
                text-anchor={left ? 'start' : right ? 'end' : 'middle'}
                class="jx-note-text"
              >
                {n.text}
              </text>
            </g>
          );
        })
    : null;

  return (
    <div class="jx-chart">
      <Readout
        title={readTitle}
        rows={cursor !== null ? rowsAt(cursor) : undefined}
        idle={p.idle}
        pinned={hv === null && !!p.pin}
        onClear={() => p.onPin?.(null)}
        reserve={p.series.length + (p.total ? 1 : 0)}
        width={W}
      />
      <div
        class="jx-plot"
        ref={box}
        style={{ height: `${H}px` }}
        tabIndex={0}
        role="group"
        aria-label={p.label}
        aria-describedby={helpId}
        data-chart={p.mode}
        onKeyDown={onKey}
        onBlur={() => {
          setHv(null);
          setFs(null);
        }}
        {...pd}
      >
        {W > 0 && (
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" class="jx-svg">
            <defs>
              {vis.map((s, si) => (
                <linearGradient key={s.key} id={`${uid}-g${si}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stop-color={s.color} stop-opacity=".34" />
                  <stop offset="1" stop-color={s.color} stop-opacity="0.02" />
                </linearGradient>
              ))}
            </defs>
            {!(stacked && offset === 'silhouette') &&
              dom.ticks.map((v) => (
                <g key={v}>
                  <line class={cx('jx-grid', v === 0 && 'is-base')} x1={padL} x2={W - PAD.r} y1={y(v)} y2={y(v)} />
                  <text class="jx-tick" x={padL - 8} y={y(v)} dy="0.32em" text-anchor="end">
                    {axis(v)}
                  </text>
                </g>
              ))}
            {stacked && offset === 'silhouette' && (
              <line class="jx-grid is-base" x1={padL} x2={W - PAD.r} y1={y(0)} y2={y(0)} />
            )}
            {p.tint &&
              tintRuns.map(([i0, i1]) => (
                <rect key={i0} class="jx-tint" x={padL + i0 * bw} y={PAD.t} width={(i1 - i0 + 1) * bw} height={plotH} />
              ))}
            {cursor !== null && (p.mode === 'bars' || p.mode === 'stack') && (
              <rect class="jx-band" x={padL + cursor * bw} y={PAD.t} width={bw} height={plotH} />
            )}
            {p.cats.map(
              (c, i) =>
                i % every === 0 && (
                  <text
                    key={c.key}
                    class={cx('jx-tick', 'is-x', active === i && 'is-on')}
                    x={xc(i)}
                    y={H - 8}
                    text-anchor="middle"
                  >
                    {c.label}
                  </text>
                ),
            )}
            <g class="jx-shapes">{shapes()}</g>
            {barLabels &&
              p.cats.map((c, i) => {
                const v = barLabels.values[i];
                return v === null || v === undefined ? null : (
                  <text
                    key={c.key}
                    class="jx-barlabel"
                    x={padL + (i + 0.5) * bw}
                    y={inside(val(barLabels, i) ?? 0) - 6}
                    text-anchor="middle"
                  >
                    {p.fmt(v)}
                  </text>
                );
              })}
            {noteEls}
            {cursor !== null && p.mode !== 'bars' && p.mode !== 'stack' && (
              <line
                class={cx('jx-cursor', hv === null && !!p.pin && 'is-pin')}
                x1={xc(cursor)}
                x2={xc(cursor)}
                y1={PAD.t}
                y2={PAD.t + plotH}
              />
            )}
            {cursor !== null &&
              (p.mode === 'lines' || p.mode === 'areas') &&
              vis.map((s) => {
                const yy = dot(s.key, cursor);
                return yy === null ? null : (
                  <circle key={s.key} class="jx-cursor-dot" cx={xc(cursor)} cy={yy} r="5" style={{ '--c': s.color }} />
                );
              })}
            {!hasData && (
              <text class="jx-tick" x={W / 2} y={H / 2} text-anchor="middle">
                {t('jx.nodata')}
              </text>
            )}
          </svg>
        )}
      </div>
      <p id={helpId} class="sr">
        {p.summary ? `${p.summary} ` : ''}
        {t('jx.help.cat')}
      </p>
      <div class="sr" role="status" aria-live="polite">
        {live}
      </div>
      {p.legend !== false && p.series.length > 1 && (
        <Legend
          label={p.legendLabel ?? t('jx.legend')}
          items={p.series.map((s) => ({ key: s.key, name: s.name, color: s.color, dash: s.dash }))}
          hidden={hidden}
          onToggle={(k) => setHidden(toggleHidden(hidden, k, keys))}
          onIsolate={(k) => setHidden(isolateHidden(hidden, k, keys))}
        />
      )}
    </div>
  );
}
