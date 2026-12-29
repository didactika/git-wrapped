import { useEffect, useMemo, useState } from 'preact/hooks';
import { buildRows, excludeOps, filterCount, filterRows, includeOps, isFiltered, likelyDuplicates, noFilters, sortRows, accountLabel, accountOwner, parseAccount, personOps, type Activity, type AccountKind, type Filters, type PersonRow, type SortKey, type Status } from '../../admin/people';
import { monthShift, monthsOf } from '../../admin/stats';
import { useApp } from '../../ctx';
import { hrefs } from '../../route';
import { Alert, Badge, Button, EmptyState, LinkButton, Skeleton, Tabs } from '../../ui/kit';
import { Icon } from '../../ui/icons';
import { SearchBox, SelectField, TextField } from '../../ui/inputs';
import { Confirm, Drawer, Menu } from '../../ui/overlay';
import { dateText, initialsOf, numberFmt } from './format';
import { FilterMenu, HBars, PageHead, Sparkline, TokenInput, cx } from './parts';
import { AddPerson, MergeDialog } from './PeopleDialogs';
import { useAdmin } from './state';
import { DataTable, type Col, type Sort } from './table';

const STATUSES: Status[] = ['activa', 'pasada', 'puntual'];
const tone = (s: Status) => (s === 'activa' ? 'success' : s === 'pasada' ? 'secondary' : 'info');

