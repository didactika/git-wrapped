import { useMemo, useState } from 'preact/hooks';
import type { WrappedBundle } from '@git-wrapped/core';
import { BarChart, type Bar } from '../charts/Bars';
import { StackedBars } from '../charts/Stacked';
import { useApp } from '../ctx';
import { hrefs } from '../route';
import { METRIC_KEYS, allRepos, change, compare, languageSeries, metricOf, monthSeries, repoByYear, sumSeries, summarize, type MetricKey, type YearSummary } from '../stats/aggregate';
import { Card, ChipToggles, EmptyState, LinkButton, Sheet, Skeleton, Tabs, tabPanelProps } from '../ui/kit';
import { SelectField } from '../ui/inputs';
import { archetypeName } from '../ui/labels';
import { Timeline } from './home/Timeline';

type Detail = { kind: 'year'; key: string } | { kind: 'month'; month: string } | null;

/** The journey: every year of the person, trends between years, and two years side by side. Details open in a panel inside the page. */
export function Journey() {
  const { t, locale, person } = useApp();
  const [tab, setTab] = useState<'trends' | 'compare'>('trends');
  const file = person.status === 'ready' ? person.file : null;
  const list = useMemo(() => (file ? summarize(file) : []), [file]);
  if (person.status === 'loading') return <div class="container page"><Skeleton lines={5} /></div>;
  if (!file || !list.length) return <div class="container page"><EmptyState icon="info" title={t('journey.empty.title')} actions={<LinkButton variant="primary" icon="back" href={hrefs.home}>{t('view.back')}</LinkButton>}>{t('journey.empty.text')}</EmptyState></div>;
  return (
    <div class="container page journey">
      <header class="page-head">
        <LinkButton variant="outline" size="sm" icon="back" href={hrefs.home}>{t('view.back')}</LinkButton>
        <h1>{t('journey.title')}</h1>
        <p class="lede">{t('journey.lede')}</p>
      </header>
      <Timeline file={file} />
      <Tabs label={t('journey.explore')} idPrefix="jr" value={tab} onSelect={setTab} items={[{ id: 'trends', label: t('journey.tab.trends'), icon: 'chart' }, { id: 'compare', label: t('journey.tab.compare'), icon: 'sliders' }]} />
      <div {...tabPanelProps('jr', tab)} class="tab-panel" key={tab}>
        {tab === 'trends' ? <Trends list={list} bundles={file.bundles} /> : <Compare list={list} />}
      </div>
    </div>
  );
}

