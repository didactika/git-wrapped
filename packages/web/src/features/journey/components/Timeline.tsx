import { useEffect, useId, useMemo, useRef, useState } from 'preact/hooks';
import { useApp } from '../../../app/ctx';
import { numberFmt } from '../../admin/shared/format';
import { seriesTable, thin } from '../lib/a11y';
import { brushRange, clampWin, moveEdge, panWin, pinchFactor, sameWin, zoomWin } from '../lib/brush';
import type { Win } from '../lib/brush.types';
import {
  ord,
  bucketize,
  lastYearValues,
  movingAverage,
  pickGranularity,
  rangeStats,
  topStreaks,
  visibleRange,
} from '../model/data';
import type { Bucket, DaySeries, Gran } from '../model/data.types';
import { useEscape, useFrame, useMedia, useSize } from '../lib/hooks';
import { JIcon } from './icons';
import type { Pin } from '../model/model.types';
import { ChartCard, IconBtn, Legend, Readout, Seg, changeText, isolateHidden, toggleHidden } from './parts';
import type { ReadRow } from './parts.types';
import { cx } from '../../../utils/cx';
import { areaPath, linePath } from '../lib/path';
import type { Pt } from '../lib/path.types';
import { bisectLeft, clamp, compact, linear, niceTicks } from '../lib/scale';
import { fmtDate, fmtRange, timeTicks } from '../lib/time';
import { useEntrance } from '../lib/tween';

type Pref = 'auto' | Gran;
const PAD = { t: 12, r: 10, b: 26, l: 40 };

export interface TimelineProps {
  ds: DaySeries;
  defWin: Win;
  yearsKey: string;
  sel: Win | null;
  onSel: (w: Win | null) => void;
  pin: Pin | null;
  onPin: (p: Pin | null) => void;
  /** The day the data was read, when a period is still under way. */ asOf?: string;
}

