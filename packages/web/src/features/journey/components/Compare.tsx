import { useMemo, useState } from 'preact/hooks';
import { useApp } from '../../../app/ctx';
import { numberFmt } from '../../admin/shared/format';
import { compare, sameSpan, type YearSummary } from '../../../data/aggregate';
import { seriesTable } from '../lib/a11y';
import { CatChart } from './CatChart';
import type { Cat, CatSeries } from './CatChart.types';
import { JIcon } from './icons';
import { ChartCard, Delta, Seg, seriesColor } from './parts';
import { cx } from '../../../utils/cx';
import { compact } from '../lib/scale';
import { fmtMonthShort, fmtWeekday } from '../lib/time';
import { languageShift } from '../model/years';
import { monthsOfYear } from '../model/data';
import { MANY_YEARS, YearSelect } from '../../../ui/YearSelect';

const PCT = new Set(['nightPct', 'weekendPct']);
const LOWER_IS_BETTER = new Set(['deletions']);

/** The two sides of a comparison, as year keys. */
export type Pair = readonly [string, string];

/** The pair after one side chooses a year. The two sides never show the same one: choosing the year of the other side swaps them. */
export const choose = ([a, b]: Pair, side: 0 | 1, key: string): Pair => {
  if (key === (side === 0 ? b : a)) return [b, a];
  return side === 0 ? [key, b] : [a, key];
};

/** Each side has its own colour, whatever its year, from the choice down to the charts. */
const SIDE_COLORS = [seriesColor(0), seriesColor(1)] as const;

