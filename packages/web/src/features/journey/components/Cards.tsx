import { useMemo, useState } from 'preact/hooks';
import { useApp } from '../../../app/ctx';
import { numberFmt } from '../../admin/shared/format';
import { METRIC_KEYS, metricOf, sameSpan, type YearSummary } from '../../../data/aggregate';
import type { MetricKey } from '../../../data/aggregate.types';
import { seriesTable } from '../lib/a11y';
import { CatChart } from './CatChart';
import type { Cat, CatPin, CatSeries } from './CatChart.types';
import type { Pin } from '../model/model.types';
import { ChartCard, OTHER_COLOR, Seg, changeText, seriesColor } from './parts';
import { cx } from '../../../utils/cx';
import { compact } from '../lib/scale';
import { fmtMonthShort, fmtWeekday } from '../lib/time';
import { YEARS_IN_LINES, hoursOf, languageStream, monthlyByYear, networkTop, repoStack } from '../model/years';

const pct = (
  a: number,
  b: number,
  nf: Intl.NumberFormat,
  same: string,
): { sub: string; tone?: 'up' | 'down' } | null => {
  if (a === 0 && b === 0) return null;
  const { text, dir } = changeText(a, b, nf, same);
  return { sub: text, ...(dir === 'flat' ? {} : { tone: dir }) };
};
const useNf = () => {
  const { locale } = useApp();
  return useMemo(() => numberFmt(locale), [locale]);
};
const colorOf = (list: YearSummary[], key: string) =>
  seriesColor(
    Math.max(
      0,
      list.findIndex((y) => y.key === key),
    ),
  );

interface Common {
  list: YearSummary[];
  years: ReadonlySet<string>;
  pin: Pin | null;
  onPin: (p: Pin | null) => void;
}

/** Each year as a line over the twelve months, so the shape of the years can be laid over each other. */
export function YearOverYear({ list, years, pin, onPin }: Common) {
  const { t, locale, cfg } = useApp();
  const nf = useNf();
  const compared = cfg.comparePrevious !== false;
  const all = useMemo(() => monthlyByYear(list, years), [list, years]);
  const data = useMemo(() => all.slice(-YEARS_IN_LINES), [all]);
  const cats: Cat[] = useMemo(
    () =>
      Array.from({ length: 12 }, (_, m) => ({
        key: String(m),
        label: fmtMonthShort(m, locale),
        long: new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(
          new Date(Date.UTC(2024, m, 1)),
        ),
      })),
    [locale],
  );
  const series: CatSeries[] = data.map((d) => ({
    key: d.key,
    name: d.year,
    color: colorOf(list, d.key),
    values: d.values,
  }));
  const peak = useMemo(() => {
    let b: { s: string; m: number; v: number } | null = null;
    for (const d of data)
      d.values.forEach((v, m) => {
        if (v !== null && (!b || v > b.v)) b = { s: d.key, m, v };
      });
    return b as { s: string; m: number; v: number } | null;
  }, [data]);
  const cp: CatPin | null = pin?.kind === 'month' ? { cat: pin.m, series: pin.key } : null;
  const table = seriesTable(
    t('jx.col.month'),
    cats.map((c) => c.long),
    series.map((s) => ({ name: s.name, values: s.values })),
    (n) => nf.format(n),
  );
  return (
    <ChartCard
      title={t('jx.yoy.title')}
      sub={all.length > data.length ? t('jx.yoy.subLatest', { n: data.length }) : t('jx.yoy.sub')}
      table={table}
    >
      <CatChart
        label={t('jx.yoy.title')}
        cats={cats}
        series={series}
        mode="lines"
        curve="monotone"
        h={250}
        fmt={(n) => nf.format(Math.round(n))}
        axisFmt={(n) => compact(n, locale)}
        idle={t('jx.idle')}
        pin={cp}
        onPin={(p) =>
          onPin(p ? { kind: 'month', key: p.series ?? (series[series.length - 1] as CatSeries).key, m: p.cat } : null)
        }
        rowSub={(c, s) => {
          const i = series.indexOf(s);
          const until = data[i] && list.find((y) => y.key === data[i]!.key)?.until;
          if (!compared || (until && c >= Number(until.slice(5, 7)) - 1)) return null;
          const prev = series[i - 1];
          const a = prev?.values[c];
          const b = s.values[c];
          return prev && a !== null && a !== undefined && b !== null && b !== undefined
            ? pct(a, b, nf, t('jx.same'))
            : null;
        }}
        notes={peak ? [{ cat: peak.m, series: peak.s, text: t('jx.peak', { n: nf.format(peak.v) }) }] : []}
        summary={t('jx.yoy.summary', { n: series.length })}
      />
    </ChartCard>
  );
}

