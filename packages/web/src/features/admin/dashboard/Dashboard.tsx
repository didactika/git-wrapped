import { KpisSkeleton } from '../../../app/PageSkeleton';
import { useMemo, useState } from 'preact/hooks';
import { PLATFORMS, dayOf, type WrappedBundle } from '@git-wrapped/core';
import { STATUSES, STATUS_LOOK } from '../shared/status';
import type { Status } from '../shared/status.types';
import {
  change,
  comparison,
  healthNotes,
  heat,
  isDemo,
  monthly,
  monthsOf,
  rangesFor,
  ranking,
  statusCounts,
  topRepos,
  totals,
} from '../shared/stats';
import type { Range } from '../shared/stats.types';
import { visibleProviders } from '../../auth/providers';
import { useApp } from '../../../app/ctx';
import { hrefs } from '../../../app/route';
import { Alert, Badge, Card, EmptyState, LinkButton, Switch } from '../../../ui/kit';
import { Icon, platformIcon } from '../../../ui/icons';
import { archetypeName, bundleYear } from '../../../ui/labels';
import { useCountUp } from '../../../ui/hooks';
import {
  compactFmt,
  dateText,
  firstName,
  initialsOf,
  monthText,
  monthsShort,
  numberFmt,
  relative,
} from '../shared/format';
import { useSchedule } from '../shared/hooks';
import { AdminName } from '../shared/accounts';
import { AreaChart, HBars, Heatmap, PageHead, SplitBar, Sparkline } from '../shared/parts';
import { cx } from '../../../utils/cx';
import { useAdmin } from '../shared/state';
import { StatusBadge } from '../shared/StatusBadge';
import { cadenceOf } from '../shared/runs';

const RANK = 'gw:admin-rank';
/** How many faces a state shows on the dashboard; the rest are in the list of people. */
const FACES = 16;
const rankOn = (): boolean => {
  try {
    return localStorage.getItem(RANK) === '1';
  } catch {
    return false;
  }
};

function Kpi({
  label,
  value,
  hint,
  delta,
  spark,
  deltaLabel,
}: {
  label: string;
  value: number | string;
  hint?: string;
  delta?: number | null;
  spark?: number[];
  deltaLabel?: string;
}) {
  const { t, locale } = useApp();
  const [v, ref] = useCountUp(typeof value === 'number' ? value : 0);
  return (
    <div class="kpi">
      <span class="eyebrow">{label}</span>
      <b class="kpi-value" ref={ref as never}>
        {typeof value === 'number' ? numberFmt(locale).format(v) : value}
      </b>
      <span class="kpi-foot">
        {delta !== undefined && delta !== null && (
          <span class={cx('kpi-delta', delta > 0 && 'is-up', delta < 0 && 'is-down')} title={deltaLabel}>
            {delta === 0 ? t('jx.same') : `${delta > 0 ? '▲' : '▼'} ${Math.abs(delta)} %`}
          </span>
        )}
        {hint && <span class="muted">{hint}</span>}
      </span>
      {spark && (
        <span class="kpi-spark">
          <Sparkline values={spark} width={88} height={30} />
        </span>
      )}
    </div>
  );
}