/** The commits over time: an area with a guide line and a reading above it, a brush to select a stretch of days, zoom, an overview strip to move the window, peaks and streaks marked. */
export function Timeline({ ds, defWin, yearsKey, sel, onSel, pin, onPin, asOf }: TimelineProps) {
  const { t, locale, cfg } = useApp();
  const compared = cfg.comparePrevious !== false;
  const nf = useMemo(() => numberFmt(locale), [locale]);
  const uid = useId();
  const [box, size] = useSize<HTMLDivElement>();
  const coarse = useMedia('(pointer: coarse)');
  const dom: Win = useMemo(() => ({ a: ds.start, b: ds.start + ds.counts.length }), [ds]);
  const [win, setWin] = useState<Win>(defWin);
  const [pref, setPref] = useState<Pref>('auto');
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [hi, setHi] = useState<number | null>(null);
  const [brush, setBrush] = useState<{ x0: number; x1: number } | null>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [hint, setHint] = useState(false);
  const [live, setLive] = useState('');
  const drag = useRef<{
    kind: 'brush' | 'pan' | 'scrub';
    x0: number;
    win0: Win;
    id: number;
    moved: boolean;
    touch: boolean;
  } | null>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d0: number; win0: Win; mid0: number } | null>(null);
  const hintTimer = useRef(0);
  const anchor = useRef<number | null>(null);
  useEffect(() => {
    setWin(defWin);
    setHi(null);
  }, [yearsKey, defWin.a, defWin.b]);
  useEscape(!!sel, () => {
    if (document.activeElement && !box.current?.contains(document.activeElement)) return;
    onSel(null);
  });

  const W = size.w;
  const H = W < 520 ? 210 : W < 900 ? 250 : 290;
  const plotW = Math.max(10, W - PAD.l - PAD.r);
  const plotH = H - PAD.t - PAD.b;
  const x = linear(win.a, win.b, PAD.l, PAD.l + plotW);
  const span = win.b - win.a;
  const gran: Gran = pref === 'auto' ? pickGranularity(span, plotW) : pref;
  const buckets = useMemo(() => bucketize(ds, gran), [ds, gran]);
  const prev = useMemo(
    () => (compared ? lastYearValues(buckets, gran) : buckets.map(() => null)),
    [buckets, gran, compared],
  );
  const avg = useMemo(
    () =>
      movingAverage(
        buckets.map((b) => b.value),
        buckets.map((b) => b.included),
        gran === 'day' ? 7 : gran === 'week' ? 4 : 3,
      ),
    [buckets, gran],
  );
  const [i0, i1] = useMemo(() => visibleRange(buckets, win.a, win.b), [buckets, win.a, win.b]);
  const from = Math.max(0, i0 - 1);
  const to = Math.min(buckets.length, i1 + 1);
  const avgName = gran === 'day' ? t('jx.tl.avg7') : gran === 'week' ? t('jx.tl.avg4w') : t('jx.tl.avg3m');
  const items = [
    { key: 'commits', name: t('jx.tl.commits'), color: 'var(--jx-c1)' },
    { key: 'avg', name: avgName, color: 'var(--jx-c2)' },
    ...(compared ? [{ key: 'prev', name: t('jx.tl.prev'), color: 'var(--jx-ghost)', dash: true }] : []),
  ];
  const keys = items.map((i) => i.key);
  const show = (k: string) => !hidden.has(k);

  // Value scale from what is on show.
  const dm = useMemo(() => {
    let m = 0;
    for (let i = from; i < to; i++) {
      const b = buckets[i] as Bucket;
      if (!hidden.has('commits') && b.value > m) m = b.value;
      if (!hidden.has('avg') && (avg[i] ?? 0) > m) m = avg[i] as number;
      if (!hidden.has('prev') && (prev[i] ?? 0) > m) m = prev[i] as number;
    }
    return niceTicks(0, Math.max(1, m), 4);
  }, [buckets, avg, prev, from, to, hidden]);
  const y = linear(dm.min, dm.max, PAD.t + plotH, PAD.t);
  const ent = useEntrance(yearsKey, 800);

  const centre = (b: Bucket) => x((b.a + b.b) / 2);
  const pxPer =
    (plotW / span) *
    (buckets[Math.min(buckets.length - 1, i0)]
      ? (buckets[Math.min(buckets.length - 1, i0)] as Bucket).b -
        (buckets[Math.min(buckets.length - 1, i0)] as Bucket).a
      : 1);
  const asBars = gran === 'day' && pxPer >= 3;
  const slice = buckets.slice(from, to);
  const pt = (i: number, v: number | null | undefined): Pt | null =>
    v === null || v === undefined ? null : ([centre(buckets[i] as Bucket), y(v * ent)] as Pt);

  const label = (b: Bucket) =>
    gran === 'day'
      ? fmtDate(b.a, locale, 'full')
      : gran === 'month'
        ? fmtDate(b.a, locale, 'monthYear')
        : fmtRange(b.a, b.b - 1, locale);
  const rowsAt = (i: number): ReadRow[] => {
    const b = buckets[i] as Bucket;
    const rows: ReadRow[] = [];
    if (!b.included) return rows;
    if (show('commits')) {
      const p0 = buckets[i - 1];
      rows.push({
        name: items[0]!.name,
        value: nf.format(b.value),
        color: items[0]!.color,
        strong: true,
        ...(p0 && p0.included ? deltaSub(p0.value, b.value, nf, t('jx.same'), t('jx.vsPrevBucket')) : {}),
      });
    }
    if (show('avg') && avg[i] !== null && avg[i] !== undefined)
      rows.push({ name: avgName, value: nf.format(Math.round((avg[i] as number) * 10) / 10), color: items[1]!.color });
    if (show('prev') && prev[i] !== null && prev[i] !== undefined)
      rows.push({
        name: items[2]!.name,
        value: nf.format(prev[i] as number),
        color: items[2]!.color,
        dash: true,
        ...(asOf && b.b > ord(asOf) + 1 ? {} : deltaSub(prev[i] as number, b.value, nf, t('jx.same'), t('jx.vsPrev'))),
      });
    return rows;
  };

  const bucketsB = useMemo(() => buckets.map((b) => b.b), [buckets]);
  const idxAt = (px: number): number => clamp(bisectLeft(bucketsB, x.invert(px) + 1e-9), 0, buckets.length - 1);
  const local = (e: { clientX: number; clientY: number }) => {
    const r = (box.current as HTMLDivElement).getBoundingClientRect();
    return { px: e.clientX - r.left, py: e.clientY - r.top };
  };

  const setView = (w: Win) => setWin(clampWin(w, dom, 7));
  const zoomBy = (f: number, anchorFrac = 0.5) => setView(zoomWin(win, dom, anchorFrac, f, 7));
  const pinBucket = (i: number) => {
    const b = buckets[i] as Bucket;
    if (!b.included) return;
    const same = pin?.kind === 'bucket' && pin.a === b.a && pin.b === b.b;
    if (same) onPin(null);
    else {
      onPin(gran === 'day' ? { kind: 'day', o: b.a } : { kind: 'bucket', a: b.a, b: b.b, g: gran });
      setLive(`${label(b)}: ${nf.format(b.value)} ${t('jx.tl.commits')}`);
    }
  };
  const hover = useFrame((px: number) => setHi(idxAt(px)));

  const onDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const { px } = local(e);
    const el = e.currentTarget as HTMLElement;
    pts.current.set(e.pointerId, { x: px, y: 0 });
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* the pointer is gone */
    }
    if (pts.current.size === 2) {
      const [p, q] = [...pts.current.values()] as unknown as [{ x: number }, { x: number }];
      pinch.current = { d0: Math.abs(p.x - q.x), win0: win, mid0: (p.x + q.x) / 2 };
      drag.current = null;
      setBrush(null);
      return;
    }
    const touch = e.pointerType === 'touch';
    // Mouse: drag selects days (with Shift it moves the view). Touch: a finger reads the chart, unless the select tool is on.
    const kind = touch ? (selectMode ? 'brush' : 'scrub') : e.shiftKey ? 'pan' : 'brush';
    drag.current = { kind, x0: px, win0: win, id: e.pointerId, moved: false, touch };
    if (kind === 'scrub') setHi(idxAt(px));
  };
  const onMove = (e: PointerEvent) => {
    const { px } = local(e);
    if (pts.current.has(e.pointerId)) pts.current.set(e.pointerId, { x: px, y: 0 });
    if (pinch.current && pts.current.size >= 2) {
      const [p, q] = [...pts.current.values()] as unknown as [{ x: number }, { x: number }];
      const mid = (p.x + q.x) / 2;
      const z = zoomWin(
        pinch.current.win0,
        dom,
        (pinch.current.mid0 - PAD.l) / plotW,
        pinchFactor(pinch.current.d0, Math.abs(p.x - q.x)),
        7,
      );
      setView(panWin(z, dom, -((mid - pinch.current.mid0) / plotW)));
      return;
    }
    const d = drag.current;
    if (d) {
      if (Math.abs(px - d.x0) > 4) d.moved = true;
      if (d.kind === 'brush') {
        if (d.moved) setBrush({ x0: d.x0, x1: px });
        return;
      }
      if (d.kind === 'scrub') {
        setHi(idxAt(px));
        return;
      }
      if (d.moved) {
        const f = -(px - d.x0) / plotW;
        const sp = d.win0.b - d.win0.a;
        setWin(clampWin({ a: d.win0.a + sp * f, b: d.win0.b + sp * f }, dom, 7));
      }
      return;
    }
    if (e.pointerType === 'mouse') hover(px);
  };
  const onUp = (e: PointerEvent) => {
    const { px } = local(e);
    pts.current.delete(e.pointerId);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
    if (pinch.current) {
      if (pts.current.size < 2) pinch.current = null;
      drag.current = null;
      return;
    }
    const d = drag.current;
    drag.current = null;
    setBrush(null);
    if (!d) return;
    if (d.kind === 'brush' && d.moved) {
      const r = brushRange(d.x0, px, x.invert, win);
      if (r) {
        onSel(r);
        anchor.current = null;
      }
      return;
    }
    if (!d.moved) {
      const i = idxAt(px);
      setHi(i);
      pinBucket(i);
    }
  };
  const onWheel = (e: WheelEvent) => {
    const { px } = local(e);
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      zoomBy(Math.exp(-e.deltaY * 0.0022), (px - PAD.l) / plotW);
      return;
    }
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 2) {
      e.preventDefault();
      setView(panWin(win, dom, e.deltaX / plotW));
      return;
    }
    if (e.shiftKey) {
      e.preventDefault();
      setView(panWin(win, dom, e.deltaY / plotW));
      return;
    }
    setHint(true);
    clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => setHint(false), 1400);
  };
  const onKey = (e: KeyboardEvent) => {
    const n = buckets.length;
    if (e.key === 'Escape') {
      if (sel) {
        e.preventDefault();
        onSel(null);
      } else if (pin) {
        e.preventDefault();
        onPin(null);
      } else setHi(null);
      return;
    }
    if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      zoomBy(1.5);
      return;
    }
    if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      zoomBy(1 / 1.5);
      return;
    }
    if (e.key === '0') {
      e.preventDefault();
      resetView();
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      if (hi !== null) {
        e.preventDefault();
        pinBucket(hi);
      }
      return;
    }
    const step =
      e.key === 'ArrowRight'
        ? 1
        : e.key === 'ArrowLeft'
          ? -1
          : e.key === 'PageDown'
            ? 10
            : e.key === 'PageUp'
              ? -10
              : 0;
    const isEdge = e.key === 'Home' || e.key === 'End';
    if (!step && !isEdge) return;
    e.preventDefault();
    const cur = hi ?? clamp(i0 + Math.floor((i1 - i0) / 2), 0, n - 1);
    let nx = isEdge
      ? e.key === 'Home'
        ? Math.max(0, i0)
        : Math.min(n - 1, i1 - 1)
      : clamp(cur + step * (hi === null ? 0 : 1), 0, n - 1);
    if (hi !== null && !step) nx = cur;
    setHi(nx);
    const b = buckets[nx] as Bucket;
    if (b.a < win.a || b.b > win.b)
      setView(
        clampWin(
          { a: b.a - (b.a < win.a ? 0 : span - (b.b - b.a)), b: b.a + span - (b.a < win.a ? 0 : span - (b.b - b.a)) },
          dom,
          7,
        ),
      );
    if (e.shiftKey) {
      const a0 = anchor.current ?? (buckets[cur] as Bucket).a;
      anchor.current = a0;
      onSel({ a: Math.min(a0, b.a), b: Math.max(a0 + 1, b.b) });
    } else anchor.current = null;
    setLive(`${label(b)}: ${nf.format(b.value)} ${t('jx.tl.commits')}`);
  };
  const resetView = () => {
    setWin(defWin);
    onSel(null);
  };

  // Marks: busiest bucket and longest streak on show.
  const peak = useMemo(() => {
    let best = -1;
    let bi = -1;
    for (let i = i0; i < i1; i++) {
      const b = buckets[i] as Bucket;
      if (b.included && b.value > best) {
        best = b.value;
        bi = i;
      }
    }
    return bi;
  }, [buckets, i0, i1]);
  const streak = useMemo(
    () => topStreaks(ds, 1, Math.ceil(win.a), Math.floor(win.b) - 1)[0] ?? null,
    [ds, win.a, win.b],
  );
  const gaps = useMemo(() => {
    const out: { a: number; b: number }[] = [];
    for (let i = i0; i < i1; i++) {
      const b = buckets[i] as Bucket;
      if (b.included) continue;
      const l = out[out.length - 1];
      if (l && l.b === b.a) l.b = b.b;
      else out.push({ a: b.a, b: b.b });
    }
    return out;
  }, [buckets, i0, i1]);
  const selStats = useMemo(() => (sel ? rangeStats(ds, sel.a, sel.b - 1) : null), [ds, sel]);

  const cursor = hi !== null && buckets[hi]?.included ? hi : null;
  const pinned =
    pin?.kind === 'bucket'
      ? buckets.findIndex((b) => b.a === pin.a && b.b === pin.b)
      : pin?.kind === 'day'
        ? buckets.findIndex((b) => b.a === pin.o && b.b === pin.o + 1)
        : -1;
  const act = cursor ?? (pinned >= 0 ? pinned : null);
  const ticks = timeTicks(win.a, win.b, Math.max(2, Math.floor(plotW / 58)), locale);
  const cmpPts = (vals: (number | null | undefined)[]) => {
    const o: (Pt | null)[] = [];
    for (let i = from; i < to; i++) o.push(pt(i, vals[i]));
    return o;
  };
  const bw = (b: Bucket) => Math.max(1, x(b.b) - x(b.a) - (pxPer > 6 ? 1 : 0));

  const table = useMemo(() => {
    const bs = thin(
      buckets.map((b, i) => ({ b, i })).filter((r) => r.b.included),
      400,
    );
    return seriesTable(
      t('jx.col.period'),
      bs.map((r) => label(r.b)),
      [
        { name: items[0]!.name, values: bs.map((r) => r.b.value) },
        { name: avgName, values: bs.map((r) => avg[r.i] ?? null) },
        ...(compared ? [{ name: items[2]!.name, values: bs.map((r) => prev[r.i] ?? null) }] : []),
      ],
      (n) => nf.format(Math.round(n * 10) / 10),
    );
  }, [buckets, avg, prev, locale]);

  const tools = (
    <>
      <Seg
        small
        label={t('jx.tl.gran')}
        value={pref}
        onChange={setPref}
        options={[
          { value: 'auto', label: t('jx.gran.auto') },
          { value: 'day', label: t('jx.gran.day') },
          { value: 'week', label: t('jx.gran.week') },
          { value: 'month', label: t('jx.gran.month') },
        ]}
      />
      {coarse && (
        <IconBtn label={t('jx.tl.select')} on={selectMode} onClick={() => setSelectMode(!selectMode)}>
          <JIcon name="brush" />
        </IconBtn>
      )}
      <IconBtn label={t('jx.zoom.out')} onClick={() => zoomBy(1 / 1.6)} disabled={span >= dom.b - dom.a - 0.5}>
        <JIcon name="zoomOut" />
      </IconBtn>
      <IconBtn label={t('jx.zoom.in')} onClick={() => zoomBy(1.6)} disabled={span <= 7.5}>
        <JIcon name="zoomIn" />
      </IconBtn>
      <IconBtn label={t('jx.zoom.reset')} onClick={resetView} disabled={sameWin(win, defWin) && !sel}>
        <JIcon name="reset" />
      </IconBtn>
    </>
  );
  const bsel = brush ? { a: Math.min(brush.x0, brush.x1), b: Math.max(brush.x0, brush.x1) } : null;
  const brushDays = bsel ? brushRange(bsel.a, bsel.b, x.invert, win, 1) : null;
  const brushStats = brushDays ? rangeStats(ds, brushDays.a, brushDays.b - 1) : null;

  return (
    <ChartCard
      title={t('jx.tl.title')}
      sub={t('jx.tl.sub')}
      tools={tools}
      table={table}
      class="jx-timeline"
      footer={
        sel && selStats ? (
          <div class="jx-selbar" role="status">
            <span class="jx-selbar-main">
              <b>{fmtRange(sel.a, sel.b - 1, locale)}</b>
              <span>{t('jx.sel.summary', { commits: nf.format(selStats.commits), days: selStats.activeDays })}</span>
            </span>
            <span class="jx-selbar-actions">
              <button
                type="button"
                class="btn btn-outline btn-sm"
                onClick={() => {
                  setView({ a: sel.a, b: Math.max(sel.b, sel.a + 7) });
                }}
              >
                <JIcon name="zoomIn" size={16} />
                {t('jx.sel.zoom')}
              </button>
              <button type="button" class="btn btn-outline btn-sm" onClick={() => onSel(null)}>
                {t('jx.sel.clear')}
              </button>
            </span>
          </div>
        ) : undefined
      }
    >
      <Readout
        title={
          brushDays
            ? fmtRange(brushDays.a, brushDays.b - 1, locale)
            : act !== null
              ? label(buckets[act] as Bucket)
              : undefined
        }
        rows={
          brushDays
            ? brushStats
              ? [
                  {
                    name: t('jx.tl.commits'),
                    value: nf.format(brushStats.commits),
                    color: items[0]!.color,
                    strong: true,
                  },
                  { name: t('jx.kpi.active'), value: nf.format(brushStats.activeDays) },
                ]
              : undefined
            : act !== null
              ? rowsAt(act)
              : undefined
        }
        idle={coarse ? t('jx.tl.idleTouch') : t('jx.tl.idle')}
        pinned={cursor === null && pinned >= 0}
        onClear={() => onPin(null)}
      />
      <div
        class={cx('jx-plot jx-tl-plot', drag.current?.kind === 'brush' && 'is-brushing')}
        ref={box}
        style={{ height: `${H}px` }}
        tabIndex={0}
        role="group"
        aria-label={t('jx.tl.title')}
        aria-describedby={`${uid}-h`}
        data-chart="timeline"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse' && !drag.current) setHi(null);
        }}
        onWheel={onWheel}
        onKeyDown={onKey}
        onBlur={() => setHi(null)}
        onDblClick={resetView}
      >
        {W > 0 && (
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} class="jx-svg" aria-hidden="true">
            <defs>
              <linearGradient id={`${uid}-g`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stop-color="var(--jx-c1)" stop-opacity=".38" />
                <stop offset="1" stop-color="var(--jx-c1)" stop-opacity="0.02" />
              </linearGradient>
              <clipPath id={`${uid}-c`}>
                <rect x={PAD.l} y={0} width={plotW} height={H - PAD.b + 2} />
              </clipPath>
              <pattern id={`${uid}-h`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="6" class="jx-hatch" />
              </pattern>
            </defs>
            {dm.ticks.map((v) => (
              <g key={v}>
                <line class={cx('jx-grid', v === 0 && 'is-base')} x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} />
                <text class="jx-tick" x={PAD.l - 8} y={y(v)} dy="0.32em" text-anchor="end">
                  {compact(v, locale)}
                </text>
              </g>
            ))}
            {ticks.map((k) => (
              <g key={k.o}>
                <line
                  class={cx('jx-vgrid', k.major && 'is-major')}
                  x1={x(k.o)}
                  x2={x(k.o)}
                  y1={PAD.t}
                  y2={PAD.t + plotH}
                />
                <text class={cx('jx-tick is-x', k.major && 'is-major')} x={x(k.o) + 4} y={H - 8}>
                  {k.label}
                </text>
              </g>
            ))}
            <g clip-path={`url(#${uid}-c)`}>
              {gaps.map((g) => (
                <rect
                  key={g.a}
                  class="jx-gap"
                  x={x(g.a)}
                  y={PAD.t}
                  width={Math.max(0, x(g.b) - x(g.a))}
                  height={plotH}
                  fill={`url(#${uid}-h)`}
                />
              ))}
              {streak && streak.len > 1 && (
                <g class="jx-streak">
                  <rect x={x(streak.a)} y={PAD.t} width={Math.max(2, x(streak.b + 1) - x(streak.a))} height={plotH} />
                  {x(streak.b + 1) - x(streak.a) > 70 && (
                    <text x={x(streak.a) + 6} y={PAD.t + 13}>
                      {t('jx.tl.streak', { n: streak.len })}
                    </text>
                  )}
                </g>
              )}
              {sel && (
                <g class="jx-sel">
                  <rect x={x(sel.a)} y={PAD.t} width={Math.max(2, x(sel.b) - x(sel.a))} height={plotH} />
                  <line x1={x(sel.a)} x2={x(sel.a)} y1={PAD.t} y2={PAD.t + plotH} />
                  <line x1={x(sel.b)} x2={x(sel.b)} y1={PAD.t} y2={PAD.t + plotH} />
                </g>
              )}
              {show('prev') && <path class="jx-stroke is-dash is-prev" d={linePath(cmpPts(prev), 'linear')} />}
              {show('commits') &&
                (asBars ? (
                  slice.map(
                    (b, k) =>
                      b.included && (
                        <rect
                          key={b.a}
                          class={cx('jx-tlbar', act === from + k && 'is-on')}
                          x={x(b.a)}
                          width={bw(b)}
                          y={y(b.value * ent)}
                          height={Math.max(0, y(0) - y(b.value * ent))}
                          rx={Math.min(2, bw(b) / 2)}
                        />
                      ),
                  )
                ) : (
                  <>
                    <path
                      d={areaPath(
                        cmpPts(buckets.map((b) => (b.included ? b.value : null))),
                        y(0),
                        gran === 'day' ? 'linear' : 'monotone',
                      )}
                      fill={`url(#${uid}-g)`}
                    />
                    <path
                      class="jx-stroke is-main"
                      d={linePath(
                        cmpPts(buckets.map((b) => (b.included ? b.value : null))),
                        gran === 'day' ? 'linear' : 'monotone',
                      )}
                    />
                  </>
                ))}
              {show('avg') && <path class="jx-stroke is-avg" d={linePath(cmpPts(avg), 'monotone')} />}
              {bsel && (
                <rect class="jx-brush" x={bsel.a} y={PAD.t} width={Math.max(1, bsel.b - bsel.a)} height={plotH} />
              )}
              {act !== null && (
                <line
                  class={cx('jx-cursor', cursor === null && 'is-pin')}
                  x1={centre(buckets[act] as Bucket)}
                  x2={centre(buckets[act] as Bucket)}
                  y1={PAD.t}
                  y2={PAD.t + plotH}
                />
              )}
              {act !== null && (buckets[act] as Bucket).included && show('commits') && (
                <circle
                  class="jx-cursor-dot"
                  style={{ '--c': 'var(--jx-c1)' }}
                  cx={centre(buckets[act] as Bucket)}
                  cy={y((buckets[act] as Bucket).value)}
                  r="5"
                />
              )}
              {act !== null && show('avg') && avg[act] !== null && avg[act] !== undefined && (
                <circle
                  class="jx-cursor-dot"
                  style={{ '--c': 'var(--jx-c2)' }}
                  cx={centre(buckets[act] as Bucket)}
                  cy={y(avg[act] as number)}
                  r="4"
                />
              )}
              {peak >= 0 &&
                show('commits') &&
                (buckets[peak] as Bucket).value > 0 &&
                (() => {
                  const b = buckets[peak] as Bucket;
                  const px0 = centre(b);
                  const py = y(b.value * ent);
                  const anchorEnd = px0 > W - 90;
                  const anchorStart = px0 < PAD.l + 50;
                  return (
                    <g class="jx-note">
                      <circle class="jx-note-ring" cx={px0} cy={py} r="4.5" />
                      <text
                        class="jx-note-text"
                        x={px0}
                        y={Math.max(PAD.t + 10, py - 10)}
                        text-anchor={anchorEnd ? 'end' : anchorStart ? 'start' : 'middle'}
                      >
                        {t('jx.tl.peak', { n: nf.format(b.value) })}
                      </text>
                    </g>
                  );
                })()}
            </g>
          </svg>
        )}
        {hint && (
          <div class="jx-hint" role="status">
            {t('jx.tl.zoomHint')}
          </div>
        )}
        {coarse && selectMode && (
          <div class="jx-hint is-mode">
            <JIcon name="brush" size={14} />
            {t('jx.tl.selectOn')}
          </div>
        )}
      </div>
      <Navigator ds={ds} dom={dom} win={win} sel={sel} onWin={setView} width={W} />
      <p id={`${uid}-h`} class="sr">
        {t('jx.help.timeline')}
      </p>
      <div class="sr" role="status" aria-live="polite">
        {live}
      </div>
      <Legend
        label={t('jx.legend')}
        items={items}
        hidden={hidden}
        onToggle={(k) => setHidden(toggleHidden(hidden, k, keys))}
        onIsolate={(k) => setHidden(isolateHidden(hidden, k, keys))}
      />
    </ChartCard>
  );
}