/** One figure per year as bars, and the figure can be changed. */
export function YearBars({ list, years, pin, onPin }: Common) {
  const { t, cfg } = useApp();
  const nf = useNf();
  const compared = cfg.comparePrevious !== false;
  const [metric, setMetric] = useState<MetricKey>('commits');
  const ys = list.filter((y) => years.has(y.key));
  const cats: Cat[] = ys.map((y) => ({ key: y.key, label: y.year, long: y.year }));
  const series: CatSeries[] = [
    {
      key: metric,
      name: t(`journey.metric.${metric}`),
      color: 'var(--jx-c1)',
      values: ys.map((y) => metricOf(y, metric)),
    },
    ...(metric === 'reviewsGiven'
      ? [
          {
            key: 'received',
            name: t('journey.received'),
            color: 'var(--jx-c3)',
            values: ys.map((y) => y.reviewsReceived ?? 0),
          },
        ]
      : []),
  ];
  const cp: CatPin | null = pin?.kind === 'year' ? { cat: ys.findIndex((y) => y.key === pin.key), series: null } : null;
  const table = seriesTable(
    t('jx.col.year'),
    cats.map((c) => c.label),
    series.map((s) => ({ name: s.name, values: s.values })),
    (n) => nf.format(n),
  );
  const running = compared ? ys.find((y, i) => i > 0 && y.until) : undefined;
  return (
    <ChartCard
      title={t('jx.years.title')}
      sub={
        running
          ? t('jx.years.running', { year: running.year, prev: ys[ys.indexOf(running) - 1]!.year })
          : t('jx.years.sub')
      }
      table={table}
      tools={
        <div class="jx-metric">
          <select
            class="form-select form-select-sm"
            aria-label={t('journey.metric')}
            value={metric}
            onChange={(e) => setMetric((e.target as HTMLSelectElement).value as MetricKey)}
          >
            {METRIC_KEYS.map((k) => (
              <option key={k} value={k}>
                {t(`journey.metric.${k}`)}
              </option>
            ))}
          </select>
        </div>
      }
    >
      <CatChart
        label={t('jx.years.title')}
        cats={cats}
        series={series}
        mode="bars"
        h={230}
        labels
        fmt={(n) => nf.format(Math.round(n))}
        axisFmt={(n) => compact(n, nf.resolvedOptions().locale)}
        idle={t('jx.idle')}
        pin={cp && cp.cat >= 0 ? cp : null}
        onPin={(p) => onPin(p ? { kind: 'year', key: (ys[p.cat] as YearSummary).key } : null)}
        rowSub={(c, s) => {
          if (!compared || s.key !== metric || c <= 0) return null;
          const y = ys[c] as YearSummary;
          const before = ys[c - 1] as YearSummary;
          // A year under way: only what comes from the days can be measured against the same days of the one before.
          if (y.until)
            return metric === 'commits' || metric === 'activeDays' || metric === 'streak'
              ? pct(metricOf(sameSpan(before, y), metric), metricOf(y, metric), nf, t('jx.same'))
              : null;
          return pct(s.values[c - 1] as number, s.values[c] as number, nf, t('jx.same'));
        }}
        summary={t('jx.years.summary')}
      />
    </ChartCard>
  );
}