function Trends({ list, bundles }: { list: YearSummary[]; bundles: Record<string, WrappedBundle> }) {
  const { t, locale } = useApp();
  const nf = new Intl.NumberFormat(locale);
  const [years, setYears] = useState<Set<string>>(() => new Set(list.map((y) => y.key)));
  const [metric, setMetric] = useState<MetricKey>('commits');
  const [detail, setDetail] = useState<Detail>(null);
  const [repos, setRepos] = useState<Set<string>>(() => new Set(allRepos(list).slice(0, 3).map((r) => r.name)));
  const chosen = list.filter((y) => years.has(y.key));
  const repoList = useMemo(() => allRepos(list).slice(0, 10), [list]);
  const mname = (m: string) => new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(new Date(`${m}-01T00:00:00Z`));
  const toggle = (set: Set<string>, v: string, min = 1) => { const n = new Set(set); if (n.has(v)) { if (n.size > min) n.delete(v); } else n.add(v); return n; };

  const byYear: Bar[] = list.map((y) => ({ key: y.key, label: y.year, value: metricOf(y, metric), aria: `${y.year}: ${t(`journey.metric.${metric}`)} ${nf.format(metricOf(y, metric))}` }));
  const received: Record<string, number> | undefined = metric === 'reviewsGiven' ? Object.fromEntries(list.map((y) => [y.key, y.reviewsReceived ?? 0])) : undefined;
  const months = monthSeries(list, years);
  const hours = sumSeries(list, years, 'hours'); const days = sumSeries(list, years, 'weekdays');
  const wd = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 1 + i))));
  const langs = languageSeries(list, 6, t('s.languages.other'));
  const perRepo = repoByYear(list, repos);
  const collab: Bar[] = list.map((y) => ({ key: y.key, label: y.year, value: y.reviewsGiven ?? 0, aria: `${y.year}: ${t('journey.given')} ${y.reviewsGiven ?? 0}, ${t('journey.received')} ${y.reviewsReceived ?? 0}` }));
  const hasCollab = list.some((y) => y.reviewsGiven !== null);

  const idx = detail?.kind === 'year' ? list.findIndex((y) => y.key === detail.key) : -1;
  const cur = idx >= 0 ? (list[idx] as YearSummary) : null;
  const mi = detail?.kind === 'month' ? months.findIndex((m) => m.month === detail.month) : -1;
  const selYear = (k: string) => setDetail(detail?.kind === 'year' && detail.key === k ? null : { kind: 'year', key: k });

  return (
    <div class={`with-sheet${detail ? ' has-sheet' : ''}`}>
      <div class="stack">
        <ChipToggles label={t('journey.years')} values={years} options={list.map((y) => ({ value: y.key, label: y.year }))} onToggle={(k) => setYears(toggle(years, k))} />
        <Card title={t('journey.byYear')} actions={<div class="metric-pick"><SelectField label={t('journey.metric')} value={metric} onChange={setMetric} options={METRIC_KEYS.map((k) => ({ value: k, label: t(`journey.metric.${k}`) }))} /></div>}>
          <BarChart label={t('journey.byYear')} data={byYear} selected={detail?.kind === 'year' ? detail.key : null} onSelect={selYear} compare={received} />
        </Card>
        <Card title={t('journey.byMonth')}>
          <BarChart label={t('journey.byMonth')} selected={detail?.kind === 'month' ? detail.month : null} onSelect={(m) => setDetail(detail?.kind === 'month' && detail.month === m ? null : { kind: 'month', month: m })}
            data={months.map((m) => ({ key: m.month, label: mname(m.month), value: m.commits, aria: `${mname(m.month)}: ${t('u.commits', { n: m.commits })}` }))} />
        </Card>
        <Card title={t('journey.languages')}>
          <StackedBars label={t('journey.languages')} names={langs.names} selected={detail?.kind === 'year' ? detail.key : null} onSelect={selYear}
            rows={langs.rows.map((r) => ({ key: r.key, label: r.year, values: r.shares, aria: `${r.year}: ${Object.entries(r.shares).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, v]) => `${n} ${Math.round(v)} %`).join(', ')}` }))} />
        </Card>
        <div class="compare-grid">
          <Card title={t('journey.hours')}>
            <BarChart label={t('journey.hours')} height={140} data={hours.map((v, h) => ({ key: String(h), label: String(h), value: v, aria: `${h}:00 · ${t('u.commits', { n: v })}` }))} />
          </Card>
          <Card title={t('journey.weekdays')}>
            <BarChart label={t('journey.weekdays')} height={140} data={days.map((v, i) => ({ key: String(i), label: wd[i] as string, value: v, aria: `${wd[i]}: ${t('u.commits', { n: v })}` }))} />
          </Card>
        </div>
        {hasCollab && (
          <Card title={t('journey.collab')}>
            <BarChart label={t('journey.collab')} data={collab} compare={Object.fromEntries(list.map((y) => [y.key, y.reviewsReceived ?? 0]))} selected={detail?.kind === 'year' ? detail.key : null} onSelect={selYear} />
            <p class="muted small">{t('journey.collabHint')}</p>
          </Card>
        )}
        <Card title={t('journey.repos')}>
          <ChipToggles label={t('journey.repos')} values={repos} options={repoList.map((r) => ({ value: r.name, label: r.name }))} onToggle={(n) => setRepos(toggle(repos, n))} />
          <BarChart label={t('journey.repos')} data={list.map((y) => ({ key: y.key, label: y.year, value: perRepo[y.key] ?? 0, aria: `${y.year}: ${t('u.commits', { n: perRepo[y.key] ?? 0 })}` }))} selected={detail?.kind === 'year' ? detail.key : null} onSelect={selYear} />
        </Card>
        <p class="muted small">{t('journey.note', { n: chosen.length })}</p>
      </div>
      {cur && (
        <Sheet title={`${cur.year}`} closeLabel={t('ui.close')} prevLabel={t('nav.prevItem')} nextLabel={t('nav.nextItem')} onClose={() => setDetail(null)} position={`${idx + 1} / ${list.length}`}
          onPrev={idx > 0 ? () => setDetail({ kind: 'year', key: (list[idx - 1] as YearSummary).key }) : undefined} onNext={idx < list.length - 1 ? () => setDetail({ kind: 'year', key: (list[idx + 1] as YearSummary).key }) : undefined}>
          {archetypeName(t, locale, bundles[cur.key] as WrappedBundle) && <p class="eyebrow sheet-kicker">{archetypeName(t, locale, bundles[cur.key] as WrappedBundle)}</p>}
          <dl class="facts">
            <div><dt>{t('slide.commits')}</dt><dd>{nf.format(cur.commits)}{idx > 0 && <small class="muted"> {fmtChange(change((list[idx - 1] as YearSummary).commits, cur.commits))}</small>}</dd></div>
            <div><dt>{t('home.sum.days')}</dt><dd>{nf.format(cur.activeDays)}</dd></div>
            <div><dt>{t('journey.cmp.streak')}</dt><dd>{cur.streak}</dd></div>
            <div><dt>{t('slide.lines')}</dt><dd>+{nf.format(cur.additions)}</dd></div>
            <div><dt>{t('home.sum.repos')}</dt><dd>{cur.repos}</dd></div>
            <div><dt>{t('slide.badges')}</dt><dd>{cur.badges}</dd></div>
            {cur.reviewsGiven !== null && <div><dt>{t('journey.cmp.reviewsGiven')}</dt><dd>{cur.reviewsGiven}</dd></div>}
          </dl>
          {cur.langs.length > 0 && <><h4 class="eyebrow">{t('journey.languages')}</h4><ul class="plain">{cur.langs.slice(0, 5).map((l) => <li key={l.name}><span>{l.name}</span><b>{Math.round(l.pct)} %</b></li>)}</ul></>}
          <LinkButton variant="primary" icon="play" href={hrefs.wrapped(cur.key)}>{t('journey.openYear', { year: cur.year })}</LinkButton>
        </Sheet>
      )}
      {!cur && detail?.kind === 'month' && mi >= 0 && (
        <Sheet title={mname(detail.month)} closeLabel={t('ui.close')} prevLabel={t('nav.prevItem')} nextLabel={t('nav.nextItem')} onClose={() => setDetail(null)} position={`${mi + 1} / ${months.length}`}
          onPrev={mi > 0 ? () => setDetail({ kind: 'month', month: (months[mi - 1] as { month: string }).month }) : undefined} onNext={mi < months.length - 1 ? () => setDetail({ kind: 'month', month: (months[mi + 1] as { month: string }).month }) : undefined}>
          <p class="stat-value">{nf.format((months[mi] as { commits: number }).commits)}</p><p class="muted">{t('dash.commits')}</p>
          {mi > 0 && <p class="muted small">{t('journey.vsPrev', { v: fmtChange(change((months[mi - 1] as { commits: number }).commits, (months[mi] as { commits: number }).commits)) })}</p>}
        </Sheet>
      )}
    </div>
  );
}

