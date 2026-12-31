import { useEffect, useId, useMemo, useRef, useState } from 'preact/hooks';
import { useApp } from '../../../app/ctx';
import { numberFmt } from '../../admin/shared/format';
import type { YearSummary } from '../../../data/aggregate';
import { calendarCells, levelOf, levelThresholds, ord, weekdayOf } from '../model/data';
import type { CalCell } from '../model/data.types';
import type { Win } from '../lib/brush.types';
import { useFrame, useMedia, useSize } from '../lib/hooks';
import { JIcon } from './icons';
import type { Pin } from '../model/model.types';
import { ChartCard, Readout, Seg } from './parts';
import type { ReadRow } from './parts.types';
import { cx } from '../../../utils/cx';
import { clamp } from '../lib/scale';
import { fmtDate, fmtMonthShort, fmtWeekday } from '../lib/time';
import { useEntrance } from '../lib/tween';
import { YEARS_AT_ONCE } from '../model/years';
import { MANY_YEARS, YearSelect } from '../../../ui/YearSelect';

const GAP = 3;
const LABEL_W = 30;
const HEAD = 18;

/** The days of each chosen year as a calendar of weeks and weekdays, shaded by the commits of the day. A drag or a touch reads a day, a click pins it, and the arrow keys walk the days. */
export function Calendar({
  list,
  years,
  sel,
  pin,
  onPin,
}: {
  list: YearSummary[];
  years: ReadonlySet<string>;
  sel: Win | null;
  pin: Pin | null;
  onPin: (p: Pin | null) => void;
}) {
  const { t, locale } = useApp();
  const nf = useMemo(() => numberFmt(locale), [locale]);
  const [wrap, size] = useSize<HTMLDivElement>();
  const narrow = useMedia('(max-width: 640px)');
  const shown = useMemo(() => list.filter((y) => years.has(y.key)), [list, years]);
  const [active, setActive] = useState<string>('');
  const cur = shown.find((y) => y.key === active) ?? shown[shown.length - 1];
  // A phone, and more years than read well one under another, get one calendar at a time.
  const single = narrow || shown.length > YEARS_AT_ONCE;
  const rows = single ? (cur ? [cur] : []) : shown;
  const grids = useMemo(() => new Map(shown.map((y) => [y.key, calendarCells(y)])), [shown]);
  const thr = useMemo(() => levelThresholds(shown.flatMap((y) => Object.values(y.days))), [shown]);
  const ranks = useMemo(
    () => new Map(shown.map((y) => [y.key, [...Object.values(y.days)].sort((a, b) => b - a)])),
    [shown],
  );
  const [hv, setHv] = useState<number | null>(null);
  const [live, setLive] = useState('');
  const ent = useEntrance(shown.map((y) => y.key).join(','), 900);
  const uid = useId();
  const byOrd = useMemo(() => {
    const m = new Map<number, { y: YearSummary; cell: CalCell }>();
    for (const y of shown)
      for (const c of (grids.get(y.key) as ReturnType<typeof calendarCells>).cells) m.set(c.o, { y, cell: c });
    return m;
  }, [shown, grids]);
  const touchRef = useRef<{ x: number; y: number; t0: number; moved: boolean } | null>(null);

  const maxCols = Math.max(1, ...rows.map((y) => (grids.get(y.key) as ReturnType<typeof calendarCells>).cols));
  const avail = Math.max(120, size.w - LABEL_W);
  const fit = Math.floor(avail / maxCols) - GAP;
  const cell = narrow ? 13 : clamp(fit, 8, 20);
  const step = cell + GAP;
  const svgW = LABEL_W + maxCols * step;
  const svgH = HEAD + 7 * step;

  const infoAt = (o: number): ReadRow[] => {
    const hit = byOrd.get(o);
    if (!hit) return [];
    const n = hit.cell.n;
    const rank = n > 0 ? (ranks.get(hit.y.key) as number[]).indexOf(n) + 1 : 0;
    const rowsOut: ReadRow[] = [{ name: t('jx.tl.commits'), value: nf.format(n), color: 'var(--jx-c1)', strong: true }];
    if (n > 0) rowsOut.push({ name: t('jx.cal.rank'), value: `#${rank}`, sub: hit.y.year });
    return rowsOut;
  };
  const dayOf = (e: { clientX: number; clientY: number }, y: YearSummary, svg: SVGSVGElement): number | null => {
    const r = svg.getBoundingClientRect();
    const px = e.clientX - r.left - LABEL_W;
    const py = e.clientY - r.top - HEAD;
    if (px < 0 || py < 0) return null;
    const col = Math.floor(px / step);
    const row = Math.floor(py / step);
    if (row > 6) return null;
    const g = grids.get(y.key) as ReturnType<typeof calendarCells>;
    const first = ord(y.start) - weekdayOf(ord(y.start));
    const o = first + col * 7 + row;
    return o >= ord(y.start) && o <= ord(y.end) ? o : null;
  };
  const move = useFrame((e: PointerEvent, y: YearSummary, svg: SVGSVGElement) => {
    const o = dayOf(e, y, svg);
    setHv(o);
  });
  const pinDay = (o: number | null) => {
    if (o === null) return;
    if (pin?.kind === 'day' && pin.o === o) onPin(null);
    else {
      onPin({ kind: 'day', o });
      const hit = byOrd.get(o);
      if (hit) setLive(`${fmtDate(o, locale, 'full')}: ${t('u.commits', { n: hit.cell.n })}`);
    }
  };
  const act = hv ?? (pin?.kind === 'day' ? pin.o : null);
  const first = shown[0];
  const last = shown[shown.length - 1];
  useEffect(() => {
    if (pin?.kind === 'day') {
      const hit = byOrd.get(pin.o);
      if (hit && single) setActive(hit.y.key);
    }
  }, [pin, single]);

  const onKey = (e: KeyboardEvent) => {
    if (!first || !last) return;
    if (e.key === 'Escape') {
      if (hv !== null || pin) {
        e.preventDefault();
        setHv(null);
        onPin(null);
      }
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && act !== null) {
      e.preventDefault();
      pinDay(act);
      return;
    }
    const d =
      e.key === 'ArrowRight'
        ? 7
        : e.key === 'ArrowLeft'
          ? -7
          : e.key === 'ArrowDown'
            ? 1
            : e.key === 'ArrowUp'
              ? -1
              : e.key === 'PageDown'
                ? 30
                : e.key === 'PageUp'
                  ? -30
                  : 0;
    const edge = e.key === 'Home' ? ord(cur?.start ?? first.start) : e.key === 'End' ? ord(cur?.end ?? last.end) : null;
    if (!d && edge === null) return;
    e.preventDefault();
    const base = act ?? ord((cur ?? first).start);
    let o = edge ?? (act === null ? base : base + d);
    if (!byOrd.has(o)) {
      const near = [...byOrd.keys()].sort((a, b) => Math.abs(a - o) - Math.abs(b - o))[0];
      if (near === undefined) return;
      o = near;
    }
    setHv(o);
    const hit = byOrd.get(o);
    if (hit && single) setActive(hit.y.key);
    if (hit) setLive(`${fmtDate(o, locale, 'full')}: ${t('u.commits', { n: hit.cell.n })}`);
  };

  const wd = [0, 2, 4].map((d) => ({ d, label: fmtWeekday(d, locale, 'short') }));
  const table = useMemo(
    () => ({
      head: [t('jx.col.year'), t('jx.kpi.active'), t('jx.tl.commits'), t('jx.kpi.busiest')],
      rows: shown.map((y) => [
        y.year,
        nf.format(y.activeDays),
        nf.format(y.commits),
        y.busiest ? `${fmtDate(ord(y.busiest.date), locale, 'day')} · ${nf.format(y.busiest.commits)}` : '–',
      ]),
    }),
    [shown, locale],
  );
  const reading = act !== null ? byOrd.get(act) : null;
  const options = [...shown].reverse().map((y) => ({ value: y.key, label: y.year }));

  return (
    <ChartCard
      title={t('jx.cal.title')}
      sub={t('jx.cal.sub')}
      table={table}
      class="jx-calendar"
      tools={
        !single || shown.length < 2 ? undefined : shown.length > MANY_YEARS ? (
          <YearSelect label={t('jx.years')} value={cur?.key ?? ''} onChange={setActive} options={options} />
        ) : (
          <Seg small label={t('jx.years')} value={cur?.key ?? ''} onChange={setActive} options={options} />
        )
      }
    >
      <Readout
        title={reading ? fmtDate(act as number, locale, 'full') : undefined}
        rows={reading ? infoAt(act as number) : undefined}
        idle={t('jx.cal.idle')}
        pinned={hv === null && pin?.kind === 'day'}
        onClear={() => onPin(null)}
      />
      <div
        class="jx-cal"
        ref={wrap}
        tabIndex={0}
        role="group"
        aria-label={t('jx.cal.title')}
        aria-describedby={`${uid}-h`}
        onKeyDown={onKey}
        onBlur={() => setHv(null)}
        data-chart="calendar"
      >
        <div class="jx-cal-scroll">
          {rows.map((y) => {
            const g = grids.get(y.key) as ReturnType<typeof calendarCells>;
            return (
              <div class="jx-cal-year" key={y.key}>
                {!narrow && (
                  <div class="jx-cal-label">
                    <b>{y.year}</b>
                    <span>{t('jx.cal.sum', { days: nf.format(y.activeDays), n: nf.format(y.commits) })}</span>
                  </div>
                )}
                <svg
                  class="jx-svg jx-cal-svg"
                  width={svgW}
                  height={svgH}
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  aria-hidden="true"
                  onPointerMove={(e) => {
                    const s = e.currentTarget as SVGSVGElement;
                    if (e.pointerType === 'touch') {
                      const tr = touchRef.current;
                      if (tr && (Math.abs(e.clientX - tr.x) > 8 || Math.abs(e.clientY - tr.y) > 8)) tr.moved = true;
                    }
                    move(e, y, s);
                  }}
                  onPointerDown={(e) => {
                    if (e.pointerType === 'touch') {
                      touchRef.current = { x: e.clientX, y: e.clientY, t0: performance.now(), moved: false };
                      setHv(dayOf(e, y, e.currentTarget as SVGSVGElement));
                    }
                  }}
                  onPointerUp={(e) => {
                    if (e.pointerType !== 'touch') return;
                    const tr = touchRef.current;
                    touchRef.current = null;
                    const o = dayOf(e, y, e.currentTarget as SVGSVGElement);
                    if (tr && !tr.moved) pinDay(o);
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType !== 'touch') setHv(null);
                  }}
                  onClick={(e) => {
                    if ((e as unknown as { pointerType?: string }).pointerType === 'touch') return;
                    pinDay(dayOf(e, y, e.currentTarget as SVGSVGElement));
                  }}
                >
                  <defs>
                    <clipPath id={`${uid}-${y.key}`}>
                      <rect x="0" y="0" width={svgW * ent} height={svgH} />
                    </clipPath>
                  </defs>
                  {g.months.map((m) =>
                    m.col * step + 30 < svgW - 24 ? (
                      <text key={m.col} class="jx-tick is-x" x={LABEL_W + m.col * step} y={11}>
                        {fmtMonthShort(m.m, locale)}
                      </text>
                    ) : null,
                  )}
                  {wd.map((w) => (
                    <text
                      key={w.d}
                      class="jx-tick"
                      x={LABEL_W - 6}
                      y={HEAD + w.d * step + cell / 2}
                      dy="0.34em"
                      text-anchor="end"
                    >
                      {w.label}
                    </text>
                  ))}
                  <g clip-path={`url(#${uid}-${y.key})`}>
                    {g.cells.map((c) => {
                      const out = sel && (c.o < sel.a || c.o >= sel.b);
                      return (
                        <rect
                          key={c.o}
                          class={cx('jx-cell', `lv-${levelOf(c.n, thr)}`, out && 'is-out')}
                          x={LABEL_W + c.col * step}
                          y={HEAD + c.row * step}
                          width={cell}
                          height={cell}
                          rx={Math.max(2, cell / 5)}
                        />
                      );
                    })}
                  </g>
                  {act !== null &&
                    byOrd.get(act)?.y.key === y.key &&
                    (() => {
                      const c = (byOrd.get(act) as { cell: CalCell }).cell;
                      return (
                        <rect
                          class={cx('jx-cell-ring', hv === null && 'is-pin')}
                          x={LABEL_W + c.col * step - 1.5}
                          y={HEAD + c.row * step - 1.5}
                          width={cell + 3}
                          height={cell + 3}
                          rx={Math.max(3, cell / 4)}
                        />
                      );
                    })()}
                </svg>
              </div>
            );
          })}
        </div>
      </div>
      <div class="jx-cal-foot">
        <span class="jx-cal-scale" aria-hidden="true">
          {t('jx.cal.less')}
          {[0, 1, 2, 3, 4].map((l) => (
            <i key={l} class={`jx-cell lv-${l}`} />
          ))}
          {t('jx.cal.more')}
        </span>
        {narrow && (
          <span class="muted small">
            <JIcon name="hand" size={14} /> {t('jx.cal.touch')}
          </span>
        )}
      </div>
      <p id={`${uid}-h`} class="sr">
        {t('jx.help.cal')}
      </p>
      <div class="sr" role="status" aria-live="polite">
        {live}
      </div>
    </ChartCard>
  );
}