/** How the languages changed from year to year: a stream (centred), a stack, or the share of each. */
export function Languages({ list, years, pin, onPin }: Common) {
  const { t, locale, cfg } = useApp();
  const nf = useNf();
  const compared = cfg.comparePrevious !== false;
  const [view, setView] = useState<'stream' | 'stack' | 'share'>('stream');
  const ls = useMemo(() => languageStream(list, years, 7, t('s.languages.other')), [list, years, locale]);
  const other = t('s.languages.other');
  const cats: Cat[] = ls.years.map((y) => ({ key: y.key, label: y.year, long: y.year }));
  const one = cats.length < 2;
  const src = view === 'share' ? ls.share : ls.lines;
  const series: CatSeries[] = ls.names.map((n, i) => ({
    key: n,
    name: n,
    color: n === other ? OTHER_COLOR : seriesColor(i),
    values: src[n] as number[],
  }));
  const fmt =
    view === 'share' ? (n: number) => `${Math.round(n * 10) / 10} %` : (n: number) => compact(Math.round(n), locale);
  const cp: CatPin | null =
    pin?.kind === 'lang' && pin.year ? { cat: ls.years.findIndex((y) => y.key === pin.year), series: pin.name } : null;
  const table = seriesTable(
    t('jx.col.year'),
    cats.map((c) => c.label),
    series.map((s) => ({ name: s.name, values: s.values })),
    (n) => (view === 'share' ? `${Math.round(n * 10) / 10} %` : nf.format(Math.round(n))),
  );
  return (
    <ChartCard
      title={t('journey.languages')}
      sub={t('jx.lang.sub')}
      table={table}
      tools={
        <Seg
          small
          label={t('jx.lang.view')}
          value={view}
          onChange={setView}
          options={[
            { value: 'stream', label: t('jx.lang.stream') },
            { value: 'stack', label: t('jx.lang.stack') },
            { value: 'share', label: t('jx.lang.share') },
          ]}
        />
      }
    >
      <CatChart
        label={t('journey.languages')}
        cats={cats}
        series={series}
        h={250}
        mode={one ? 'stack' : 'stream'}
        offset={view === 'stream' ? 'silhouette' : view === 'share' ? 'expand' : 'zero'}
        edge={!one}
        curve="monotone"
        fmt={fmt}
        axisFmt={fmt}
        idle={t('jx.idle')}
        total={view !== 'share'}
        sort
        pin={cp && cp.cat >= 0 ? cp : null}
        onPin={(p) =>
          onPin(
            p
              ? {
                  kind: 'lang',
                  name: p.series ?? series[0]?.name ?? '',
                  year: (ls.years[p.cat] as { key: string }).key,
                }
              : null,
          )
        }
        rowSub={(c, s) => {
          if (!compared || c === 0 || view === 'share' || list.find((y) => y.key === ls.years[c]?.key)?.until)
            return null;
          return pct((s.values[c - 1] as number) ?? 0, (s.values[c] as number) ?? 0, nf, t('jx.same'));
        }}
        summary={t('jx.lang.summary')}
      />
    </ChartCard>
  );
}

