import type { ComponentChildren } from 'preact';
import { useMemo } from 'preact/hooks';
import type { WrappedBundle } from '@git-wrapped/core';
import { useApp } from '../../../app/ctx';
import { numberFmt } from '../../admin/shared/format';
import { hrefs } from '../../../app/route';
import { sameSpan, type YearSummary } from '../../../data/aggregate';
import { breakParts } from '../../../story/shared/util';
import { yearArchetype } from '../../../ui/labels';
import { LinkButton } from '../../../ui/kit';
import { bucketize, isoOf, ord, rangeStats, topStreaks } from '../model/data';
import type { DaySeries, RangeStats } from '../model/data.types';
import type { Win } from '../lib/brush.types';
import { Drawer } from './Drawer';
import { JIcon } from './icons';
import type { Pin } from '../model/model.types';
import { Delta, Spark } from './parts';
import { cx } from '../../../utils/cx';
import { compact } from '../lib/scale';
import { fmtDate, fmtMonthShort, fmtRange, fmtWeekday } from '../lib/time';

export interface DetailCtx {
  list: YearSummary[];
  years: ReadonlySet<string>;
  ds: DaySeries;
  bundles: Record<string, WrappedBundle>;
  sel: Win | null;
  stats: RangeStats;
}
export interface DetailModel {
  eyebrow: string;
  title: string;
  prev?: Pin | null;
  next?: Pin | null;
  body: ComponentChildren;
  position?: string;
}

