import { useEffect, useMemo, useState } from 'preact/hooks';
import { BarChart } from '../../charts/Bars';
import { useApp } from '../../ctx';
import { loadSummary } from '../../data';
import type { SummaryRow } from '../../types';
import { Badge, Button, ChipToggles, EmptyState, Sheet, Skeleton, StatTile, Table, type Column } from '../../ui/kit';
import { SearchBox, SelectField } from '../../ui/inputs';

interface Row { r: SummaryRow; commits: number; add: number; projects: number; perMonth: Record<string, number> }

/** Everyone who contributed to the selected projects, with filters. Listed alphabetically: volume is not a measure of anyone's work. */
export function Overview() {
  const { t, locale, cfg } = useApp();
  const [rows, setRows] = useState<SummaryRow[] | null | undefined>(undefined);
  useEffect(() => { let live = true; void loadSummary().then((r) => { if (live) setRows(r); }); return () => { live = false; }; }, []);
  const [proj, setProj] = useState<Set<string> | null>(null);
  const [from, setFrom] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const nf = new Intl.NumberFormat(locale);

  const projects = useMemo(() => [...new Set((rows ?? []).flatMap((r) => Object.keys(r.repos)))].sort(), [rows]);
  const months = useMemo(() => [...new Set((rows ?? []).flatMap((r) => Object.values(r.repos).flatMap((x) => Object.keys(x.months))))].sort(), [rows]);
  const sel = proj ?? new Set(projects);
  const start = from || months[0] || '';

  const data: Row[] = useMemo(() => (rows ?? []).map((r) => {
    let commits = 0; let add = 0; let projects = 0; const perMonth: Record<string, number> = {};
    for (const [name, v] of Object.entries(r.repos)) {
      if (!sel.has(name)) continue; let any = false;
      for (const [m, n] of Object.entries(v.months)) if (m >= start) { commits += n; perMonth[m] = (perMonth[m] ?? 0) + n; any = true; }
      if (any) { projects++; add += v.additions; }
    }
    return { r, commits, add, projects, perMonth };
  }).filter((x) => x.projects > 0 && x.r.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => a.r.name.localeCompare(b.r.name, locale)), [rows, sel, start, q, locale]);

  if (rows === undefined) return <div class="stack"><Skeleton height="6rem" /><Skeleton lines={5} /></div>;
  if (rows === null || !rows.length) return <EmptyState icon="info" title={t('dash.noSummary')}>{cfg.encrypted ? t('dash.encrypted') : t('dash.noSummaryText')}</EmptyState>;

  const totals = data.reduce((a, x) => ({ c: a.c + x.commits, l: a.l + x.add, p: a.p + x.r.prs, v: a.v + x.r.reviews }), { c: 0, l: 0, p: 0, v: 0 });
  const agg = new Map<string, number>(); data.forEach((x) => { for (const [m, n] of Object.entries(x.perMonth)) agg.set(m, (agg.get(m) ?? 0) + n); });
  const shownMonths = months.filter((m) => m >= start).slice(-24);
  const mname = (m: string) => new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(new Date(`${m}-01T00:00:00Z`));
  const current = data.find((x) => x.r.id === open) ?? null;
  const idx = data.findIndex((x) => x.r.id === open);
  const status = (s: string) => t(`dash.status.${s}`);
  const cols: Column<Row>[] = [
    { key: 'name', label: t('dash.th.person'), sort: (a, b) => a.r.name.localeCompare(b.r.name, locale), render: (x) => <button type="button" class="link-btn" onClick={() => setOpen(x.r.id)}>{x.r.name}</button> },
    { key: 'status', label: t('dash.th.status'), hideNarrow: true, sort: (a, b) => a.r.status.localeCompare(b.r.status), render: (x) => <Badge tone={x.r.status === 'activa' ? 'success' : 'secondary'}>{status(x.r.status)}</Badge> },
    { key: 'projects', label: t('dash.th.projects'), align: 'end', hideNarrow: true, sort: (a, b) => a.projects - b.projects, render: (x) => x.projects },
    { key: 'commits', label: t('dash.commits'), align: 'end', sort: (a, b) => a.commits - b.commits, render: (x) => nf.format(x.commits) },
    { key: 'lines', label: t('dash.lines'), align: 'end', hideNarrow: true, sort: (a, b) => a.add - b.add, render: (x) => `+${nf.format(x.add)}` },
    { key: 'last', label: t('dash.th.last'), hideNarrow: true, sort: (a, b) => (a.r.last ?? '').localeCompare(b.r.last ?? ''), render: (x) => x.r.last ?? '–' },
  ];
  return (
    <div class="stack">
      <div class="toolbar">
        <SearchBox label={t('dash.search')} value={q} onInput={setQ} suggestions={data.map((x) => x.r.name).filter((n) => n.toLowerCase().includes(q.trim().toLowerCase()))} clearLabel={t('ui.clear')} />
        <SelectField label={t('dash.from')} value={start} onChange={setFrom} options={months.map((m) => ({ value: m, label: mname(m) }))} />
        <Button round variant="link" icon="refresh" label={t('ui.reset')} onClick={() => { setQ(''); setFrom(''); setProj(null); setMonth(null); }} />
      </div>
      {projects.length > 1 && <ChipToggles label={t('dash.projects')} values={sel} options={projects.map((p) => ({ value: p, label: p }))} onToggle={(p) => { const n = new Set(sel); if (n.has(p)) { if (n.size > 1) n.delete(p); } else n.add(p); setProj(n); }} />}
      <div class="tiles">
        <StatTile label={t('dash.persons')} value={data.length} />
        <StatTile label={t('dash.commits')} value={nf.format(totals.c)} />
        <StatTile label={t('dash.lines')} value={`+${nf.format(totals.l)}`} />
        <StatTile label={t('dash.prs')} value={nf.format(totals.p)} />
        <StatTile label={t('dash.reviews')} value={nf.format(totals.v)} />
      </div>
      <div class={`with-sheet${current || month ? ' has-sheet' : ''}`}>
        <div class="stack">
          <section class="card"><div class="card-body">
            <h2 class="card-title">{t('dash.byMonth')}</h2>
            <BarChart label={t('dash.byMonth')} selected={month} onSelect={(k) => { setOpen(null); setMonth(month === k ? null : k); }} data={shownMonths.map((m) => ({ key: m, label: mname(m), value: agg.get(m) ?? 0, aria: `${mname(m)}: ${t('u.commits', { n: agg.get(m) ?? 0 })}` }))} />
          </div></section>
          <Table columns={cols} rows={data} rowKey={(x) => x.r.id} label={t('dash.people')} t={t} empty={<EmptyState icon="search" title={t('dash.none.title')}>{t('dash.none.text')}</EmptyState>} />
          <p class="muted small">{t('dash.note')}</p>
        </div>
        {current && (
          <Sheet title={current.r.name} closeLabel={t('ui.close')} prevLabel={t('nav.prevItem')} nextLabel={t('nav.nextItem')} onClose={() => setOpen(null)} position={`${idx + 1} / ${data.length}`}
            onPrev={idx > 0 ? () => setOpen((data[idx - 1] as Row).r.id) : undefined} onNext={idx < data.length - 1 ? () => setOpen((data[idx + 1] as Row).r.id) : undefined}>
            <dl class="facts"><div><dt>{t('dash.th.status')}</dt><dd>{status(current.r.status)}</dd></div><div><dt>{t('dash.commits')}</dt><dd>{nf.format(current.commits)}</dd></div><div><dt>{t('dash.lines')}</dt><dd>+{nf.format(current.add)}</dd></div><div><dt>{t('dash.th.first')}</dt><dd>{current.r.first ?? '–'}</dd></div><div><dt>{t('dash.th.last')}</dt><dd>{current.r.last ?? '–'}</dd></div></dl>
            <h4 class="eyebrow">{t('dash.projects')}</h4>
            <ul class="plain">{Object.entries(current.r.repos).filter(([n]) => sel.has(n)).sort((a, b) => b[1].commits - a[1].commits).map(([n, v]) => <li key={n}><span>{n}</span><b>{nf.format(v.commits)}</b></li>)}</ul>
          </Sheet>
        )}
        {!current && month && (
          <Sheet title={mname(month)} closeLabel={t('ui.close')} prevLabel={t('nav.prevItem')} nextLabel={t('nav.nextItem')} onClose={() => setMonth(null)}
            onPrev={shownMonths.indexOf(month) > 0 ? () => setMonth(shownMonths[shownMonths.indexOf(month) - 1] as string) : undefined} onNext={shownMonths.indexOf(month) < shownMonths.length - 1 ? () => setMonth(shownMonths[shownMonths.indexOf(month) + 1] as string) : undefined}>
            <p class="stat-value">{nf.format(agg.get(month) ?? 0)}</p><p class="muted">{t('dash.commits')}</p>
            <ul class="plain">{data.filter((x) => x.perMonth[month]).sort((a, b) => a.r.name.localeCompare(b.r.name, locale)).map((x) => <li key={x.r.id}><span>{x.r.name}</span><b>{x.perMonth[month]}</b></li>)}</ul>
          </Sheet>
        )}
      </div>
    </div>
  );
}