/** The hours of the day and the days of the week. The days come from the daily commits of the stretch that is selected; the hours from the whole years. */
export function Rhythm({ list, years, weekdays, pin, onPin, scope }: Common & { weekdays: number[]; scope: string }) {
  const { t, locale } = useApp();
  const nf = useNf();
  const hours = useMemo(() => hoursOf(list, years), [list, years]);
  const hc: Cat[] = hours.map((_, h) => ({
    key: String(h),
    label: String(h).padStart(2, '0'),
    long: `${String(h).padStart(2, '0')}:00 – ${String(h).padStart(2, '0')}:59`,
  }));
  const dc: Cat[] = weekdays.map((_, d) => ({
    key: String(d),
    label: fmtWeekday(d, locale, 'short'),
    long: fmtWeekday(d, locale, 'long'),
  }));
  const hp = hours.indexOf(Math.max(...hours));
  const hsum = hours.reduce((a, b) => a + b, 0);
  const dsum = weekdays.reduce((a, b) => a + b, 0);
  const share = (v: number, sum: number) => (sum ? `${Math.round((v / sum) * 1000) / 10} %` : '');
  const ht = seriesTable(
    t('jx.col.hour'),
    hc.map((c) => c.label),
    [{ name: t('jx.tl.commits'), values: hours }],
    (n) => nf.format(n),
  );
  const dt = seriesTable(
    t('jx.col.day'),
    dc.map((c) => c.long),
    [{ name: t('jx.tl.commits'), values: weekdays }],
    (n) => nf.format(n),
  );
  return (
    <div class="jx-pair">
      <ChartCard title={t('journey.hours')} sub={t('jx.hours.sub')} table={ht} class="jx-hours">
        <CatChart
          label={t('journey.hours')}
          cats={hc}
          series={[{ key: 'h', name: t('jx.tl.commits'), color: 'var(--jx-c4)', values: hours }]}
          mode="bars"
          h={210}
          fmt={(n) => nf.format(n)}
          axisFmt={(n) => compact(n, locale)}
          idle={t('jx.idle')}
          tint={(h) => h < 5 || h >= 21}
          pin={pin?.kind === 'hour' ? { cat: pin.h, series: null } : null}
          onPin={(p) => onPin(p ? { kind: 'hour', h: p.cat } : null)}
          rowSub={(c) => ({ sub: share(hours[c] as number, hsum) })}
          notes={hsum ? [{ cat: hp, series: 'h', text: t('jx.peak', { n: `${String(hp).padStart(2, '0')}h` }) }] : []}
          summary={t('jx.hours.summary')}
        />
        <p class="jx-note-line">
          <span class="jx-swatch is-tint" aria-hidden="true" />
          {t('jx.hours.night')}
        </p>
      </ChartCard>
      <ChartCard title={t('journey.weekdays')} sub={scope} table={dt} class="jx-days">
        <CatChart
          label={t('journey.weekdays')}
          cats={dc}
          series={[{ key: 'd', name: t('jx.tl.commits'), color: 'var(--jx-c3)', values: weekdays }]}
          mode="bars"
          h={210}
          labels
          fmt={(n) => nf.format(n)}
          axisFmt={(n) => compact(n, locale)}
          idle={t('jx.idle')}
          tint={(d) => d >= 5}
          pin={pin?.kind === 'weekday' ? { cat: pin.d, series: null } : null}
          onPin={(p) => onPin(p ? { kind: 'weekday', d: p.cat } : null)}
          rowSub={(c) => ({ sub: share(weekdays[c] as number, dsum) })}
          summary={t('jx.days.summary')}
        />
        <p class="jx-note-line">
          <span class="jx-swatch is-tint" aria-hidden="true" />
          {t('jx.days.weekend')}
        </p>
      </ChartCard>
    </div>
  );
}