function deltaSub(
  from: number,
  to: number,
  nf: Intl.NumberFormat,
  same: string,
  text: string,
): { sub: string; tone?: 'up' | 'down' } {
  const change = changeText(from, to, nf, same);
  return { sub: `${change.text} ${text}`, ...(change.dir === 'flat' ? {} : { tone: change.dir }) };
}

/** The strip under the chart: the whole time in miniature, with the window as a frame to drag (move) and its two edges (resize). The handles are 44 px wide on touch screens. */
function Navigator({
  ds,
  dom,
  win,
  sel,
  onWin,
  width,
}: {
  ds: DaySeries;
  dom: Win;
  win: Win;
  sel: Win | null;
  onWin: (w: Win) => void;
  width: number;
}) {
  const { t, locale } = useApp();
  const mini = useMemo(() => bucketize(ds, 'week'), [ds]);
  const H = 46;
  const padX = PAD.l;
  const w = Math.max(10, width - PAD.l - PAD.r);
  const x = linear(dom.a, dom.b, padX, padX + w);
  const max = Math.max(1, ...mini.map((b) => b.value));
  const pts: (Pt | null)[] = mini.map((b) =>
    b.included ? ([x((b.a + b.b) / 2), H - 4 - (b.value / max) * (H - 10)] as Pt) : null,
  );
  const drag = useRef<{ kind: 'move' | 'a' | 'b'; x0: number; win0: Win } | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const lx = (e: PointerEvent) => e.clientX - (ref.current as SVGSVGElement).getBoundingClientRect().left;
  const down = (kind: 'move' | 'a' | 'b') => (e: PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    drag.current = { kind, x0: lx(e), win0: win };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dv = x.invert(lx(e)) - x.invert(d.x0);
    if (d.kind === 'move') onWin({ a: d.win0.a + dv, b: d.win0.b + dv });
    else onWin(moveEdge(d.win0, dom, d.kind, (d.kind === 'a' ? d.win0.a : d.win0.b) + dv, 7));
  };
  const up = () => {
    drag.current = null;
  };
  const jump = (e: PointerEvent) => {
    const c = x.invert(lx(e));
    const half = (win.b - win.a) / 2;
    onWin({ a: c - half, b: c + half });
    drag.current = { kind: 'move', x0: lx(e), win0: { a: c - half, b: c + half } };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };
  const key = (edge: 'a' | 'b') => (e: KeyboardEvent) => {
    const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!k) return;
    e.preventDefault();
    const step = (e.shiftKey ? 30 : 7) * k;
    onWin(moveEdge(win, dom, edge, win[edge] + step, 7));
  };
  const full = win.b - win.a >= dom.b - dom.a - 0.5;
  return (
    <svg
      ref={ref}
      class="jx-nav"
      width={width || undefined}
      height={H}
      viewBox={`0 0 ${width || 10} ${H}`}
      role="group"
      aria-label={t('jx.nav')}
      onPointerDown={jump}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <rect class="jx-nav-bg" x={padX} y="0" width={w} height={H} rx="8" />
      <path class="jx-nav-area" d={areaPath(pts, H - 2, 'monotone')} />
      <path class="jx-nav-line" d={linePath(pts, 'monotone')} />
      {sel && <rect class="jx-nav-sel" x={x(sel.a)} y="0" width={Math.max(2, x(sel.b) - x(sel.a))} height={H} />}
      <path
        class="jx-nav-dim"
        fill-rule="evenodd"
        d={`M${padX},0H${padX + w}V${H}H${padX}ZM${x(win.a)},0V${H}H${x(win.b)}V0Z`}
      />
      <rect
        class="jx-nav-win"
        x={x(win.a)}
        y="1"
        width={Math.max(4, x(win.b) - x(win.a))}
        height={H - 2}
        rx="6"
        onPointerDown={down('move')}
        style={{ cursor: full ? 'default' : 'grab' }}
      />
      {(['a', 'b'] as const).map((edge) => (
        <g key={edge} class="jx-nav-handle">
          <rect class="jx-nav-grip" x={x(win[edge]) - 3} y={H / 2 - 11} width="6" height="22" rx="3" />
          <rect
            class="jx-nav-hit"
            x={x(win[edge]) - 22}
            y="0"
            width="44"
            height={H}
            tabIndex={0}
            role="slider"
            aria-orientation="horizontal"
            aria-label={edge === 'a' ? t('jx.nav.start') : t('jx.nav.end')}
            aria-valuemin={dom.a}
            aria-valuemax={dom.b}
            aria-valuenow={Math.round(win[edge])}
            aria-valuetext={fmtDate(Math.round(win[edge]), locale, 'day')}
            onPointerDown={down(edge)}
            onKeyDown={key(edge)}
          />
        </g>
      ))}
    </svg>
  );
}