/** Two years laid over each other: the months, the hours and the days of the week of both, how each figure changed, and where the languages moved. It takes two years or more. */
export function CompareYears({ list }: { list: YearSummary[] }) {
  const { t, locale } = useApp();
  const nf = useMemo(() => numberFmt(locale), [locale]);
  // The two latest years with data.
  const [[a, b], setPair] = useState<Pair>([
    (list[list.length - 2] as YearSummary).key,
    (list[list.length - 1] as YearSummary).key,
  ]);
  const ya = list.find((y) => y.key === a) as YearSummary;
  const yb = list.find((y) => y.key === b) as YearSummary;
  const [ca, cb] = SIDE_COLORS;
  const optionsFor = (other: string) =>
    [...list]
      .reverse()
      .map((y) => ({ value: y.key, label: y.year, title: y.key === other ? t('jx.cmp.taken') : undefined }));
  const side = (i: 0 | 1, value: string, other: string) => {
    const label = t(i === 0 ? 'journey.compare.a' : 'journey.compare.b');
    const pick = (v: string) => setPair((p) => choose(p, i, v));
    return list.length > MANY_YEARS ? (
      <YearSelect label={label} value={value} options={optionsFor(other)} onChange={pick} />
    ) : (
      <Seg label={label} value={value} options={optionsFor(other)} onChange={pick} />
    );
  };
  const rows = useMemo(() => compare(ya, yb), [ya, yb]);
  // A year under way is compared with the same days of the other one, and only in what comes from the days.
  const running = yb.until ? yb : ya.until ? ya : undefined;
  const va = running ? sameSpan(ya, running) : ya;
  const vb = running ? sameSpan(yb, running) : yb;

  const months: Cat[] = Array.from({ length: 12 }, (_, m) => ({
    key: String(m),
    label: fmtMonthShort(m, locale),
    long: new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, m, 1))),
  }));
  const ma = monthsOfYear(va);
  const mb = monthsOfYear(vb);
  const mSeries: CatSeries[] = [
    { key: 'a', name: ya.year, color: ca, values: ma },
    { key: 'b', name: yb.year, color: cb, values: mb },
  ];
  const diff: CatSeries[] = [
    {
      key: 'delta',
      name: `${yb.year} − ${ya.year}`,
      color: 'var(--jx-up)',
      values: months.map((_, m) => (ma[m] === null && mb[m] === null ? null : (mb[m] ?? 0) - (ma[m] ?? 0))),
    },
  ];
  const hours: Cat[] = Array.from({ length: 24 }, (_, h) => ({
    key: String(h),
    label: String(h).padStart(2, '0'),
    long: `${String(h).padStart(2, '0')}:00`,
  }));
  const hSeries: CatSeries[] = [
    { key: 'a', name: ya.year, color: ca, values: ya.hours },
    { key: 'b', name: yb.year, color: cb, values: yb.hours },
  ];
  const days: Cat[] = Array.from({ length: 7 }, (_, d) => ({
    key: String(d),
    label: fmtWeekday(d, locale, 'short'),
    long: fmtWeekday(d, locale, 'long'),
  }));
  const dSeries: CatSeries[] = [
    { key: 'a', name: ya.year, color: ca, values: va.weekdays },
    { key: 'b', name: yb.year, color: cb, values: vb.weekdays },
  ];
  const shift = useMemo(() => languageShift(ya, yb, 8), [ya, yb]);
  const lc: Cat[] = shift.map((s) => ({
    key: s.name,
    label: s.name.length > 9 ? `${s.name.slice(0, 8)}…` : s.name,
    long: s.name,
  }));
  const lSeries: CatSeries[] = [
    {
      key: 'shift',
      name: t('jx.cmp.points'),
      color: 'var(--jx-up)',
      values: shift.map((s) => Math.round(s.delta * 10) / 10),
    },
  ];
  const maxRow = (r: { a: number; b: number }) => Math.max(1, r.a, r.b);
  const sep = (n: number) => `${nf.format(Math.round(n))}`;

  const change = (r: (typeof rows)[number]): string =>
    Math.round(r.ch.abs) === 0
      ? t('jx.same')
      : `${r.ch.abs > 0 ? '+' : '−'}${nf.format(Math.abs(Math.round(r.ch.abs)))}${r.ch.pct ? ` (${r.ch.pct > 0 ? '+' : '−'}${Math.abs(r.ch.pct)} %)` : ''}`;
  const table = {
    head: [t('journey.compare.figure'), ya.year, yb.year, t('journey.compare.change')],
    rows: rows.map((r) => [
      t(`journey.cmp.${r.id}`),
      `${sep(r.a)}${PCT.has(r.id) ? ' %' : ''}`,
      `${sep(r.b)}${PCT.has(r.id) ? ' %' : ''}`,
      change(r),
    ]),
  };
  const head = rows[0] as { a: number; b: number };
  return (
    <div class="jx-compare">
      <div class="jx-cmp-pick card">
        <div class="jx-cmp-who" style={{ '--c': ca }}>
          <span class="eyebrow">{t('journey.compare.a')}</span>
          {side(0, a, b)}
        </div>
        <button
          type="button"
          class="btn btn-outline btn-icon"
          aria-label={t('jx.cmp.swap')}
          title={t('jx.cmp.swap')}
          onClick={() => setPair([b, a])}
        >
          <JIcon name="swap" />
        </button>
        <div class="jx-cmp-who" style={{ '--c': cb }}>
          <span class="eyebrow">{t('journey.compare.b')}</span>
          {side(1, b, a)}
        </div>
      </div>
      <section class="jx-cmp-hero card" aria-label={t('jx.cmp.hero')}>
        <div class="jx-cmp-num" style={{ '--c': ca }}>
          <span>{ya.year}</span>
          <b>{nf.format(head.a)}</b>
        </div>
        <div class="jx-cmp-vs">
          <Delta from={head.a} to={head.b} nf={nf} />
          <small>{t('jx.tl.commits')}</small>
        </div>
        <div class="jx-cmp-num" style={{ '--c': cb }}>
          <span>{yb.year}</span>
          <b>{nf.format(head.b)}</b>
        </div>
      </section>
      {running && <p class="jx-same muted">{t('jx.cmp.running', { year: running.year })}</p>}
      <div class="jx-grid">
        <ChartCard
          title={t('jx.cmp.months')}
          sub={t('jx.cmp.monthsSub')}
          class="jx-span2"
          table={seriesTable(
            t('jx.col.month'),
            months.map((m) => m.long),
            mSeries.map((s) => ({ name: s.name, values: s.values })),
            (n) => nf.format(n),
          )}
        >
          <CatChart
            label={t('jx.cmp.months')}
            cats={months}
            series={mSeries}
            mode="lines"
            curve="monotone"
            h={240}
            fmt={sep}
            axisFmt={(n) => compact(n, locale)}
            idle={t('jx.idle')}
            rowSub={(c, s) =>
              s === mSeries[1] && ma[c] !== null && mb[c] !== null
                ? (() => {
                    const d = (mb[c] as number) - (ma[c] as number);
                    return {
                      sub: d === 0 ? t('jx.same') : `${d > 0 ? '+' : '−'}${nf.format(Math.abs(d))}`,
                      tone: d > 0 ? 'up' : d < 0 ? 'down' : undefined,
                    } as const;
                  })()
                : null
            }
          />
          <h3 class="jx-sub">{t('jx.cmp.diff')}</h3>
          <CatChart
            label={t('jx.cmp.diff')}
            cats={months}
            series={diff}
            mode="bars"
            diverge
            h={150}
            fmt={(n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${nf.format(Math.abs(Math.round(n)))}`}
            axisFmt={(n) => compact(n, locale)}
            idle={t('jx.idle')}
            legend={false}
          />
        </ChartCard>
        <ChartCard title={t('jx.cmp.figures')} class="jx-span2" table={table}>
          <div class="jx-table jx-cmp-table" role="region" aria-label={t('jx.cmp.figures')} tabIndex={0}>
            <table class="table">
              <thead>
                <tr>
                  <th scope="col">{t('journey.compare.figure')}</th>
                  <th scope="col" class="text-end">
                    {ya.year}
                  </th>
                  <th scope="col" class="text-end">
                    {yb.year}
                  </th>
                  <th scope="col" class="jx-cmp-bars">
                    <span class="sr">{t('jx.cmp.bars')}</span>
                  </th>
                  <th scope="col" class="text-end">
                    {t('journey.compare.change')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">{t(`journey.cmp.${r.id}`)}</th>
                    <td class="text-end">
                      {sep(r.a)}
                      {PCT.has(r.id) ? ' %' : ''}
                    </td>
                    <td class="text-end">
                      {sep(r.b)}
                      {PCT.has(r.id) ? ' %' : ''}
                    </td>
                    <td class="jx-cmp-bars" aria-hidden="true">
                      <span class="jx-meter">
                        <i style={{ width: `${(r.a / maxRow(r)) * 100}%`, '--c': ca }} />
                      </span>
                      <span class="jx-meter">
                        <i style={{ width: `${(r.b / maxRow(r)) * 100}%`, '--c': cb }} />
                      </span>
                    </td>
                    <td class="text-end">
                      <Delta from={r.a} to={r.b} nf={nf} invert={LOWER_IS_BETTER.has(r.id)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
        {!running && (
          <ChartCard
            title={t('journey.hours')}
            table={seriesTable(
              t('jx.col.hour'),
              hours.map((h) => h.label),
              hSeries.map((s) => ({ name: s.name, values: s.values })),
              (n) => nf.format(n),
            )}
          >
            <CatChart
              label={t('journey.hours')}
              cats={hours}
              series={hSeries}
              mode="lines"
              curve="monotone"
              h={210}
              fmt={sep}
              axisFmt={(n) => compact(n, locale)}
              idle={t('jx.idle')}
            />
          </ChartCard>
        )}
        <ChartCard
          title={t('journey.weekdays')}
          class={running ? 'jx-span2' : undefined}
          table={seriesTable(
            t('jx.col.day'),
            days.map((d) => d.long),
            dSeries.map((s) => ({ name: s.name, values: s.values })),
            (n) => nf.format(n),
          )}
        >
          <CatChart
            label={t('journey.weekdays')}
            cats={days}
            series={dSeries}
            mode="bars"
            h={210}
            fmt={sep}
            axisFmt={(n) => compact(n, locale)}
            idle={t('jx.idle')}
          />
        </ChartCard>
        {!running && (
          <ChartCard
            title={t('jx.cmp.langs')}
            sub={t('jx.cmp.langsSub')}
            class="jx-span2"
            table={{
              head: [t('journey.languages'), ya.year, yb.year, t('jx.cmp.points')],
              rows: shift.map((s) => [
                s.name,
                `${Math.round(s.a * 10) / 10} %`,
                `${Math.round(s.b * 10) / 10} %`,
                `${s.delta > 0 ? '+' : ''}${Math.round(s.delta * 10) / 10}`,
              ]),
            }}
          >
            {shift.length ? (
              <CatChart
                label={t('jx.cmp.langs')}
                cats={lc}
                series={lSeries}
                mode="bars"
                diverge
                h={210}
                fmt={(n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)} ${t('jx.cmp.pp')}`}
                axisFmt={(n) => `${n}`}
                idle={t('jx.idle')}
                legend={false}
              />
            ) : (
              <p class="muted">{t('jx.nodata')}</p>
            )}
          </ChartCard>
        )}
      </div>
    </div>
  );
}
void cx;
