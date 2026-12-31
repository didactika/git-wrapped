import { useMemo } from 'preact/hooks';
import { useApp } from '../../../app/ctx';
import { numberFmt } from '../../admin/shared/format';
import type { YearSummary } from '../../../data/aggregate';
import { rangeStats } from '../model/data';
import type { DaySeries, RangeStats } from '../model/data.types';
import type { Win } from '../lib/brush.types';
import { Delta, Spark } from './parts';
import { cx } from '../../../utils/cx';
import { compact } from '../lib/scale';
import { fmtDate, fmtRange } from '../lib/time';

interface Props {
  list: YearSummary[];
  years: ReadonlySet<string>;
  ds: DaySeries;
  range: Win;
  stats: RangeStats;
  ranged: boolean;
}

/** Monthly commits and active days of the stretch, for the sparklines. */
function monthlySpark(ds: DaySeries, a: number, b: number): { commits: number[]; active: number[] } {
  const commits: number[] = [];
  const active: number[] = [];
  let curKey = '';
  let c = 0;
  let ac = 0;
  for (let o = Math.max(a, ds.start); o < Math.min(b, ds.start + ds.counts.length); o++) {
    const i = o - ds.start;
    if (!ds.included[i]) continue;
    const key = new Date(o * 86_400_000).toISOString().slice(0, 7);
    if (key !== curKey) {
      if (curKey) {
        commits.push(c);
        active.push(ac);
      }
      curKey = key;
      c = 0;
      ac = 0;
    }
    c += ds.counts[i] as number;
    if ((ds.counts[i] as number) > 0) ac++;
  }
  if (curKey) {
    commits.push(c);
    active.push(ac);
  }
  return { commits, active };
}

/** The figures of the chosen stretch (or of the chosen years), each with its shape over time and, when there is a period before it to compare with, how it changed. */
export function Kpis({ list, years, ds, range, stats, ranged }: Props) {
  const { t, locale, cfg } = useApp();
  const compared = cfg.comparePrevious !== false;
  const nf = useMemo(() => numberFmt(locale), [locale]);
  const ys = list.filter((y) => years.has(y.key));
  const spark = useMemo(() => monthlySpark(ds, range.a, range.b), [ds, range.a, range.b]);
  // The stretch just before one of the same length, when all its days belong to a chosen year.
  const before = useMemo(() => {
    const len = range.b - range.a;
    if (!compared || len < 1) return null;
    const p = rangeStats(ds, range.a - len, range.a - 1);
    return p.days === len ? p : null;
  }, [ds, range.a, range.b, compared]);
  // Only periods that have ended: one under way is never measured against a whole one.
  const whole = ys.filter((y) => !y.running && !y.until);
  const last = whole[whole.length - 1];
  const prev = compared ? whole[whole.length - 2] : undefined;
  // Figures that compare two finished years say which ones.
  const vs = last && prev ? t('jx.kpi.yearsVs', { a: last.key, b: prev.key }) : undefined;
  const cards: {
    id: string;
    label: string;
    value: string;
    hint?: string;
    spark: (number | null)[];
    delta?: [number, number];
    vs?: string;
    scoped?: boolean;
    color: string;
  }[] = [
    {
      id: 'commits',
      label: t('jx.kpi.commits'),
      value: nf.format(stats.commits),
      spark: spark.commits,
      delta: before ? [before.commits, stats.commits] : undefined,
      color: 'var(--jx-c1)',
      hint: t('jx.kpi.perDay', { n: nf.format(Math.round(stats.perActiveDay * 10) / 10) }),
    },
    {
      id: 'active',
      label: t('jx.kpi.active'),
      value: nf.format(stats.activeDays),
      spark: spark.active,
      delta: before ? [before.activeDays, stats.activeDays] : undefined,
      color: 'var(--jx-c3)',
      hint: stats.days ? t('jx.kpi.ofDays', { n: nf.format(stats.days) }) : undefined,
    },
    {
      id: 'streak',
      label: t('jx.kpi.streak'),
      value: stats.streak ? t('jx.kpi.days', { n: stats.streak.len }) : '–',
      spark: ys.map((y) => y.streak),
      color: 'var(--jx-c2)',
      hint: stats.streak ? fmtRange(stats.streak.a, stats.streak.b, locale) : undefined,
    },
    {
      id: 'busiest',
      label: t('jx.kpi.busiest'),
      value: stats.busiest ? nf.format(stats.busiest.n) : '–',
      spark: ys.map((y) => y.busiest?.commits ?? 0),
      color: 'var(--jx-c4)',
      hint: stats.busiest ? fmtDate(stats.busiest.o, locale, 'day') : undefined,
    },
    {
      id: 'lines',
      label: t('jx.kpi.lines'),
      value: compact(
        ys.reduce((a, y) => a + y.additions, 0),
        locale,
      ),
      spark: ys.map((y) => y.additions),
      delta: last && prev ? [prev.additions, last.additions] : undefined,
      vs,
      scoped: true,
      color: 'var(--jx-c5)',
      hint: t('jx.kpi.deleted', {
        n: compact(
          ys.reduce((a, y) => a + y.deletions, 0),
          locale,
        ),
      }),
    },
  ];
  if (ys.some((y) => y.reviewsGiven !== null))
    cards.push({
      id: 'reviews',
      label: t('jx.kpi.reviews'),
      value: nf.format(ys.reduce((a, y) => a + (y.reviewsGiven ?? 0), 0)),
      spark: ys.map((y) => y.reviewsGiven),
      delta:
        last && prev && last.reviewsGiven !== null && prev.reviewsGiven !== null
          ? [prev.reviewsGiven, last.reviewsGiven]
          : undefined,
      vs: last && last.reviewsGiven !== null && prev?.reviewsGiven !== null ? vs : undefined,
      scoped: true,
      color: 'var(--jx-c6)',
      hint: t('jx.kpi.received', { n: nf.format(ys.reduce((a, y) => a + (y.reviewsReceived ?? 0), 0)) }),
    });
  return (
    <ul
      class={cx('jx-kpis', cards.length === 5 && 'is-5')}
      style={{ '--n': cards.length }}
      aria-label={t('jx.kpi.title')}
    >
      {cards.map((c, i) => (
        <li key={c.id} class={cx('jx-kpi', c.scoped && ranged && 'is-scoped')} style={{ '--i': i, '--c': c.color }}>
          <span class="jx-kpi-label">
            {c.label}
            {c.scoped && ranged && (
              <small class="jx-kpi-scope" title={t('jx.kpi.scope')}>
                {t('jx.kpi.scopeShort')}
              </small>
            )}
          </span>
          <b class="jx-kpi-value">{c.value}</b>
          <span class="jx-kpi-foot">
            {c.delta ? (
              <>
                <Delta from={c.delta[0]} to={c.delta[1]} nf={nf} />
                {c.vs && <span class="jx-kpi-hint">{c.vs}</span>}
              </>
            ) : null}
            {c.hint && <span class="jx-kpi-hint">{c.hint}</span>}
          </span>
          <Spark values={c.spark} color={c.color} />
        </li>
      ))}
    </ul>
  );
}