export function People({ sub }: { sub: string | null }) {
  const { t, locale, cfg } = useApp();
  const a = useAdmin();
  const nf = numberFmt(locale);
  const [f, setF] = useState<Filters>(noFilters);
  const [sort, setSort] = useState<Sort>({ key: 'name', dir: 1 });
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [tab, setTab] = useState<'in' | 'out'>('in');
  const [fold, setFold] = useState(false);
  const [merge, setMerge] = useState<{ keep?: string; other?: string } | null>(null);
  const [ask, setAsk] = useState<null | { kind: 'exclude'; ids: string[] }>(null);
  const now = useMemo(() => new Date(), []);

  const months = useMemo(() => monthsOf(a.data.summary ?? []), [a.data.summary]);
  const range = useMemo(() => ({ id: 'last12', from: months.length ? monthShift(months[months.length - 1] as string, -11) : null, to: months[months.length - 1] ?? null }), [months]);
  const sparkMonths = useMemo(() => (months.length ? Array.from({ length: 12 }, (_, i) => monthShift(months[months.length - 1] as string, i - 11)) : []), [months]);
  const all = useMemo(() => buildRows(a.data.index, a.data.summary, range, sparkMonths), [a.data.index, a.data.summary, range, sparkMonths]);

  // What the draft says about each person: configured explicitly, left out (pending), or touched in any way.
  const configured = useMemo(() => new Set(((a.config.people as { id?: string }[] | undefined) ?? []).map((p) => String(p?.id))), [a.config.people]);
  const pendingOut = useMemo(() => new Set(a.ops.filter((o) => o.k === 'add' && o.key === 'exclude').map((o) => (o as { value: string }).value.toLowerCase())), [a.ops]);
  const excludedList = useMemo(() => ((a.config.exclude as string[] | undefined) ?? []).map(String), [a.config.exclude]);
  const isOut = (p: PersonRow) => p.accounts.some((x) => pendingOut.has(x.login.toLowerCase())) || (!!p.login && pendingOut.has(p.login.toLowerCase()));
  const touched = useMemo(() => new Set([...a.ops.filter((o) => o.k === 'upsert' || o.k === 'drop').map((o) => (o as { id: string }).id), ...all.filter(isOut).map((p) => p.id)]), [a.ops, all, pendingOut]);

  const rows = useMemo(() => sortRows(filterRows(all, f, now, touched), sort.key as SortKey, sort.dir, locale), [all, f, sort, locale, touched]);
  const repoNames = useMemo(() => [...new Set(all.flatMap((p) => p.repos.map((r) => r.name)))].sort(), [all]);
  const dupes = useMemo(() => likelyDuplicates(all), [all]);
  const counts = useMemo(() => ({ activa: all.filter((p) => p.status === 'activa').length, pasada: all.filter((p) => p.status === 'pasada').length, puntual: all.filter((p) => p.status === 'puntual').length }), [all]);
  const byId = useMemo(() => new Map(all.map((p) => [p.id, p])), [all]);

  useEffect(() => { setSel((s) => new Set([...s].filter((id) => byId.has(id)))); }, [byId]);
  const open = sub && sub !== 'new' ? byId.get(sub) ?? null : null;
  const close = () => { location.hash = hrefs.admin('people'); };

  const leave = (ids: string[]) => {
    const ops = ids.flatMap((id) => { const p = byId.get(id); return p && !isOut(p) ? excludeOps(p) : []; });
    a.putMany(ops); setSel(new Set());
    a.notify(t('adm.people.excludedToast', { n: ids.length }), a.undo);
  };
  const bring = (p: PersonRow) => a.putMany(includeOps(p.accounts.map((x) => x.login).concat(p.login ? [p.login] : []).filter((l) => pendingOut.has(l.toLowerCase()))));

  const cols: Col<PersonRow>[] = [
    { key: 'name', label: t('dash.th.person'), sortable: true, main: true, render: (p) => (
      <a class="person-cell" href={hrefs.admin('people', p.id)}><span class="avatar sm" aria-hidden="true">{initialsOf(p.name)}</span><span class="person-name"><b title={p.name}>{p.name}</b><small class="muted">{p.login ? `@${p.login}` : p.id}</small></span></a>) },
    { key: 'status', label: t('dash.th.status'), sortable: true, render: (p) => <span class="cell-badges"><Badge tone={tone(p.status)}>{t(`dash.status.${p.status}`)}</Badge>{isOut(p) && <Badge tone="warning">{t('adm.people.willLeave')}</Badge>}{touched.has(p.id) && !isOut(p) && <Badge tone="primary">{t('adm.people.changed')}</Badge>}</span> },
    { key: 'accounts', label: t('adm.people.accounts'), sortable: true, from: 'md', render: (p) => <span class="acct-list">{p.accounts.length ? p.accounts.map((x) => <span key={x.platform + x.login} class="acct" title={accountLabel(x)}><Icon name={x.platform === 'gitlab' ? 'gitlab' : x.platform === 'github' ? 'github' : 'code'} size={14} />{accountLabel(x)}</span>) : <span class="muted">–</span>}</span> },
    { key: 'repos', label: t('dash.th.projects'), sortable: true, align: 'end', from: 'lg', render: (p) => nf.format(p.repos.length) },
    { key: 'commits', label: t('adm.people.commits12'), sortable: true, align: 'end', render: (p) => <span class="cell-spark"><Sparkline values={p.spark} width={64} height={22} /><b>{nf.format(p.commits)}</b></span> },
    { key: 'last', label: t('dash.th.last'), sortable: true, from: 'sm', render: (p) => dateText(locale, p.last) },
    { key: 'act', label: t('adm.people.actions'), render: (p) => (
      <Menu label={t('adm.people.rowMenu', { name: p.name })} icon="more" items={[
        { id: 'open', label: t('adm.people.open'), icon: 'eye', onSelect: () => { location.hash = hrefs.admin('people', p.id); } },
        { id: 'merge', label: t('adm.people.mergeWith'), icon: 'merge', onSelect: () => setMerge({ keep: p.id }) },
        isOut(p) ? { id: 'in', label: t('adm.people.cancelExclude'), icon: 'refresh', onSelect: () => bring(p) } : { id: 'out', label: t('adm.people.exclude'), icon: 'close', danger: true, onSelect: () => setAsk({ kind: 'exclude', ids: [p.id] }) },
      ]} /> ) },
  ];
  const loading = a.data.status === 'loading';
  const noData = !loading && !all.length;
  const filtered = isFiltered(f);
  const activeFilters = filterCount(f);

  return (
    <div class="adm-stack">
      <PageHead title={t('adm.nav.people')} lede={t('adm.people.lede')}
        actions={<><Button variant="outline" icon="merge" onClick={() => setMerge({})} disabled={all.length < 2}>{t('adm.people.merge')}</Button><LinkButton variant="primary" icon="plus" href={hrefs.admin('people', 'new')}>{t('adm.qa.addPerson')}</LinkButton></>} />
      <Tabs label={t('adm.nav.people')} idPrefix="ppl" value={tab} onSelect={setTab} items={[{ id: 'in', label: t('adm.people.tabIn', { n: all.length }), icon: 'users' }, { id: 'out', label: t('adm.people.tabOut', { n: excludedList.length }), icon: 'close' }]} />
      <div role="tabpanel" id="ppl-panel" aria-labelledby={`ppl-tab-${tab}`} class="adm-stack">
        {tab === 'in' ? (
          <>
            {dupes.length > 0 && !filtered && (
              <Alert tone="info" title={t('adm.people.dupTitle', { n: dupes.length })} actions={<Button size="sm" variant="outline" icon="merge" onClick={() => setMerge({ keep: (dupes[0] as [PersonRow, PersonRow])[0].id, other: (dupes[0] as [PersonRow, PersonRow])[1].id })}>{t('adm.people.dupReview')}</Button>}>
                {t('adm.people.dupText', { a: (dupes[0] as [PersonRow, PersonRow])[0].name, b: (dupes[0] as [PersonRow, PersonRow])[1].name })}
              </Alert>
            )}
            <div class="toolbar adm-toolbar">
              <SearchBox label={t('dash.search')} value={f.q} onInput={(q) => setF({ ...f, q })} clearLabel={t('ui.clear')} />
              <button type="button" class="btn btn-outline filters-toggle" aria-expanded={fold} aria-controls="ppl-filters" onClick={() => setFold(!fold)}><Icon name="sliders" />{t('adm.filter.filters')}{activeFilters > 0 && <span class="badge badge-primary">{activeFilters}</span>}</button>
              <div id="ppl-filters" class={cx('filters-group', fold && 'is-open')}>
              <FilterMenu multi label={t('dash.th.status')} allLabel={t('adm.filter.all')} clearLabel={t('adm.filter.clear')} value={f.status} onChange={(s: Set<Status>) => setF({ ...f, status: s })} options={STATUSES.map((s) => ({ value: s, label: t(`dash.status.${s}`), count: counts[s] }))} />
              <FilterMenu label={t('adm.people.accounts')} allLabel={t('adm.filter.all')} clearLabel={t('adm.filter.clear')} value={f.accounts} onChange={(v: AccountKind) => setF({ ...f, accounts: v })} options={[{ value: 'github', label: 'GitHub' }, { value: 'gitlab', label: 'GitLab' }, { value: 'several', label: t('adm.people.several') }]} />
              <FilterMenu label={t('adm.people.activity')} allLabel={t('adm.filter.all')} clearLabel={t('adm.filter.clear')} value={f.activity} onChange={(v: Activity) => setF({ ...f, activity: v })} options={[{ value: 'recent', label: t('adm.people.recent') }, { value: 'quiet', label: t('adm.people.quiet') }]} />
              {repoNames.length > 1 && <FilterMenu label={t('dash.th.projects')} allLabel={t('adm.filter.all')} clearLabel={t('adm.filter.clear')} value={f.repo ?? 'any'} onChange={(v: string) => setF({ ...f, repo: v === 'any' ? null : v })} options={repoNames.map((r) => ({ value: r, label: r }))} />}
              {a.ops.length > 0 && <FilterMenu label={t('adm.people.draftFilter')} allLabel={t('adm.filter.all')} clearLabel={t('adm.filter.clear')} value={f.pending} onChange={(v: 'any' | 'changed') => setF({ ...f, pending: v })} options={[{ value: 'changed', label: t('adm.people.onlyChanged') }]} />}
              <Button round variant="link" icon="refresh" label={t('ui.reset')} title={t('ui.reset')} disabled={!filtered} onClick={() => setF(noFilters())} />
              </div>
            </div>
            {sel.size > 0 && (
              <div class="bulk" role="region" aria-label={t('adm.bulk.label')}>
                <b>{t('adm.bulk.selected', { n: sel.size })}</b>
                <Button size="sm" variant="outline" icon="close" onClick={() => setAsk({ kind: 'exclude', ids: [...sel] })}>{t('adm.people.exclude')}</Button>
                <Button size="sm" variant="outline" icon="merge" disabled={sel.size !== 2} title={sel.size !== 2 ? t('adm.bulk.mergeTwo') : undefined} onClick={() => { const [x, y] = [...sel]; setMerge({ keep: x, other: y }); }}>{t('adm.people.merge')}</Button>
                <Button size="sm" variant="link" onClick={() => setSel(new Set())}>{t('adm.bulk.clear')}</Button>
              </div>
            )}
            {loading ? <Skeleton lines={7} /> : noData ? (
              <EmptyState icon="users" title={t('adm.people.emptyTitle')} actions={<LinkButton variant="primary" icon="plus" href={hrefs.admin('people', 'new')}>{t('adm.qa.addPerson')}</LinkButton>}>{cfg.encrypted ? t('dash.encrypted') : t('adm.people.emptyText')}</EmptyState>
            ) : (
              <DataTable columns={cols} rows={rows} rowId={(p) => p.id} label={t('dash.people')} sort={sort} onSort={setSort} selected={sel} rowLabel={(p) => p.name}
                onSelect={(ids, on) => setSel((s) => { const n = new Set(s); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; })} rowClass={(p) => isOut(p) && 'is-leaving'}
                empty={<EmptyState icon="search" title={t('dash.none.title')} actions={<Button variant="outline" onClick={() => setF(noFilters())}>{t('ui.reset')}</Button>}>{t('dash.none.text')}</EmptyState>} />
            )}
            <p class="muted small">{t('dash.note')}</p>
          </>
        ) : (
          <ExcludedList list={excludedList} pending={pendingOut} onBack={(login) => a.putMany(includeOps([login]))} />
        )}
      </div>

      {open && <PersonDrawer row={open} list={rows} onClose={close} configured={configured.has(open.id)} out={isOut(open)} onExclude={() => setAsk({ kind: 'exclude', ids: [open.id] })} onBring={() => bring(open)} onMerge={() => setMerge({ keep: open.id })} />}
      {sub && sub !== 'new' && !open && !loading && <Alert tone="warning" title={t('adm.people.gone')} actions={<Button size="sm" variant="outline" onClick={close}>{t('ui.close')}</Button>}>{t('adm.people.goneText')}</Alert>}
      {sub === 'new' && <AddPerson rows={all} onClose={close} />}
      {merge && <MergeDialog rows={all} configured={configured} initial={merge} onClose={() => setMerge(null)} />}
      {ask && (
        <Confirm danger title={t('adm.people.exclTitle', { n: ask.ids.length })} confirm={t('adm.people.exclude')} cancel={t('adm.cancel')} onCancel={() => setAsk(null)} onConfirm={() => { leave(ask.ids); setAsk(null); }}>
          <p>{t('adm.people.exclText', { n: ask.ids.length })}</p>
          <ul class="plain">{ask.ids.slice(0, 5).map((id) => <li key={id}><span>{byId.get(id)?.name}</span></li>)}</ul>
          {ask.ids.length > 5 && <p class="muted small">{t('adm.people.exclMore', { n: ask.ids.length - 5 })}</p>}
        </Confirm>
      )}
    </div>
  );
}