export function Dashboard() {
  const { t, cfg, locale, session, roles, person } = useApp();
  const a = useAdmin();
  const { data } = a;
  const nf = numberFmt(locale);
  const cf = compactFmt(locale);
  const [rangeId, setRangeId] = useState('last12');
  const [rank, setRank] = useState(rankOn);
  const schedule = useSchedule();
  const rows = data.summary ?? [];
  const months = useMemo(() => monthsOf(rows), [rows]);
  const ranges = useMemo(() => rangesFor(months), [months]);
  const range: Range = ranges.find((r) => r.id === rangeId) ?? (ranges[0] as Range);
  const now = useMemo(() => new Date(), []);

  const view = useMemo(() => {
    if (!rows.length) return null;
    const against =
      cfg.comparePrevious === false
        ? null
        : comparison(range, months, dayOf(cfg.generatedAt, cfg.timezone).slice(0, 7));
    const tt = totals(rows, range);
    const delta = against
      ? change(totals(rows, against.current).commits, totals(rows, against.previous).commits)
      : null;
    const series = monthly(rows, range, months);
    return {
      tt,
      delta,
      against,
      series,
      heat: heat(rows),
      repos: topRepos(rows, range, 6),
      rank: ranking(rows, range, 8),
      status: statusCounts(rows),
    };
  }, [rows, range, months, cfg]);

  const providers = visibleProviders(cfg.auth);
  const notes = healthNotes({
    demo: isDemo(cfg),
    encrypted: cfg.encrypted,
    keyProxy: !!cfg.auth?.keyProxy,
    providers: providers.length,
    repository: cfg.repository ?? null,
    generatedAt: cfg.generatedAt,
    people: cfg.people,
    hasSummary: !!data.summary,
    now,
    configReadable: a.configKnown,
    personalLinks: cfg.personalLinks,
  });
  const rangeName = (r: Range) =>
    r.id === 'last12' ? t('adm.dash.last12') : r.id === 'all' ? t('adm.dash.all') : r.id;
  // Who is in each state, by name: a way into each panel, never an order of merit.
  const byName = useMemo(() => [...rows].sort((a, b) => a.name.localeCompare(b.name, locale)), [rows, locale]);
  const faces = (status: Status) => {
    const list = byName.filter((p) => p.status === status);
    return (
      list.length > 0 && (
        <ul class="team-people">
          {list.slice(0, FACES).map((p) => (
            <li key={p.id}>
              <a
                class="btn btn-link btn-icon team-person"
                href={hrefs.admin('people', p.id)}
                title={p.name}
                aria-label={p.name}
              >
                <span class="avatar sm" aria-hidden="true">
                  {initialsOf(p.name)}
                </span>
              </a>
            </li>
          ))}
          {list.length > FACES && (
            <li>
              <a class="btn btn-link btn-sm" href={hrefs.admin('people')}>
                {t('adm.dash.morePeople', { n: list.length - FACES })}
              </a>
            </li>
          )}
        </ul>
      )
    );
  };
  // An encrypted site names nobody: there the list is that of the configuration the administration carries.
  const admins = (a.config.admins as string[] | undefined) ?? cfg.admins ?? [];
  const bundle =
    person.status === 'ready' ? (person.file.bundles[person.file.current] as WrappedBundle | undefined) : undefined;
  // Somebody may have no archetype: a rules file can leave none to give.
  const mineText = (b: WrappedBundle): string => {
    const commits = nf.format(b.stats['volume.commits']);
    const archetype = archetypeName(t, locale, b);
    return archetype ? t('adm.dash.mineText', { commits, archetype }) : t('adm.dash.mineCommits', { commits });
  };
  const synced = new Date(cfg.generatedAt);
  const cad = schedule.state === 'ready' && schedule.crons[0] ? cadenceOf(schedule.crons[0]) : null;

  return (
    <div class="adm-stack">
      <PageHead
        title={t('adm.dash.hello', { name: firstName(session.name) })}
        eyebrow={cfg.title}
        lede={t('adm.dash.lede', { period: cfg.period, people: cfg.people, n: cfg.people })}
        actions={
          <>
            <LinkButton variant="primary" icon="refresh" href={hrefs.admin('sync')}>
              {t('adm.qa.sync')}
            </LinkButton>
            <LinkButton variant="outline" icon="plus" href={hrefs.admin('people', 'new')}>
              {t('adm.qa.addPerson')}
            </LinkButton>
            <LinkButton variant="outline" icon="calendar" href={hrefs.admin('data')}>
              {t('adm.qa.period')}
            </LinkButton>
          </>
        }
      />

      {notes.length > 0 && (
        <section class="notes" aria-label={t('adm.dash.notes')}>
          {notes.map((n) => (
            <Alert
              key={n.id}
              tone={n.tone === 'info' ? 'info' : n.tone === 'danger' ? 'danger' : 'warning'}
              title={t(`adm.note.${n.id}.title`)}
              actions={
                n.id === 'demo' ? undefined : (
                  <LinkButton size="sm" variant="outline" href={hrefs.admin(n.page)}>
                    {t(`adm.note.${n.id}.action`)}
                  </LinkButton>
                )
              }
            >
              {t(n.id === 'noProviders' ? 'adm.note.noProviders.textAny' : `adm.note.${n.id}.text`, n.vars)}
            </Alert>
          ))}
        </section>
      )}

      {roles.includes('person') && bundle && (
        <section class="mine" aria-label={t('adm.dash.mine')}>
          <span class="mine-badge" aria-hidden="true">
            <Icon name="sparkle" size={22} />
          </span>
          <div class="mine-text">
            <b>{t('adm.dash.mineTitle', { year: bundleYear(bundle) })}</b>
            <span class="muted">{mineText(bundle)}</span>
          </div>
          <LinkButton
            variant="primary"
            icon="play"
            href={hrefs.wrapped(person.status === 'ready' ? person.file.current : bundleYear(bundle))}
          >
            {t('adm.dash.mineOpen')}
          </LinkButton>
          <LinkButton variant="outline" href={hrefs.home}>
            {t('adm.dash.mineHome')}
          </LinkButton>
        </section>
      )}

      {data.status === 'loading' ? (
        <>
          <div class="range-bar" aria-hidden="true">
            <span class="ghost chip">000000000000</span>
          </div>
          <KpisSkeleton t={t} />
        </>
      ) : !view ? (
        <EmptyState
          icon="info"
          title={t('dash.noSummary')}
          actions={
            <LinkButton variant="primary" href={hrefs.admin('sync')}>
              {t('adm.qa.sync')}
            </LinkButton>
          }
        >
          {cfg.encrypted ? t('dash.encrypted') : t('dash.noSummaryText')}
        </EmptyState>
      ) : (
        <>
          <div class="range-bar">
            <div class="chips" role="group" aria-label={t('adm.dash.range')}>
              {ranges.map((r) => (
                <button
                  type="button"
                  key={r.id}
                  class="chip"
                  aria-pressed={r.id === range.id}
                  onClick={() => setRangeId(r.id)}
                >
                  {rangeName(r)}
                </button>
              ))}
            </div>
            <span class="muted small">
              {range.from
                ? `${monthText(locale, range.from, 'long')} – ${monthText(locale, range.to as string, 'long')}`
                : t('adm.dash.allHint')}
            </span>
          </div>
          <div class="kpis">
            <Kpi
              label={t('adm.kpi.people')}
              value={view.status.activa}
              hint={t('adm.kpi.peopleOf', { n: rows.length, past: view.status.pasada })}
            />
            <Kpi
              label={t('adm.kpi.commits')}
              value={view.tt.commits}
              delta={view.delta}
              deltaLabel={t('adm.kpi.vsPrev')}
              hint={
                view.against?.partial && view.delta !== null
                  ? t('adm.kpi.sameMonths', {
                      from: monthText(locale, view.against.current.from as string),
                      to: monthText(locale, view.against.current.to as string),
                      year: (view.against.previous.to as string).slice(0, 4),
                    })
                  : undefined
              }
              spark={view.series.map((x) => x.commits)}
            />
            <Kpi label={t('adm.kpi.prs')} value={view.tt.prs} hint={t('adm.kpi.history')} />
            <Kpi label={t('adm.kpi.reviews')} value={view.tt.reviews} hint={t('adm.kpi.history')} />
            <Kpi
              label={t('adm.kpi.repos')}
              value={view.tt.repos}
              hint={t('adm.kpi.reposHint', { n: view.tt.people })}
            />
            <div class="kpi">
              <span class="eyebrow">{t('adm.kpi.sync')}</span>
              <b class="kpi-value kpi-text">{relative(locale, synced, now)}</b>
              <span class="kpi-foot muted">{dateText(locale, cfg.generatedAt, true)}</span>
              <span class="kpi-foot muted">
                {schedule.state === 'ready' && schedule.next
                  ? t('adm.kpi.next', { when: relative(locale, schedule.next, now) })
                  : schedule.state === 'loading'
                    ? t('adm.loading')
                    : cad
                      ? t('adm.kpi.cadence')
                      : t('adm.kpi.noSchedule')}
              </span>
            </div>
          </div>

          <div class="dash-grid">
            <Card
              title={t('adm.dash.activity')}
              class="span-8"
              actions={<Badge tone="primary">{rangeName(range)}</Badge>}
            >
              <AreaChart
                data={view.series}
                label={t('adm.dash.activityAria')}
                format={(n) => t('u.commits', { n })}
                monthLabel={(m) => monthText(locale, m)}
              />
            </Card>
            <Card
              title={t('adm.dash.access')}
              class="span-4 card-access"
              actions={
                <a class="btn btn-link btn-sm" href={hrefs.admin('signin')}>
                  {t('adm.dash.manage')}
                </a>
              }
            >
              {providers.length ? (
                <ul class="plist">
                  {providers.map((p) => (
                    <li key={p.id}>
                      <span class="plist-icon">
                        <Icon name={platformIcon(p.type)} size={18} />
                      </span>
                      <span class="plist-name">{p.label ?? p.host ?? PLATFORMS[p.type].name}</span>
                      <Badge tone="success">{t('adm.on')}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p class="muted">
                  {t(
                    isDemo(cfg)
                      ? 'adm.dash.demoAccess'
                      : cfg.encrypted && cfg.personalLinks !== false
                        ? 'adm.dash.linkAccess'
                        : 'adm.dash.noAccess',
                  )}
                </p>
              )}
              {admins.length ? (
                <>
                  <h3 class="sub">{t('adm.admins.title')}</h3>
                  <ul class="plist">
                    {admins.map((x) => (
                      <li key={x}>
                        <span class="avatar sm" aria-hidden="true">
                          {initialsOf(x)}
                        </span>
                        <span class="plist-name">
                          <AdminName entry={x} />
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p class="muted small">{t('adm.dash.admins', { n: 0 })}</p>
              )}
            </Card>

            <Card title={t('adm.dash.heat')} class="span-12 heat-card">
              <Heatmap
                years={view.heat.years}
                cells={view.heat.cells}
                max={view.heat.max}
                months={monthsShort(locale)}
                format={(n) => cf.format(n)}
                label={t('adm.dash.heatAria')}
              />
            </Card>
            <Card title={t('adm.dash.repos')} class="span-6">
              <HBars
                label={t('adm.dash.repos')}
                rows={view.repos.map((r) => ({
                  key: r.name,
                  name: r.name,
                  value: r.commits,
                  text: nf.format(r.commits),
                  hint: t('adm.dash.repoPeople', { n: r.people }),
                }))}
              />
            </Card>
            <Card
              title={t('adm.dash.team')}
              class="span-6"
              actions={
                <Switch
                  label={t('adm.dash.rank')}
                  checked={rank}
                  onChange={(v) => {
                    setRank(v);
                    try {
                      localStorage.setItem(RANK, v ? '1' : '0');
                    } catch {
                      /* not remembered */
                    }
                  }}
                />
              }
            >
              <SplitBar
                label={t('adm.dash.teamAria')}
                parts={STATUSES.map((s) => ({
                  key: s,
                  value: view.status[s],
                  name: <StatusBadge status={s} />,
                  tone: STATUS_LOOK[s].tone,
                  who: faces(s),
                }))}
              />
              {rank ? (
                <>
                  <h3 class="sub">{t('adm.dash.ranking')}</h3>
                  <HBars
                    label={t('adm.dash.ranking')}
                    rows={view.rank.map((r) => ({
                      key: r.id,
                      name: r.name,
                      value: r.commits,
                      text: nf.format(r.commits),
                    }))}
                  />
                  <p class="muted small">{t('dash.note')}</p>
                </>
              ) : (
                <p class="muted small">{t('adm.dash.rankOff')}</p>
              )}
              <div class="row-actions">
                <a class="btn btn-outline btn-sm" href={hrefs.admin('people')}>
                  <Icon name="users" size={16} />
                  {t('adm.dash.seePeople')}
                </a>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