const fmtChange = (c: { abs: number; pct: number | null }): string => `${c.abs >= 0 ? '+' : '−'}${Math.abs(c.abs)}${c.pct === null ? '' : ` (${c.pct >= 0 ? '+' : '−'}${Math.abs(c.pct)} %)`}`;

function Compare({ list }: { list: YearSummary[] }) {
  const { t, locale } = useApp();
  const nf = new Intl.NumberFormat(locale);
  const [a, setA] = useState(list.length > 1 ? (list[list.length - 2] as YearSummary).key : (list[0] as YearSummary).key);
  const [b, setB] = useState((list[list.length - 1] as YearSummary).key);
  const ya = list.find((y) => y.key === a) as YearSummary; const yb = list.find((y) => y.key === b) as YearSummary;
  const opts = list.map((y) => ({ value: y.key, label: y.year }));
  const rows = compare(ya, yb);
  const pct = new Set(['nightPct', 'weekendPct']);
  const hoursBars = (y: YearSummary): Bar[] => y.hours.map((v, h) => ({ key: String(h), label: String(h), value: v, aria: `${y.year} ${h}:00 · ${t('u.commits', { n: v })}` }));
  if (list.length < 2) return <EmptyState icon="info" title={t('journey.compare.one.title')}>{t('journey.compare.one.text')}</EmptyState>;
  return (
    <div class="stack">
      <div class="form-grid">
        <SelectField label={t('journey.compare.a')} value={a} options={opts} onChange={setA} />
        <SelectField label={t('journey.compare.b')} value={b} options={opts} onChange={setB} />
      </div>
      <div class="table-box"><div class="tablewrap" tabIndex={0} role="region" aria-label={t('journey.tab.compare')}>
        <table class="table cmp">
          <thead><tr><th scope="col">{t('journey.compare.figure')}</th><th scope="col" class="text-end">{ya.year}</th><th scope="col" class="text-end">{yb.year}</th><th scope="col" class="text-end">{t('journey.compare.change')}</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}><td>{t(`journey.cmp.${r.id}`)}</td><td class="text-end">{nf.format(Math.round(r.a))}{pct.has(r.id) ? ' %' : ''}</td><td class="text-end">{nf.format(Math.round(r.b))}{pct.has(r.id) ? ' %' : ''}</td>
              <td class={`text-end ${r.ch.abs > 0 ? 'up' : r.ch.abs < 0 ? 'down' : ''}`}>{r.ch.abs === 0 ? '–' : fmtChange({ abs: Math.round(r.ch.abs), pct: r.ch.pct })}</td></tr>
          ))}</tbody>
        </table>
      </div></div>
      <div class="compare-grid">
        <Card title={`${t('journey.hours')} · ${ya.year}`}><BarChart label={`${t('journey.hours')} ${ya.year}`} height={130} data={hoursBars(ya)} /></Card>
        <Card title={`${t('journey.hours')} · ${yb.year}`}><BarChart label={`${t('journey.hours')} ${yb.year}`} height={130} data={hoursBars(yb)} /></Card>
        {[ya, yb].map((y) => (
          <Card key={y.key} title={`${t('journey.languages')} · ${y.year}`}>
            <ul class="plain">{y.langs.slice(0, 6).map((l) => <li key={l.name}><span>{l.name}</span><b>{Math.round(l.pct)} %</b></li>)}</ul>
          </Card>
        ))}
      </div>
    </div>
  );
}