/** Reviews given and received each year, and the people the person works with the most. */
export function Collab({ list, years, pin, onPin }: Common) {
  const { t, locale } = useApp();
  const nf = useNf();
  const ys = list.filter((y) => years.has(y.key));
  const cats: Cat[] = ys.map((y) => ({ key: y.key, label: y.year, long: y.year }));
  const series: CatSeries[] = [
    { key: 'given', name: t('journey.given'), color: 'var(--jx-c1)', values: ys.map((y) => y.reviewsGiven) },
    { key: 'received', name: t('journey.received'), color: 'var(--jx-c3)', values: ys.map((y) => y.reviewsReceived) },
  ];
  const people = useMemo(() => networkTop(list, years, 8), [list, years]);
  const max = Math.max(1, ...people.map((p) => p.count));
  const cp: CatPin | null = pin?.kind === 'year' ? { cat: ys.findIndex((y) => y.key === pin.key), series: null } : null;
  const table = seriesTable(
    t('jx.col.year'),
    cats.map((c) => c.label),
    series.map((s) => ({ name: s.name, values: s.values })),
    (n) => nf.format(n),
  );
  return (
    <ChartCard title={t('journey.collab')} sub={t('jx.collab.sub')} table={table} class="jx-collab">
      <div class={cx('jx-split', !people.length && 'is-one')}>
        <CatChart
          label={t('journey.collab')}
          cats={cats}
          series={series}
          mode="bars"
          h={220}
          fmt={(n) => nf.format(Math.round(n))}
          axisFmt={(n) => compact(n, locale)}
          idle={t('jx.idle')}
          pin={cp && cp.cat >= 0 ? cp : null}
          onPin={(p) => onPin(p ? { kind: 'year', key: (ys[p.cat] as YearSummary).key } : null)}
          sort={false}
          summary={t('jx.collab.summary')}
        />
        {people.length > 0 && (
          <div class="jx-people">
            <h3 class="eyebrow">{t('jx.collab.people')}</h3>
            <ol>
              {people.map((p, i) => (
                <li key={p.login}>
                  <span class="jx-person" title={p.login}>
                    {p.login}
                  </span>
                  <span class="jx-meter" aria-hidden="true">
                    <i style={{ width: `${(p.count / max) * 100}%`, '--c': seriesColor(i) }} />
                  </span>
                  <b>{nf.format(p.count)}</b>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </ChartCard>
  );
}

/** Commits per repository and year, with the repositories chosen in the filters. */
export function Repos({ list, years, repos, pin, onPin }: Common & { repos: ReadonlySet<string> }) {
  const { t, locale } = useApp();
  const nf = useNf();
  const other = t('s.languages.other');
  const rs = useMemo(() => repoStack(list, years, repos, 7, other), [list, years, repos, other]);
  const cats: Cat[] = rs.years.map((y) => ({ key: y.key, label: y.year, long: y.year }));
  const series: CatSeries[] = rs.names.map((n, i) => ({
    key: n,
    name: n,
    color: n === other ? OTHER_COLOR : seriesColor(i),
    values: rs.values[n] as number[],
  }));
  const cp: CatPin | null =
    pin?.kind === 'repo' && pin.year ? { cat: rs.years.findIndex((y) => y.key === pin.year), series: pin.name } : null;
  const totals = series
    .map((s) => ({ s, sum: (s.values as number[]).reduce((a, b) => a + b, 0) }))
    .sort((a, b) => b.sum - a.sum);
  const max = Math.max(1, ...totals.map((x) => x.sum));
  const table = seriesTable(
    t('jx.col.year'),
    cats.map((c) => c.label),
    series.map((s) => ({ name: s.name, values: s.values })),
    (n) => nf.format(n),
  );
  return (
    <ChartCard
      title={t('journey.repos')}
      sub={repos.size ? t('jx.repos.filtered', { n: repos.size }) : t('jx.repos.sub')}
      table={table}
      class="jx-repos"
    >
      <div class="jx-split">
        <CatChart
          label={t('journey.repos')}
          cats={cats}
          series={series}
          mode="stack"
          h={240}
          total
          fmt={(n) => nf.format(Math.round(n))}
          axisFmt={(n) => compact(n, locale)}
          idle={t('jx.idle')}
          legend={false}
          pin={cp && cp.cat >= 0 ? cp : null}
          onPin={(p) =>
            onPin(
              p
                ? {
                    kind: 'repo',
                    name: p.series ?? series[0]?.name ?? '',
                    year: (rs.years[p.cat] as { key: string }).key,
                  }
                : null,
            )
          }
          summary={t('jx.repos.summary')}
        />
        <div class="jx-people">
          <h3 class="eyebrow">{t('jx.repos.rank')}</h3>
          <ol>
            {totals.slice(0, 8).map(({ s, sum }) => (
              <li key={s.key}>
                <button
                  type="button"
                  class="jx-person is-link"
                  title={s.name}
                  onClick={() =>
                    s.name !== other &&
                    onPin(
                      pin?.kind === 'repo' && pin.name === s.name && !pin.year
                        ? null
                        : { kind: 'repo', name: s.name, year: null },
                    )
                  }
                >
                  <i class="jx-swatch" style={{ '--c': s.color }} aria-hidden="true" />
                  {s.name}
                </button>
                <span class="jx-meter" aria-hidden="true">
                  <i style={{ width: `${(sum / max) * 100}%`, '--c': s.color }} />
                </span>
                <b>{nf.format(sum)}</b>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </ChartCard>
  );
}