const Facts = ({ rows }: { rows: [string, ComponentChildren][] }) => (
  <dl class="jx-facts">
    {rows
      .filter((r) => r[1] !== null && r[1] !== undefined && r[1] !== '')
      .map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
  </dl>
);
const Big = ({
  value,
  unit,
  delta,
  nf,
  note,
}: {
  value: string;
  unit?: string;
  delta?: [number, number];
  nf: Intl.NumberFormat;
  note?: string;
}) => (
  <div class="jx-big">
    <b>{value}</b>
    {unit && <span>{unit}</span>}
    {delta && <Delta from={delta[0]} to={delta[1]} nf={nf} />}
    {note && <small>{note}</small>}
  </div>
);

/** What the detail panel shows for the pinned item: a headline figure, how it compares, its shape around it and the way on to the next or previous one. */
export function useDetailModel(pin: Pin | null, c: DetailCtx): DetailModel | null {
  const { t, locale, cfg } = useApp();
  const compared = cfg.comparePrevious !== false;
  const nf = useMemo(() => numberFmt(locale), [locale]);
  const ycol = (k: string) =>
    `var(--jx-c${
      (Math.max(
        0,
        c.list.findIndex((y) => y.key === k),
      ) %
        8) +
      1
    })`;
  const ysel = c.list.filter((y) => c.years.has(y.key));
  const month = (y: YearSummary, m: number) =>
    Object.entries(y.days).reduce((a, [d, n]) => (Number(d.slice(5, 7)) - 1 === m ? a + n : a), 0);
  const yearOfOrd = (o: number) => c.list.find((y) => o >= ord(y.start) && o <= ord(y.end));
  const link = (y: YearSummary | undefined) =>
    y ? (
      <LinkButton variant="primary" icon="play" href={hrefs.wrapped(y.key)}>
        {t('journey.openYear', { year: y.year })}
      </LinkButton>
    ) : null;
  const buckets = useMemo(() => (pin?.kind === 'bucket' ? bucketize(c.ds, pin.g) : []), [pin, c.ds]);

  if (!pin) {
    if (!c.sel) return null;
    const s = c.stats;
    const len = c.sel.b - c.sel.a;
    const before = rangeStats(c.ds, c.sel.a - len, c.sel.a - 1);
    const mx = Math.max(1, ...s.weekdays);
    return {
      eyebrow: t('jx.d.range'),
      title: fmtRange(c.sel.a, c.sel.b - 1, locale),
      body: (
        <>
          <Big
            nf={nf}
            value={nf.format(s.commits)}
            unit={t('jx.tl.commits').toLowerCase()}
            delta={compared && before.days === len ? [before.commits, s.commits] : undefined}
            note={compared && before.days === len ? t('jx.d.vsBefore') : undefined}
          />
          <Facts
            rows={[
              [t('jx.kpi.active'), `${nf.format(s.activeDays)} / ${nf.format(s.days)}`],
              [t('jx.kpi.perActive'), nf.format(Math.round(s.perActiveDay * 10) / 10)],
              [t('jx.kpi.streak'), s.streak ? t('jx.kpi.days', { n: s.streak.len }) : null],
              [
                t('jx.kpi.busiest'),
                s.busiest ? `${nf.format(s.busiest.n)} · ${fmtDate(s.busiest.o, locale, 'dayMonth')}` : null,
              ],
            ]}
          />
          <h3 class="eyebrow">{t('journey.weekdays')}</h3>
          <ul class="jx-minibars">
            {s.weekdays.map((v, d) => (
              <li key={d}>
                <span>{fmtWeekday(d, locale, 'short')}</span>
                <span class="jx-meter" aria-hidden="true">
                  <i style={{ width: `${(v / mx) * 100}%`, '--c': 'var(--jx-c3)' }} />
                </span>
                <b>{nf.format(v)}</b>
              </li>
            ))}
          </ul>
        </>
      ),
    };
  }

  switch (pin.kind) {
    case 'day': {
      const i = pin.o - c.ds.start;
      const n = c.ds.counts[i] ?? 0;
      const y = yearOfOrd(pin.o);
      const active = y
        ? Object.values(y.days)
            .filter((v) => v > 0)
            .sort((a, b) => b - a)
        : [];
      const rank = n > 0 ? active.indexOf(n) + 1 : 0;
      const run = topStreaks(c.ds, 999).find((r) => pin.o >= r.a && pin.o <= r.b);
      const around = Array.from({ length: 31 }, (_, k) => {
        const j = i - 15 + k;
        return c.ds.included[j] ? (c.ds.counts[j] as number) : null;
      });
      const ok = (o: number) => c.ds.included[o - c.ds.start];
      const avg = active.length ? active.reduce((a, b) => a + b, 0) / active.length : 0;
      return {
        eyebrow: t('jx.d.day'),
        title: fmtDate(pin.o, locale, 'full'),
        prev: ok(pin.o - 1) ? { kind: 'day', o: pin.o - 1 } : null,
        next: ok(pin.o + 1) ? { kind: 'day', o: pin.o + 1 } : null,
        body: (
          <>
            <Big
              nf={nf}
              value={nf.format(n)}
              unit={t('jx.tl.commits').toLowerCase()}
              delta={avg ? [avg, n] : undefined}
              note={avg ? t('jx.d.vsAvg', { n: nf.format(Math.round(avg * 10) / 10) }) : undefined}
            />
            <Spark values={around} w={280} h={52} color="var(--jx-c1)" label={t('jx.d.around')} />
            <Facts
              rows={[
                [t('jx.cal.rank'), rank ? `#${rank} / ${active.length}` : null],
                [
                  t('jx.kpi.streak'),
                  run && n > 0 ? `${t('jx.kpi.days', { n: run.len })} · ${fmtRange(run.a, run.b, locale)}` : null,
                ],
                [
                  t('jx.d.thisWeek'),
                  `${nf.format([0, 1, 2, 3, 4, 5, 6].reduce((a, k) => a + (c.ds.counts[pin.o - ((pin.o + 3) % 7) + k - c.ds.start] ?? 0), 0))}`,
                ],
              ]}
            />
            {link(y)}
          </>
        ),
      };
    }
    case 'bucket': {
      const k = buckets.findIndex((b) => b.a === pin.a && b.b === pin.b);
      const b = buckets[k];
      if (!b) return null;
      const st = rangeStats(c.ds, b.a, b.b - 1);
      const prevB = buckets[k - 1];
      const nextB = buckets[k + 1];
      const around = buckets.slice(Math.max(0, k - 11), k + 12).map((x) => (x.included ? x.value : null));
      return {
        eyebrow: pin.g === 'week' ? t('jx.d.week') : t('jx.d.month'),
        title: pin.g === 'month' ? fmtDate(b.a, locale, 'monthYear') : fmtRange(b.a, b.b - 1, locale),
        prev: prevB?.included ? { kind: 'bucket', a: prevB.a, b: prevB.b, g: pin.g } : null,
        next: nextB?.included ? { kind: 'bucket', a: nextB.a, b: nextB.b, g: pin.g } : null,
        body: (
          <>
            <Big
              nf={nf}
              value={nf.format(b.value)}
              unit={t('jx.tl.commits').toLowerCase()}
              delta={prevB?.included ? [prevB.value, b.value] : undefined}
              note={prevB?.included ? t('jx.d.vsPrev') : undefined}
            />
            <Spark values={around} w={280} h={52} color="var(--jx-c1)" label={t('jx.d.around')} />
            <Facts
              rows={[
                [t('jx.kpi.active'), `${nf.format(st.activeDays)} / ${nf.format(st.days)}`],
                [
                  t('jx.kpi.busiest'),
                  st.busiest ? `${nf.format(st.busiest.n)} · ${fmtDate(st.busiest.o, locale, 'dayMonth')}` : null,
                ],
                [t('jx.kpi.streak'), st.streak ? t('jx.kpi.days', { n: st.streak.len }) : null],
              ]}
            />
          </>
        ),
      };
    }
    case 'year': {
      const i = ysel.findIndex((y) => y.key === pin.key);
      const y = ysel[i];
      if (!y) return null;
      const p = ysel[i - 1];
      const against = compared && p && (y.until || !y.running) ? (y.until ? sameSpan(p, y) : p) : null;
      const arch = yearArchetype(t, locale, c.bundles, y);
      return {
        eyebrow: arch ?? t('jx.d.year'),
        title: y.year,
        position: `${i + 1} / ${ysel.length}`,
        prev: p ? { kind: 'year', key: p.key } : null,
        next: ysel[i + 1] ? { kind: 'year', key: (ysel[i + 1] as YearSummary).key } : null,
        body: (
          <>
            <Big
              nf={nf}
              value={nf.format(y.commits)}
              unit={t('jx.tl.commits').toLowerCase()}
              delta={against ? [against.commits, y.commits] : undefined}
              note={against ? t(y.until ? 'jx.d.vsSameDays' : 'jx.d.vsYear', { year: against.year }) : undefined}
            />
            <Spark values={ysel.map((x) => x.commits)} w={280} h={52} color={ycol(y.key)} label={t('jx.d.years')} />
            <Facts
              rows={[
                [t('jx.kpi.active'), nf.format(y.activeDays)],
                [t('jx.kpi.streak'), t('jx.kpi.days', { n: y.streak })],
                [t('jx.kpi.lines'), `+${nf.format(y.additions)}`],
                [t('home.sum.repos'), nf.format(y.repos)],
                [t('slide.badges'), nf.format(y.badges)],
                [t('jx.kpi.reviews'), y.reviewsGiven !== null ? nf.format(y.reviewsGiven) : null],
              ]}
            />
            {y.langs.length > 0 && (
              <>
                <h3 class="eyebrow">{t('journey.languages')}</h3>
                <ul class="jx-minibars">
                  {y.langs.slice(0, 5).map((l, k) => (
                    <li key={l.name}>
                      <span title={l.name}>{l.name}</span>
                      <span class="jx-meter" aria-hidden="true">
                        <i style={{ width: `${l.pct}%`, '--c': `var(--jx-c${(k % 8) + 1})` }} />
                      </span>
                      <b>{Math.round(l.pct)} %</b>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {link(y)}
          </>
        ),
      };
    }
    case 'month': {
      const i = ysel.findIndex((y) => y.key === pin.key);
      const y = ysel[i] ?? c.list.find((x) => x.key === pin.key);
      if (!y) return null;
      const v = month(y, pin.m);
      const pv = pin.m > 0 ? month(y, pin.m - 1) : null;
      const same = ysel.map((x) => ({ x, v: month(x, pin.m) }));
      const mn = (m: number) =>
        new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, m, 1)));
      const days = Object.entries(y.days)
        .filter(([d]) => Number(d.slice(5, 7)) - 1 === pin.m)
        .sort((a, b) => b[1] - a[1])[0];
      return {
        eyebrow: t('jx.d.month'),
        title: `${mn(pin.m)} ${y.year}`,
        prev: pin.m > 0 ? { kind: 'month', key: pin.key, m: pin.m - 1 } : null,
        next: pin.m < 11 ? { kind: 'month', key: pin.key, m: pin.m + 1 } : null,
        body: (
          <>
            <Big
              nf={nf}
              value={nf.format(v)}
              unit={t('jx.tl.commits').toLowerCase()}
              delta={pv !== null ? [pv, v] : undefined}
              note={pv !== null ? t('jx.d.vsPrevMonth', { month: fmtMonthShort(pin.m - 1, locale) }) : undefined}
            />
            <Facts
              rows={[
                [
                  t('jx.kpi.busiest'),
                  days ? `${nf.format(days[1])} · ${fmtDate(ord(days[0]), locale, 'dayMonth')}` : null,
                ],
              ]}
            />
            <h3 class="eyebrow">{t('jx.d.sameMonth', { month: fmtMonthShort(pin.m, locale) })}</h3>
            <ul class="jx-minibars">
              {same.map(({ x, v: val }) => (
                <li key={x.key}>
                  <span>{x.year}</span>
                  <span class="jx-meter" aria-hidden="true">
                    <i
                      style={{ width: `${(val / Math.max(1, ...same.map((s) => s.v))) * 100}%`, '--c': ycol(x.key) }}
                    />
                  </span>
                  <b>{nf.format(val)}</b>
                </li>
              ))}
            </ul>
            {link(y)}
          </>
        ),
      };
    }
    case 'hour': {
      const per = ysel.map((y) => ({ y, v: y.hours[pin.h] ?? 0 }));
      const tot = per.reduce((a, r) => a + r.v, 0);
      const all = ysel.reduce((a, y) => a + y.hours.reduce((s, v) => s + v, 0), 0);
      const hh = String(pin.h).padStart(2, '0');
      return {
        eyebrow: t('jx.d.hour'),
        title: `${hh}:00 – ${hh}:59`,
        prev: { kind: 'hour', h: (pin.h + 23) % 24 },
        next: { kind: 'hour', h: (pin.h + 1) % 24 },
        body: (
          <>
            <Big
              nf={nf}
              value={nf.format(tot)}
              unit={t('jx.tl.commits').toLowerCase()}
              note={all ? t('jx.d.share', { n: `${Math.round((tot / all) * 1000) / 10} %` }) : undefined}
            />
            <Spark
              values={Array.from({ length: 24 }, (_, h) => ysel.reduce((a, y) => a + (y.hours[h] ?? 0), 0))}
              w={280}
              h={52}
              color="var(--jx-c4)"
              label={t('journey.hours')}
            />
            <h3 class="eyebrow">{t('jx.d.byYear')}</h3>
            <ul class="jx-minibars">
              {per.map(({ y, v }) => (
                <li key={y.key}>
                  <span>{y.year}</span>
                  <span class="jx-meter" aria-hidden="true">
                    <i style={{ width: `${(v / Math.max(1, ...per.map((r) => r.v))) * 100}%`, '--c': ycol(y.key) }} />
                  </span>
                  <b>{nf.format(v)}</b>
                </li>
              ))}
            </ul>
          </>
        ),
      };
    }
    case 'weekday': {
      const v = c.stats.weekdays[pin.d] ?? 0;
      const all = c.stats.weekdays.reduce((a, b) => a + b, 0);
      return {
        eyebrow: t('jx.d.weekday'),
        title: fmtWeekday(pin.d, locale, 'long'),
        prev: { kind: 'weekday', d: (pin.d + 6) % 7 },
        next: { kind: 'weekday', d: (pin.d + 1) % 7 },
        body: (
          <>
            <Big
              nf={nf}
              value={nf.format(v)}
              unit={t('jx.tl.commits').toLowerCase()}
              note={all ? t('jx.d.share', { n: `${Math.round((v / all) * 1000) / 10} %` }) : undefined}
            />
            <Facts
              rows={[[t('jx.d.perWeek'), c.stats.weeks ? nf.format(Math.round((v / c.stats.weeks) * 10) / 10) : null]]}
            />
            <Spark values={c.stats.weekdays} w={280} h={52} color="var(--jx-c3)" label={t('journey.weekdays')} />
          </>
        ),
      };
    }
    case 'lang': {
      const per = ysel.map((y) => {
        const l = y.langs.find((x) => x.name === pin.name);
        return { y, pct: l?.pct ?? 0, lines: l?.lines ?? 0 };
      });
      const k = per.findIndex((r) => r.y.key === pin.year);
      const cur = per[k] ?? per[per.length - 1];
      if (!cur) return null;
      const pr = per[k - 1];
      return {
        eyebrow: t('jx.d.language'),
        title: `${pin.name}${cur ? ` · ${cur.y.year}` : ''}`,
        prev: pr ? { kind: 'lang', name: pin.name, year: pr.y.key } : null,
        next: per[k + 1] ? { kind: 'lang', name: pin.name, year: (per[k + 1] as { y: YearSummary }).y.key } : null,
        body: (
          <>
            <Big
              nf={nf}
              value={`${Math.round(cur.pct * 10) / 10} %`}
              delta={compared && pr && !cur.y.running && !cur.y.until ? [pr.pct, cur.pct] : undefined}
              note={
                compared && pr && !cur.y.running && !cur.y.until ? t('jx.d.vsYear', { year: pr.y.year }) : undefined
              }
            />
            <Spark values={per.map((r) => r.pct)} w={280} h={52} color="var(--jx-c1)" label={t('jx.d.years')} />
            <Facts rows={[[t('jx.d.lines'), cur.lines ? compact(cur.lines, locale) : null]]} />
            <ul class="jx-minibars">
              {per.map((r) => (
                <li key={r.y.key} class={cx(r.y.key === cur.y.key && 'is-on')}>
                  <span>{r.y.year}</span>
                  <span class="jx-meter" aria-hidden="true">
                    <i style={{ width: `${r.pct}%`, '--c': ycol(r.y.key) }} />
                  </span>
                  <b>{Math.round(r.pct * 10) / 10} %</b>
                </li>
              ))}
            </ul>
          </>
        ),
      };
    }
    case 'repo': {
      const per = ysel.map((y) => ({
        y,
        n: y.repoList.find((r) => r.name === pin.name)?.commits ?? 0,
        add: y.repoList.find((r) => r.name === pin.name)?.additions ?? 0,
      }));
      const k = pin.year ? per.findIndex((r) => r.y.key === pin.year) : -1;
      const cur = k >= 0 ? per[k] : null;
      const pr = per[k - 1];
      const tot = per.reduce((a, r) => a + r.n, 0);
      return {
        eyebrow: t('jx.d.repo'),
        title: `${pin.name}${cur ? ` · ${cur.y.year}` : ''}`,
        prev: cur && pr ? { kind: 'repo', name: pin.name, year: pr.y.key } : null,
        next:
          cur && per[k + 1] ? { kind: 'repo', name: pin.name, year: (per[k + 1] as { y: YearSummary }).y.key } : null,
        body: (
          <>
            <Big
              nf={nf}
              value={nf.format(cur ? cur.n : tot)}
              unit={t('jx.tl.commits').toLowerCase()}
              delta={compared && cur && pr && !cur.y.running && !cur.y.until ? [pr.n, cur.n] : undefined}
              note={
                compared && cur && pr && !cur.y.running && !cur.y.until
                  ? t('jx.d.vsYear', { year: pr.y.year })
                  : undefined
              }
            />
            <Spark values={per.map((r) => r.n)} w={280} h={52} color="var(--jx-c2)" label={t('jx.d.years')} />
            <Facts rows={[[t('jx.d.lines'), cur ? `+${compact(cur.add, locale)}` : null]]} />
            <ul class="jx-minibars">
              {per.map((r) => (
                <li key={r.y.key} class={cx(cur && r.y.key === cur.y.key && 'is-on')}>
                  <span>{r.y.year}</span>
                  <span class="jx-meter" aria-hidden="true">
                    <i
                      style={{ width: `${(r.n / Math.max(1, ...per.map((x) => x.n))) * 100}%`, '--c': ycol(r.y.key) }}
                    />
                  </span>
                  <b>{nf.format(r.n)}</b>
                </li>
              ))}
            </ul>
          </>
        ),
      };
    }
  }
}

function Head({ m, onPin }: { m: DetailModel; onPin: (p: Pin | null) => void }) {
  const { t } = useApp();
  return (
    <div class="jx-dhead">
      <p class="eyebrow">{m.eyebrow}</p>
      <h2 class="jx-dtitle">
        {breakParts(m.title).map((part, i) => (
          <>
            {i > 0 && <wbr />}
            {part}
          </>
        ))}
      </h2>
      {(m.prev !== undefined || m.next !== undefined) && (
        <span class="jx-dnav">
          {m.position && <span class="muted small">{m.position}</span>}
          <button
            type="button"
            class="btn btn-link btn-icon btn-sm"
            aria-label={t('nav.prevItem')}
            title={t('nav.prevItem')}
            disabled={!m.prev}
            onClick={() => m.prev && onPin(m.prev)}
          >
            <JIcon name="chevL" />
          </button>
          <button
            type="button"
            class="btn btn-link btn-icon btn-sm"
            aria-label={t('nav.nextItem')}
            title={t('nav.nextItem')}
            disabled={!m.next}
            onClick={() => m.next && onPin(m.next)}
          >
            <JIcon name="chevR" />
          </button>
        </span>
      )}
    </div>
  );
}

/** The detail as a column beside the cards (wide screens). */
export function DetailColumn({
  m,
  onPin,
  onClose,
}: {
  m: DetailModel;
  onPin: (p: Pin | null) => void;
  onClose: () => void;
}) {
  const { t } = useApp();
  return (
    <aside class="jx-detail" aria-label={m.title}>
      <button
        type="button"
        class="btn btn-link btn-icon btn-sm jx-detail-x"
        aria-label={t('ui.close')}
        title={t('ui.close')}
        onClick={onClose}
      >
        <JIcon name="close" />
      </button>
      <Head m={m} onPin={onPin} />
      <div class="jx-dbody" key={m.title}>
        {m.body}
      </div>
    </aside>
  );
}

/** The detail over the page: from the right on medium screens, from the bottom on narrow ones. */
export function DetailDrawer({
  m,
  onPin,
  onClose,
  side,
}: {
  m: DetailModel;
  onPin: (p: Pin | null) => void;
  onClose: () => void;
  side: 'bottom' | 'right';
}) {
  return (
    <Drawer title={m.title} side={side} onClose={onClose} head={<Head m={m} onPin={onPin} />}>
      <div class="jx-dbody" key={m.title}>
        {m.body}
      </div>
    </Drawer>
  );
}
void isoOf;