function ExcludedList({ list, pending, onBack }: { list: string[]; pending: ReadonlySet<string>; onBack: (login: string) => void }) {
  const { t } = useApp(); const a = useAdmin();
  if (!a.configKnown) return <Alert tone="info" title={t('adm.people.outUnknownTitle')}>{t('adm.people.outUnknown')}</Alert>;
  if (!list.length) return <EmptyState icon="users" title={t('adm.people.outEmptyTitle')}>{t('adm.people.outEmpty')}</EmptyState>;
  return (
    <ul class="listing">
      {list.map((l) => (
        <li key={l}><span class="avatar sm" aria-hidden="true">{initialsOf(l)}</span><span class="grow"><b>{l}</b>{pending.has(l.toLowerCase()) && <> <Badge tone="warning">{t('adm.people.willLeave')}</Badge></>}</span><Button size="sm" variant="outline" icon="refresh" onClick={() => onBack(l)}>{t('adm.people.bringBack')}</Button></li>
      ))}
    </ul>
  );
}

function PersonDrawer({ row, list, onClose, configured, out, onExclude, onBring, onMerge }: { row: PersonRow; list: PersonRow[]; onClose: () => void; configured: boolean; out: boolean; onExclude: () => void; onBring: () => void; onMerge: () => void }) {
  const { t, locale } = useApp(); const a = useAdmin(); const nf = numberFmt(locale);
  const sum = a.data.summary?.find((s) => s.id === row.id);
  const i = list.findIndex((p) => p.id === row.id);
  const entry = ((a.config.people as Record<string, unknown>[] | undefined) ?? []).find((p) => p?.id === row.id) as { name?: string; accounts?: { platform: string; host?: string; login: string }[]; aliases?: string[]; lang?: string } | undefined;
  const [name, setName] = useState(entry?.name ?? row.name);
  useEffect(() => setName(entry?.name ?? row.name), [row.id, entry?.name]);
  const [adding, setAdding] = useState(false);
  const [plat, setPlat] = useState<'github' | 'gitlab'>('github'); const [host, setHost] = useState(''); const [login, setLogin] = useState('');
  const parsed = login.trim() ? parseAccount(login, plat, host) : null;
  const owner = parsed?.ok ? accountOwner(list.concat([]), parsed.account) : null;
  const err = parsed && !parsed.ok ? t(`adm.acct.err.${parsed.reason}`) : owner ? t('adm.acct.err.owner', { name: owner.name }) : null;
  const base = () => ({ id: row.id, name, accounts: (entry?.accounts ?? row.accounts.map((x) => ({ platform: x.platform, ...(x.host && x.host !== 'gitlab.com' ? { host: x.host } : {}), login: x.login }))) });
  const rename = (v: string) => { setName(v); if (v.trim()) a.put({ k: 'upsert', file: 'config', key: 'people', id: row.id, value: { ...base(), name: v.trim() } }, `name:${row.id}`); };
  const addAccount = () => {
    if (!parsed?.ok || err) return;
    const acc = { platform: parsed.account.platform, ...(parsed.account.host ? { host: parsed.account.host } : {}), login: parsed.account.login };
    a.put({ k: 'upsert', file: 'config', key: 'people', id: row.id, value: { ...base(), name, accounts: [...base().accounts, acc] } });
    setLogin(''); setAdding(false); a.notify(t('adm.acct.added', { login: acc.login }), a.undo);
  };
  const aliases = entry?.aliases ?? [];
  const years = Object.entries(row.byYear).sort((x, y) => y[0].localeCompare(x[0]));
  const repos = sum ? Object.entries(sum.repos).map(([n, v]) => ({ n, c: v.commits })).sort((x, y) => y.c - x.c).slice(0, 8) : [];
  return (
    <Drawer title={row.name} eyebrow={t('adm.people.detail')} closeLabel={t('ui.close')} onClose={onClose}
      footer={<><span class="muted small grow">{i >= 0 ? `${i + 1} / ${list.length}` : ''}</span>
        <Button round variant="link" icon="back" label={t('nav.prevItem')} disabled={i <= 0} onClick={() => { location.hash = hrefs.admin('people', (list[i - 1] as PersonRow).id); }} />
        <Button round variant="link" icon="next" label={t('nav.nextItem')} disabled={i < 0 || i >= list.length - 1} onClick={() => { location.hash = hrefs.admin('people', (list[i + 1] as PersonRow).id); }} /></>}>
      <div class="drawer-hero"><span class="avatar lg" aria-hidden="true">{initialsOf(row.name)}</span><div><Badge tone={tone(row.status)}>{t(`dash.status.${row.status}`)}</Badge>{out && <> <Badge tone="warning">{t('adm.people.willLeave')}</Badge></>}<p class="muted small">{t('adm.people.idLine', { id: row.id })}{configured ? ` · ${t('adm.people.configured')}` : ''}</p></div></div>
      <dl class="facts">
        <div><dt>{t('adm.people.commitsAll')}</dt><dd>{nf.format(row.total)}</dd></div>
        <div><dt>{t('dash.prs')}</dt><dd>{nf.format(row.prs)}</dd></div>
        <div><dt>{t('dash.reviews')}</dt><dd>{nf.format(row.reviews)}</dd></div>
        <div><dt>{t('dash.th.first')}</dt><dd>{dateText(locale, row.first)}</dd></div>
        <div><dt>{t('dash.th.last')}</dt><dd>{dateText(locale, row.last)}</dd></div>
      </dl>
      <section class="drawer-sec"><h3>{t('adm.people.name')}</h3><TextField label={t('adm.people.displayName')} value={name} onInput={rename} error={name.trim() ? null : t('data.err.required')} hint={t('adm.people.nameHint')} /></section>
      <section class="drawer-sec">
        <div class="sec-head"><h3>{t('adm.people.accounts')}</h3><Button size="sm" variant="outline" icon="plus" onClick={() => setAdding(!adding)} aria-expanded={adding}>{t('adm.acct.add')}</Button></div>
        <ul class="listing compact">{(entry?.accounts ?? row.accounts).map((x) => <li key={`${x.platform}:${x.login}`}><Icon name={x.platform === 'gitlab' ? 'gitlab' : x.platform === 'github' ? 'github' : 'code'} size={16} /><span class="grow">{accountLabel(x as never)}</span><span class="muted small">{x.platform}</span></li>)}{!(entry?.accounts ?? row.accounts).length && <li class="muted">{t('adm.acct.none')}</li>}</ul>
        {adding && (
          <div class="acct-form">
            <SelectField label={t('adm.acct.platform')} value={plat} onChange={setPlat} options={[{ value: 'github', label: 'GitHub' }, { value: 'gitlab', label: 'GitLab' }]} />
            {plat === 'gitlab' && <TextField label={t('adm.acct.host')} value={host} onInput={setHost} placeholder="gitlab.example.com" mono />}
            <TextField label={t('adm.acct.login')} value={login} onInput={setLogin} error={err} ok={!!parsed?.ok && !err} mono hint={t('adm.acct.loginHint')} />
            <Button variant="primary" icon="plus" disabled={!parsed?.ok || !!err} onClick={addAccount}>{t('adm.acct.addDraft')}</Button>
          </div>
        )}
      </section>
      <section class="drawer-sec">
        <h3>{t('adm.people.aliases')}</h3>
        <TokenInput label={t('adm.people.aliasLabel')} values={aliases} hint={t('adm.people.aliasHint')} removeLabel={(v) => t('adm.remove', { name: v })} placeholder="name@example.com"
          onChange={(v) => a.put({ k: 'upsert', file: 'config', key: 'people', id: row.id, value: { ...base(), name, aliases: v } })} />
      </section>
      {years.length > 0 && <section class="drawer-sec"><h3>{t('adm.people.byYear')}</h3><HBars label={t('adm.people.byYear')} rows={years.map(([y, c]) => ({ key: y, name: y, value: c, text: nf.format(c) }))} /></section>}
      {repos.length > 0 && <section class="drawer-sec"><h3>{t('dash.projects')}</h3><HBars label={t('dash.projects')} rows={repos.map((r) => ({ key: r.n, name: r.n, value: r.c, text: nf.format(r.c) }))} /></section>}
      <section class="drawer-sec drawer-actions">
        <Button variant="outline" icon="merge" onClick={onMerge}>{t('adm.people.mergeWith')}</Button>
        {out ? <Button variant="outline" icon="refresh" onClick={onBring}>{t('adm.people.cancelExclude')}</Button> : <Button variant="outline" icon="close" onClick={onExclude}>{t('adm.people.exclude')}</Button>}
        <a class="btn btn-link" href={hrefs.admin('changes')}>{t('adm.people.seeChanges')}</a>
      </section>
    </Drawer>
  );
}

export { cx, personOps };
