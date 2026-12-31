import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  buildRows,
  excludeOps,
  loginsOf,
  filterCount,
  filterRows,
  includeOps,
  isFiltered,
  likelyDuplicates,
  noFilters,
  sortRows,
  accountKinds,
} from './people';
import type { Activity, AccountKind, Filters, PersonRow, SortKey } from './people.types';
import { STATUSES, STATUS_LOOK } from '../shared/status';
import type { Status } from '../shared/status.types';
import { monthShift, monthsOf } from '../shared/stats';
import { useApp } from '../../../app/ctx';
import { hrefs } from '../../../app/route';
import { Alert, Badge, Button, EmptyState, LinkButton, Skeleton, Tabs } from '../../../ui/kit';
import { Icon } from '../../../ui/icons';
import { SearchBox } from '../../../ui/inputs';
import { Confirm } from '../../../ui/overlay';
import { dateText, initialsOf, numberFmt } from '../shared/format';
import { FilterMenu, PageHead, Sparkline } from '../shared/parts';
import { cx } from '../../../utils/cx';
import { AccountChip } from '../shared/accounts';
import { PersonDrawer } from './PersonDrawer';
import { AddPerson, MergeDialog } from './PeopleDialogs';
import { useAdmin } from '../shared/state';
import { StatusBadge } from '../shared/StatusBadge';
import { DataTable } from '../shared/table';
import type { Col, Sort } from '../shared/table.types';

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
  const range = useMemo(
    () => ({
      id: 'last12',
      from: months.length ? monthShift(months[months.length - 1] as string, -11) : null,
      to: months[months.length - 1] ?? null,
    }),
    [months],
  );
  const sparkMonths = useMemo(
    () =>
      months.length
        ? Array.from({ length: 12 }, (_, i) => monthShift(months[months.length - 1] as string, i - 11))
        : [],
    [months],
  );
  const all = useMemo(
    () => buildRows(a.data.index, a.data.summary, range, sparkMonths),
    [a.data.index, a.data.summary, range, sparkMonths],
  );

  // What the draft says about each person: configured explicitly, left out (pending), or touched in any way.
  const configured = useMemo(
    () => new Set(((a.config.people as { id?: string }[] | undefined) ?? []).map((p) => String(p?.id))),
    [a.config.people],
  );
  const pendingOut = useMemo(
    () =>
      new Set(
        a.ops
          .filter((o) => o.k === 'add' && o.key === 'exclude')
          .map((o) => (o as { value: string }).value.toLowerCase()),
      ),
    [a.ops],
  );
  const excludedList = useMemo(
    () => ((a.config.exclude as string[] | undefined) ?? []).map(String),
    [a.config.exclude],
  );
  const namesOf = (p: PersonRow) => loginsOf(p, a.config.people as Parameters<typeof loginsOf>[1]);
  const isOut = (p: PersonRow) => namesOf(p).some((l) => pendingOut.has(l.toLowerCase()));
  const touched = useMemo(
    () =>
      new Set([
        ...a.ops.filter((o) => o.k === 'upsert' || o.k === 'drop').map((o) => (o as { id: string }).id),
        ...all.filter(isOut).map((p) => p.id),
      ]),
    [a.ops, all, pendingOut],
  );

  const rows = useMemo(
    () => sortRows(filterRows(all, f, now, touched), sort.key as SortKey, sort.dir, locale),
    [all, f, sort, locale, touched],
  );
  const repoNames = useMemo(() => [...new Set(all.flatMap((p) => p.repos.map((r) => r.name)))].sort(), [all]);
  const dupes = useMemo(() => likelyDuplicates(all), [all]);
  const counts = useMemo(
    () =>
      Object.fromEntries(STATUSES.map((s) => [s, all.filter((p) => p.status === s).length])) as Record<Status, number>,
    [all],
  );
  const byId = useMemo(() => new Map(all.map((p) => [p.id, p])), [all]);

  useEffect(() => {
    setSel((s) => new Set([...s].filter((id) => byId.has(id))));
  }, [byId]);
  const open = sub && sub !== 'new' ? (byId.get(sub) ?? null) : null;
  const close = () => {
    location.hash = hrefs.admin('people');
  };

  const leave = (ids: string[]) => {
    const ops = ids.flatMap((id) => {
      const p = byId.get(id);
      return p && !isOut(p) ? excludeOps(p, a.config.people as Parameters<typeof excludeOps>[1]) : [];
    });
    a.putMany(ops);
    setSel(new Set());
    a.notify(t('adm.people.excludedToast', { n: ids.length }), a.undo);
  };
  const bring = (p: PersonRow) => a.putMany(includeOps(namesOf(p).filter((l) => pendingOut.has(l.toLowerCase()))));

  const chips = (p: PersonRow) =>
    p.accounts.map((x) => <AccountChip key={x.platform + (x.host ?? '') + x.login} account={x} />);
  const cols: Col<PersonRow>[] = [
    {
      key: 'name',
      label: t('dash.th.person'),
      sortable: true,
      main: true,
      render: (p) => (
        <>
          <a class="person-cell" href={hrefs.admin('people', p.id)}>
            <span class="avatar sm" aria-hidden="true">
              {initialsOf(p.name)}
            </span>
            <span class="person-name">
              <b title={p.name}>{p.name}</b>
              <small class="muted" title={p.login ? `@${p.login}` : p.id}>
                {p.login ? `@${p.login}` : p.id}
              </small>
            </span>
          </a>
          {p.accounts.length > 0 && <span class="acct-list acct-under">{chips(p)}</span>}
        </>
      ),
    },
    {
      key: 'status',
      label: t('dash.th.status'),
      sortable: true,
      render: (p) => (
        <span class="cell-badges">
          {p.status ? (
            <StatusBadge status={p.status} facts={{ last: p.last, commits: p.total }} />
          ) : (
            <span class="muted" title={t('adm.status.none')}>
              –
            </span>
          )}
          {isOut(p) && <Badge tone="warning">{t('adm.people.willLeave')}</Badge>}
          {touched.has(p.id) && !isOut(p) && <Badge tone="primary">{t('adm.people.changed')}</Badge>}
        </span>
      ),
    },
    {
      key: 'accounts',
      label: t('adm.people.accounts'),
      sortable: true,
      from: 'md',
      render: (p) => <span class="acct-list">{p.accounts.length ? chips(p) : <span class="muted">–</span>}</span>,
    },
    {
      key: 'repos',
      label: t('dash.th.projects'),
      sortable: true,
      align: 'end',
      from: 'lg',
      render: (p) => nf.format(p.repos.length),
    },
    {
      key: 'commits',
      label: t('adm.people.commits12'),
      sortable: true,
      align: 'end',
      render: (p) => (
        <span class="cell-spark">
          <Sparkline values={p.spark} width={64} height={22} />
          <b>{nf.format(p.commits)}</b>
        </span>
      ),
    },
    {
      key: 'last',
      label: t('dash.th.last'),
      sortable: true,
      from: 'lg',
      render: (p) => <span class="cell-date">{dateText(locale, p.last)}</span>,
    },
    {
      key: 'act',
      label: t('adm.people.actions'),
      render: (p) => {
        const merge = t('adm.people.rowMerge', { name: p.name });
        const leaving = t(isOut(p) ? 'adm.people.rowKeep' : 'adm.people.rowExclude', { name: p.name });
        return (
          <span class="row-icons">
            <Button
              round
              variant="link"
              icon="merge"
              label={merge}
              title={merge}
              disabled={all.length < 2}
              onClick={() => setMerge({ keep: p.id })}
            />
            {isOut(p) ? (
              <Button round variant="link" icon="refresh" label={leaving} title={leaving} onClick={() => bring(p)} />
            ) : (
              <Button
                round
                variant="link"
                icon="exclude"
                class="is-danger"
                label={leaving}
                title={leaving}
                onClick={() => setAsk({ kind: 'exclude', ids: [p.id] })}
              />
            )}
          </span>
        );
      },
    },
  ];
  const loading = a.data.status === 'loading';
  const noData = !loading && !all.length;
  const filtered = isFiltered(f);
  const activeFilters = filterCount(f);

  return (
    <div class="adm-stack">
      <PageHead
        title={t('adm.nav.people')}
        lede={t('adm.people.lede')}
        actions={
          <>
            <Button variant="outline" icon="merge" onClick={() => setMerge({})} disabled={all.length < 2}>
              {t('adm.people.merge')}
            </Button>
            <LinkButton variant="primary" icon="plus" href={hrefs.admin('people', 'new')}>
              {t('adm.qa.addPerson')}
            </LinkButton>
          </>
        }
      />
      <Tabs
        label={t('adm.nav.people')}
        idPrefix="ppl"
        value={tab}
        onSelect={setTab}
        items={[
          { id: 'in', label: t('adm.people.tabIn', { n: all.length }), icon: 'users' },
          { id: 'out', label: t('adm.people.tabOut', { n: excludedList.length }), icon: 'close' },
        ]}
      />
      <div role="tabpanel" id="ppl-panel" aria-labelledby={`ppl-tab-${tab}`} class="adm-stack">
        {tab === 'in' ? (
          <>
            {dupes.length > 0 && !filtered && (
              <Alert
                tone="info"
                title={t('adm.people.dupTitle', { n: dupes.length })}
                actions={
                  <Button
                    size="sm"
                    variant="outline"
                    icon="merge"
                    onClick={() =>
                      setMerge({
                        keep: (dupes[0] as [PersonRow, PersonRow])[0].id,
                        other: (dupes[0] as [PersonRow, PersonRow])[1].id,
                      })
                    }
                  >
                    {t('adm.people.dupReview')}
                  </Button>
                }
              >
                {t('adm.people.dupText', {
                  a: (dupes[0] as [PersonRow, PersonRow])[0].name,
                  b: (dupes[0] as [PersonRow, PersonRow])[1].name,
                })}
              </Alert>
            )}
            <div class="toolbar adm-toolbar">
              <SearchBox
                label={t('dash.search')}
                value={f.q}
                onInput={(q) => setF({ ...f, q })}
                clearLabel={t('ui.clear')}
              />
              <button
                type="button"
                class="btn btn-outline filters-toggle"
                aria-expanded={fold}
                aria-controls="ppl-filters"
                onClick={() => setFold(!fold)}
              >
                <Icon name="sliders" />
                {t('adm.filter.filters')}
                {activeFilters > 0 && <span class="badge badge-primary">{activeFilters}</span>}
              </button>
              <div id="ppl-filters" class={cx('filters-group', fold && 'is-open')}>
                <FilterMenu
                  multi
                  label={t('dash.th.status')}
                  allLabel={t('adm.filter.all')}
                  clearLabel={t('adm.filter.clear')}
                  value={f.status}
                  onChange={(s: Set<Status>) => setF({ ...f, status: s })}
                  options={STATUSES.map((s) => ({
                    value: s,
                    label: t(`dash.status.${s}`),
                    count: counts[s],
                    icon: STATUS_LOOK[s].icon,
                  }))}
                />
                <FilterMenu
                  label={t('adm.people.accounts')}
                  allLabel={t('adm.filter.all')}
                  clearLabel={t('adm.filter.clear')}
                  value={f.accounts}
                  onChange={(v: AccountKind) => setF({ ...f, accounts: v })}
                  options={[...accountKinds(all, locale), { value: 'several', label: t('adm.people.several') }]}
                />
                <FilterMenu
                  label={t('adm.people.activity')}
                  allLabel={t('adm.filter.all')}
                  clearLabel={t('adm.filter.clear')}
                  value={f.activity}
                  onChange={(v: Activity) => setF({ ...f, activity: v })}
                  options={[
                    { value: 'recent', label: t('adm.people.recent') },
                    { value: 'quiet', label: t('adm.people.quiet') },
                  ]}
                />
                {repoNames.length > 1 && (
                  <FilterMenu
                    label={t('dash.th.projects')}
                    allLabel={t('adm.filter.all')}
                    clearLabel={t('adm.filter.clear')}
                    value={f.repo ?? 'any'}
                    onChange={(v: string) => setF({ ...f, repo: v === 'any' ? null : v })}
                    options={repoNames.map((r) => ({ value: r, label: r }))}
                  />
                )}
                {a.ops.length > 0 && (
                  <FilterMenu
                    label={t('adm.people.draftFilter')}
                    allLabel={t('adm.filter.all')}
                    clearLabel={t('adm.filter.clear')}
                    value={f.pending}
                    onChange={(v: 'any' | 'changed') => setF({ ...f, pending: v })}
                    options={[{ value: 'changed', label: t('adm.people.onlyChanged') }]}
                  />
                )}
                <Button
                  round
                  variant="link"
                  icon="refresh"
                  label={t('ui.reset')}
                  title={t('ui.reset')}
                  disabled={!filtered}
                  onClick={() => setF(noFilters())}
                />
              </div>
            </div>
            {sel.size > 0 && (
              <div class="bulk" role="region" aria-label={t('adm.bulk.label')}>
                <b>{t('adm.bulk.selected', { n: sel.size })}</b>
                <Button
                  size="sm"
                  variant="outline"
                  icon="close"
                  onClick={() => setAsk({ kind: 'exclude', ids: [...sel] })}
                >
                  {t('adm.people.exclude')}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  icon="merge"
                  disabled={sel.size !== 2}
                  title={sel.size !== 2 ? t('adm.bulk.mergeTwo') : undefined}
                  onClick={() => {
                    const [x, y] = [...sel];
                    setMerge({ keep: x, other: y });
                  }}
                >
                  {t('adm.people.merge')}
                </Button>
                <Button size="sm" variant="link" onClick={() => setSel(new Set())}>
                  {t('adm.bulk.clear')}
                </Button>
              </div>
            )}
            {loading ? (
              <Skeleton lines={7} />
            ) : noData ? (
              <EmptyState
                icon="users"
                title={t('adm.people.emptyTitle')}
                actions={
                  <LinkButton variant="primary" icon="plus" href={hrefs.admin('people', 'new')}>
                    {t('adm.qa.addPerson')}
                  </LinkButton>
                }
              >
                {cfg.encrypted ? t('dash.encrypted') : t('adm.people.emptyText')}
              </EmptyState>
            ) : (
              <DataTable
                columns={cols}
                rows={rows}
                rowId={(p) => p.id}
                label={t('dash.people')}
                sort={sort}
                onSort={setSort}
                selected={sel}
                rowLabel={(p) => p.name}
                onSelect={(ids, on) =>
                  setSel((s) => {
                    const n = new Set(s);
                    ids.forEach((id) => (on ? n.add(id) : n.delete(id)));
                    return n;
                  })
                }
                rowClass={(p) => isOut(p) && 'is-leaving'}
                empty={
                  <EmptyState
                    icon="search"
                    title={t('dash.none.title')}
                    actions={
                      <Button variant="outline" onClick={() => setF(noFilters())}>
                        {t('ui.reset')}
                      </Button>
                    }
                  >
                    {t('dash.none.text')}
                  </EmptyState>
                }
              />
            )}
            <p class="muted small">{t('dash.note')}</p>
          </>
        ) : (
          <ExcludedList list={excludedList} pending={pendingOut} onBack={(login) => a.putMany(includeOps([login]))} />
        )}
      </div>

      {open && (
        <PersonDrawer
          row={open}
          all={all}
          list={rows}
          onClose={close}
          configured={configured.has(open.id)}
          out={isOut(open)}
          changed={touched.has(open.id)}
          onExclude={() => setAsk({ kind: 'exclude', ids: [open.id] })}
          onBring={() => bring(open)}
          onMerge={() => setMerge({ keep: open.id })}
        />
      )}
      {sub && sub !== 'new' && !open && !loading && (
        <Alert
          tone="warning"
          title={t('adm.people.gone')}
          actions={
            <Button size="sm" variant="outline" onClick={close}>
              {t('ui.close')}
            </Button>
          }
        >
          {t('adm.people.goneText')}
        </Alert>
      )}
      {sub === 'new' && <AddPerson rows={all} onClose={close} />}
      {merge && <MergeDialog rows={all} configured={configured} initial={merge} onClose={() => setMerge(null)} />}
      {ask && (
        <Confirm
          danger
          title={t('adm.people.exclTitle', { n: ask.ids.length })}
          confirm={t('adm.people.exclude')}
          cancel={t('adm.cancel')}
          onCancel={() => setAsk(null)}
          onConfirm={() => {
            leave(ask.ids);
            setAsk(null);
          }}
        >
          <p>{t('adm.people.exclText', { n: ask.ids.length })}</p>
          <ul class="plain">
            {ask.ids.slice(0, 5).map((id) => (
              <li key={id}>
                <span>{byId.get(id)?.name}</span>
              </li>
            ))}
          </ul>
          {ask.ids.length > 5 && <p class="muted small">{t('adm.people.exclMore', { n: ask.ids.length - 5 })}</p>}
        </Confirm>
      )}
    </div>
  );
}

function ExcludedList({
  list,
  pending,
  onBack,
}: {
  list: string[];
  pending: ReadonlySet<string>;
  onBack: (login: string) => void;
}) {
  const { t } = useApp();
  const a = useAdmin();
  if (!a.configKnown)
    return (
      <Alert tone="info" title={t('adm.people.outUnknownTitle')}>
        {t('adm.people.outUnknown')}
      </Alert>
    );
  if (!list.length)
    return (
      <EmptyState icon="users" title={t('adm.people.outEmptyTitle')}>
        {t('adm.people.outEmpty')}
      </EmptyState>
    );
  return (
    <ul class="listing">
      {list.map((l) => (
        <li key={l}>
          <span class="avatar sm" aria-hidden="true">
            {initialsOf(l)}
          </span>
          <span class="grow">
            <b>{l}</b>
            {pending.has(l.toLowerCase()) && (
              <>
                {' '}
                <Badge tone="warning">{t('adm.people.willLeave')}</Badge>
              </>
            )}
          </span>
          <Button size="sm" variant="outline" icon="refresh" onClick={() => onBack(l)}>
            {t('adm.people.bringBack')}
          </Button>
        </li>
      ))}
    </ul>
  );
}
