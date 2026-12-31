import { useMemo, useState } from 'preact/hooks';
import { repoAllowed, resolvePeriod, DEFAULT_ROLLOVER, type PeriodConfig, sourceId } from '@git-wrapped/core';
import { everyYear, historyClash, isPlain, periodClash, sayIssue } from '../shared/period';
import { platformName } from '../shared/platforms';
import { hasFilter, newSource, reposOf, sourceTitle } from './sources';
import type { SourceEntry } from './sources.types';
import { knownSource, mainData } from '../shared/unknown';
import { useApp } from '../../../app/ctx';
import { hrefs } from '../../../app/route';
import { Alert, Badge, Button, Card, EmptyState, Switch } from '../../../ui/kit';
import { Icon, platformIcon } from '../../../ui/icons';
import { SearchBox, SelectField, TextField } from '../../../ui/inputs';
import { Confirm, Modal } from '../../../ui/overlay';
import { CredentialsCard } from './CredentialsCard';
import { dateText, monthsLong, numberFmt } from '../shared/format';
import { PageHead, RadioCards, Fixed, FixedNote } from '../shared/parts';
import { cx } from '../../../utils/cx';
import { SourceEditor } from './SourceEditor';
import { useAdmin } from '../shared/state';

const MODES = ['calendar-year', 'rolling-12-months', 'half-year', 'quarter', 'three-years', 'custom'] as const;
const DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));

function MonthDay({
  label,
  dayLabel,
  value,
  onChange,
  months,
}: {
  label: string;
  dayLabel: string;
  value: string;
  onChange: (v: string) => void;
  months: string[];
}) {
  const [m = '01', d = '01'] = value.split('-');
  return (
    <div class="pair">
      <SelectField
        label={label}
        value={m}
        onChange={(v) => onChange(`${v}-${d}`)}
        options={months.map((n, i) => ({ value: String(i + 1).padStart(2, '0'), label: n }))}
      />
      <SelectField
        label={dayLabel}
        value={d}
        onChange={(v) => onChange(`${m}-${v}`)}
        options={DAYS.map((x) => ({ value: x, label: String(Number(x)) }))}
      />
    </div>
  );
}

export function DataPage() {
  const { t, locale } = useApp();
  const a = useAdmin();
  const nf = numberFmt(locale);
  const months = useMemo(() => monthsLong(locale), [locale]);
  const period = (a.config.period ?? {}) as Partial<PeriodConfig> & { compare_previous?: boolean };
  const mode = (period.mode ?? 'calendar-year') as (typeof MODES)[number];
  const sources = (a.config.sources as SourceEntry[] | undefined) ?? [];
  const [edit, setEdit] = useState<{ index: number; src: SourceEntry } | null>(null);
  const [del, setDel] = useState<number | null>(null);
  const [repoList, setRepoList] = useState(false);
  /** A choice that clashes with another setting waits here, unwritten, until it is decided. */
  const [held, setHeld] = useState<(typeof MODES)[number] | null>(null);
  const [heldHistory, setHeldHistory] = useState(false);
  const periodWith = (p: Record<string, unknown>) => {
    const next: Record<string, unknown> = { ...period, ...p };
    for (const k of Object.keys(next)) if (next[k] === undefined || next[k] === '') delete next[k];
    if (next.mode !== 'custom') {
      delete next.start;
      delete next.months;
    }
    return next;
  };
  const setPeriod = (p: Record<string, unknown>) => a.setKey('period', periodWith(p), 'period');
  const modeValue = (m: (typeof MODES)[number]) => ({
    mode: m,
    ...(m === 'custom' ? { start: period.start ?? '09-01', months: period.months ?? 12 } : {}),
  });
  const chooseMode = (m: (typeof MODES)[number]) => {
    if (periodClash(a.config, m)) setHeld(m);
    else {
      setHeld(null);
      setPeriod(modeValue(m));
    }
  };
  const clash = held ? periodClash(a.config, held) : null;
  const publishEveryYear = () => {
    if (held) a.setKeys({ period: periodWith(modeValue(held)), years: everyYear(a.config.years) });
    setHeld(null);
  };
  const chooseHistory = (v: string) => {
    const no = !!historyClash(a.config, v);
    setHeldHistory(no);
    if (!no) a.setKey('history', v);
  };
  const timezone = (a.config.timezone as string | undefined) ?? 'UTC';
  const rollover = period.rollover ?? DEFAULT_ROLLOVER;
  const resolved = useMemo(() => {
    try {
      return resolvePeriod(
        { mode, year: period.year, start: period.start, months: period.months, rollover } as PeriodConfig,
        new Date(),
        timezone,
      );
    } catch {
      return null;
    }
  }, [mode, period.year, period.start, period.months, rollover, timezone]);
  /** The year that applies today when none is written. */
  const automaticYear = useMemo(() => {
    try {
      return resolvePeriod({ mode, rollover } as PeriodConfig, new Date(), timezone).end.slice(0, 4);
    } catch {
      return '';
    }
  }, [mode, rollover, timezone]);
  const customMonths = Number(period.months ?? 12);
  const yearNum = period.year;
  const known = a.configKnown;
  const fixed = a.fixed;
  const fixedText = t('adm.live.fixed', { path: a.paths.config });

  // The preview: what the filters of the sources let through, out of the repositories the last synchronisation published.
  const preview = useMemo(() => {
    const repos = [...new Set((a.data.summary ?? []).flatMap((r) => Object.keys(r.repos)))].sort();
    const filters = sources
      .filter((s) => (knownSource(s) ? hasFilter(s.type) : !!s.repos))
      .map((s) => ({
        include: s.repos?.include?.length ? s.repos.include : ['*'],
        exclude: s.repos?.exclude ?? [],
        archived: s.repos?.archived ?? true,
        forks: s.repos?.forks ?? false,
        branches: s.repos?.branches ?? 'all',
      }));
    const passes = (name: string) => !filters.length || filters.some((f) => repoAllowed(f, name, {}));
    const list = repos.map((name) => ({ name, ok: passes(name) }));
    const keep = new Set(list.filter((x) => x.ok).map((x) => x.name));
    const people = (a.data.summary ?? []).filter((p) => Object.keys(p.repos).some((r) => keep.has(r))).length;
    return { list, ok: keep.size, total: repos.length, people, totalPeople: (a.data.summary ?? []).length };
  }, [a.data.summary, JSON.stringify(sources)]);

  // Where settings are stored, a source keeps everything but which of its repositories are read.
  const saveFilters = (src: SourceEntry) => {
    const id = sourceId(src as Record<string, unknown>);
    if (id)
      a.setKey('source_filters', {
        ...(a.config.source_filters as Record<string, unknown> | undefined),
        [id]: src.repos ?? {},
      });
    setEdit(null);
  };
  const saveSource = (i: number, src: SourceEntry) => {
    if (fixed) {
      saveFilters(src);
      return;
    }
    const next = [...sources];
    if (i >= sources.length) next.push(src);
    else next[i] = src;
    a.setKey('sources', next);
    setEdit(null);
    a.notify(t('adm.data.sourceSaved'), a.undo);
  };
  const dataIssues = a.issues.filter((i) =>
    /^(period|publish_on|visibility|publish_private_data_unencrypted|sources|history|people_mode|years|notifications|archive)/.test(
      i.path,
    ),
  );

  return (
    <div class="adm-stack">
      <PageHead title={t('adm.nav.data')} lede={t('adm.data.lede')} />
      {!known && a.files.config !== null && (
        <Alert tone="info" title={t('adm.data.unreadTitle')}>
          {t('adm.data.unread')}
        </Alert>
      )}
      <div class="split-layout">
        <div class="adm-stack">
          <Card title={t('data.period.title')}>
            <p class="muted">{t('adm.data.periodLede')}</p>
            <RadioCards
              cols={3}
              label={t('admin.period')}
              value={clash ? held! : mode}
              onChange={chooseMode}
              options={MODES.map((m) => ({
                value: m,
                label: t(`admin.period.${m}`),
                hint: t(`adm.period.hint.${m}`),
                icon: 'calendar',
              }))}
            />
            {clash && (
              <Alert
                tone="warning"
                actions={
                  <>
                    {clash === 'years.mode' && (
                      <Button size="sm" variant="primary" onClick={publishEveryYear}>
                        {t('adm.data.everyYear')}
                      </Button>
                    )}
                    <Button size="sm" variant="outline" onClick={() => setHeld(null)}>
                      {t(mode === 'calendar-year' ? 'adm.data.keepCalendar' : 'adm.data.keepPeriod')}
                    </Button>
                  </>
                }
              >
                {t(clash === 'years.mode' ? 'adm.data.yearsNeedCalendar' : `adm.issue.${clash}`)}
              </Alert>
            )}
            <div class="form-grid">
              {mode === 'custom' && (
                <MonthDay
                  dayLabel={t('data.day')}
                  label={t('admin.start')}
                  value={period.start ?? '09-01'}
                  months={months}
                  onChange={(v) => setPeriod({ start: v })}
                />
              )}
              {mode === 'custom' && (
                <TextField
                  label={t('admin.months')}
                  type="number"
                  min={1}
                  max={60}
                  value={String(customMonths)}
                  onInput={(v) => setPeriod({ months: v === '' ? undefined : Number(v) })}
                  error={customMonths >= 1 && customMonths <= 60 ? null : t('data.err.months')}
                  ok={customMonths >= 1 && customMonths <= 60}
                />
              )}
              {mode !== 'rolling-12-months' && (
                <TextField
                  label={t('adm.data.year')}
                  type="number"
                  min={2000}
                  max={2100}
                  value={yearNum ? String(yearNum) : ''}
                  placeholder={automaticYear}
                  onInput={(v) => setPeriod({ year: v === '' ? undefined : Number(v) })}
                  hint={t(mode === 'calendar-year' ? 'adm.data.yearAutoHint' : 'adm.data.yearHint')}
                />
              )}
            </div>
            {mode === 'calendar-year' && !period.year && (
              <>
                <MonthDay
                  dayLabel={t('data.day')}
                  label={t('adm.data.rollover')}
                  value={rollover}
                  months={months}
                  onChange={(v) => setPeriod({ rollover: v === DEFAULT_ROLLOVER ? undefined : v })}
                />
                <p class="form-hint">{t('adm.data.rolloverHint')}</p>
              </>
            )}
            <div class="switches">
              <Switch
                label={t('adm.data.compare')}
                checked={period.compare_previous !== false}
                onChange={(v) => setPeriod({ compare_previous: v ? undefined : false })}
              />
            </div>
          </Card>

          <Card title={t('adm.data.generated')}>
            <p class="muted">{t('adm.data.generatedLede')}</p>
            <MonthDay
              dayLabel={t('data.day')}
              label={t('admin.publish')}
              value={(a.config.publish_on as string | undefined) ?? '12-01'}
              months={months}
              onChange={(v) => a.setKey('publish_on', v, 'publish_on')}
            />
          </Card>

          <Card
            title={t('data.sources.title')}
            actions={
              fixed ? undefined : (
                <Button
                  size="sm"
                  variant="outline"
                  icon="plus"
                  onClick={() => setEdit({ index: sources.length, src: newSource('github') })}
                >
                  {t('adm.data.addSource')}
                </Button>
              )
            }
          >
            {fixed ? (
              <FixedNote text={t('adm.live.fixedSources', { path: a.paths.config })} />
            ) : (
              <p class="muted">{t('adm.data.sourcesText')}</p>
            )}
            {sources.length === 0 ? (
              <EmptyState
                icon="code"
                title={t('adm.data.noSources')}
                actions={
                  <Button variant="primary" icon="plus" onClick={() => setEdit({ index: 0, src: newSource('github') })}>
                    {t('adm.data.addSource')}
                  </Button>
                }
              >
                {t('adm.data.noSourcesAny')}
              </EmptyState>
            ) : (
              <ul class="source-list">
                {sources.map((s, i) =>
                  !knownSource(s) ? (
                    <li key={i} class="source is-readonly">
                      <span class="source-icon" aria-hidden="true">
                        <Icon name="code" size={20} />
                      </span>
                      <div class="source-main">
                        <span class="cell-badges">
                          <b>{s.type}</b>
                          <Badge>{t('adm.unknown.badge')}</Badge>
                        </span>
                        <dl class="kept-data">
                          {mainData(s).map(([k, v]) => (
                            <div key={k}>
                              <dt>{k}</dt>
                              <dd>{v}</dd>
                            </div>
                          ))}
                        </dl>
                        <span class="muted small">{t('adm.unknown.note')}</span>
                      </div>
                    </li>
                  ) : (
                    <li key={i} class="source">
                      <span class="source-icon" aria-hidden="true">
                        <Icon name={platformIcon(s.type)} size={20} />
                      </span>
                      <div class="source-main">
                        <b title={sourceTitle(s)}>{sourceTitle(s)}</b>
                        <span class="muted small">
                          {platformName(s.type)}
                          {' · '}
                          {!hasFilter(s.type)
                            ? t('adm.data.oneRepo')
                            : t('adm.data.filterSummary', {
                                inc: (s.repos?.include?.length ? s.repos.include : ['*']).join(', '),
                                exc: s.repos?.exclude?.length ?? 0,
                              })}
                        </span>
                        <span class="cell-badges">
                          {hasFilter(s.type) && reposOf(s).archived && <Badge>{t('admin.archived')}</Badge>}
                          {s.repos?.forks && <Badge>{t('admin.forks')}</Badge>}
                        </span>
                      </div>
                      <div class="source-tools">
                        {(!fixed || (hasFilter(s.type) && !!sourceId(s as Record<string, unknown>))) && (
                          <Button
                            round
                            variant="link"
                            icon="edit"
                            label={t('adm.data.editSource', { name: sourceTitle(s) })}
                            onClick={() => setEdit({ index: i, src: JSON.parse(JSON.stringify(s)) })}
                          />
                        )}
                        {!fixed && (
                          <Button
                            round
                            variant="link"
                            icon="trash"
                            label={t('adm.data.removeSource', { name: sourceTitle(s) })}
                            onClick={() => setDel(i)}
                          />
                        )}
                      </div>
                    </li>
                  ),
                )}
              </ul>
            )}
          </Card>

          <CredentialsCard sources={known ? sources : null} />

          <Card title={t('adm.data.scope')}>
            <h3 class="sub">{t('admin.visibility')}</h3>
            {fixed && <FixedNote text={fixedText} />}
            <Fixed when={fixed}>
              <RadioCards
                label={t('admin.visibility')}
                value={(a.config.visibility as string | undefined) ?? 'public'}
                onChange={(v) => a.setKey('visibility', v)}
                options={[
                  { value: 'public', label: t('admin.vis.public'), hint: t('adm.data.vis.public'), icon: 'globe' },
                  { value: 'all', label: t('admin.vis.all'), hint: t('adm.data.vis.all'), icon: 'lock' },
                ]}
              />
              {a.config.visibility === 'all' && a.config.encrypt !== true && (
                <div class="field">
                  <div class="switches">
                    <Switch
                      label={t('adm.data.publishPrivate')}
                      checked={a.config.publish_private_data_unencrypted === true}
                      onChange={(v) => a.setKey('publish_private_data_unencrypted', v ? true : undefined)}
                    />
                  </div>
                  <p class="form-hint">{t('adm.data.publishPrivateHint')}</p>
                </div>
              )}
            </Fixed>
            <h3 class="sub">{t('adm.data.history')}</h3>
            <RadioCards
              label={t('adm.data.history')}
              value={(a.config.history as string | undefined) ?? 'all'}
              onChange={chooseHistory}
              options={[
                { value: 'all', label: t('adm.data.history.all'), hint: t('adm.data.history.allHint'), icon: 'clock' },
                {
                  value: 'period',
                  label: t('adm.data.history.period'),
                  hint: t('adm.data.history.periodHint'),
                  icon: 'calendar',
                },
              ]}
            />
            {heldHistory && (
              <Alert
                tone="warning"
                actions={
                  <Button size="sm" variant="outline" onClick={() => setHeldHistory(false)}>
                    {t('adm.data.keepHistory')}
                  </Button>
                }
              >
                {t('adm.issue.archive.mode')}
              </Alert>
            )}
            <h3 class="sub">{t('adm.data.peopleMode')}</h3>
            <RadioCards
              label={t('adm.data.peopleMode')}
              value={(a.config.people_mode as string | undefined) ?? 'all-contributors'}
              onChange={(v) => a.setKey('people_mode', v)}
              options={[
                {
                  value: 'all-contributors',
                  label: t('adm.data.pm.all'),
                  hint: t('adm.data.pm.allHint'),
                  icon: 'users',
                },
                { value: 'list', label: t('adm.data.pm.list'), hint: t('adm.data.pm.listHint'), icon: 'user' },
              ]}
            />
          </Card>
        </div>

        <aside class="adm-stack sticky-col" aria-label={t('adm.data.preview')}>
          <Card title={t('adm.data.preview')} class="preview-card">
            <div class="preview-item">
              <span class="eyebrow">{t('data.period.title')}</span>
              {resolved ? (
                <>
                  <b>{resolved.label}</b>
                  <span class="muted">
                    {dateText(locale, resolved.start)} – {dateText(locale, resolved.end)}
                    {' · '}
                    {t('adm.data.months', { n: resolved.months })}
                  </span>
                </>
              ) : (
                <span class="muted">–</span>
              )}
            </div>
            <div class="preview-item">
              <span class="eyebrow">{t('adm.data.reposIn')}</span>
              {preview.total ? (
                <>
                  <b>{t('adm.data.of', { a: nf.format(preview.ok), b: nf.format(preview.total) })}</b>
                  <span class="meter" aria-hidden="true">
                    <span style={{ width: `${(preview.ok / Math.max(1, preview.total)) * 100}%` }} />
                  </span>
                  <Button size="sm" variant="link" onClick={() => setRepoList(true)}>
                    {t('adm.data.seeRepos')}
                  </Button>
                </>
              ) : (
                <span class="muted">{t('adm.data.noRepoData')}</span>
              )}
            </div>
            <div class="preview-item">
              <span class="eyebrow">{t('adm.data.peopleIn')}</span>
              {preview.totalPeople ? (
                <b>{t('adm.data.of', { a: nf.format(preview.people), b: nf.format(preview.totalPeople) })}</b>
              ) : (
                <span class="muted">–</span>
              )}
            </div>
            <p class="muted small">{t('adm.data.previewNote')}</p>
          </Card>
          <Card title={t('adm.data.check')}>
            {dataIssues.length === 0 ? (
              <p class="ok-line">
                <Icon name="check" size={18} />
                {t('admin.valid')}
              </p>
            ) : (
              <ul class="issues">
                {dataIssues.map((i, k) => (
                  <li key={k}>
                    <Icon name="alert" size={16} />
                    <span>
                      {!isPlain(i) && <code>{i.path}</code>} {sayIssue(i, t, locale)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <a class="btn btn-outline btn-sm" href={hrefs.admin('changes')}>
              <Icon name={a.saving ? 'clock' : 'pr'} size={16} />
              {a.saving
                ? t('adm.live.history')
                : a.ops.length
                  ? t('adm.changes.pill', { n: a.ops.length })
                  : t('adm.changes.none')}
            </a>
          </Card>
        </aside>
      </div>

      {edit && (
        <SourceEditor
          filtersOnly={fixed}
          value={edit.src}
          isNew={edit.index >= sources.length}
          onClose={() => setEdit(null)}
          onSave={(s) => saveSource(edit.index, s)}
        />
      )}
      {del !== null && (
        <Confirm
          danger
          title={t('adm.data.removeTitle')}
          confirm={t('adm.data.removeConfirm')}
          cancel={t('adm.cancel')}
          onCancel={() => setDel(null)}
          onConfirm={() => {
            a.setKey(
              'sources',
              sources.filter((_, k) => k !== del),
            );
            setDel(null);
            a.notify(t('adm.data.sourceRemoved'), a.undo);
          }}
        >
          <p>{t('adm.data.removeText', { name: sourceTitle(sources[del] as SourceEntry) })}</p>
        </Confirm>
      )}
      {repoList && <RepoList list={preview.list} onClose={() => setRepoList(false)} />}
    </div>
  );
}

function RepoList({ list, onClose }: { list: { name: string; ok: boolean }[]; onClose: () => void }) {
  const { t } = useApp();
  const [q, setQ] = useState('');
  const [only, setOnly] = useState<'all' | 'in' | 'out'>('all');
  const shown = list.filter(
    (r) => r.name.toLowerCase().includes(q.trim().toLowerCase()) && (only === 'all' || (only === 'in') === r.ok),
  );
  return (
    <Modal
      title={t('adm.data.reposTitle')}
      lede={t('adm.data.reposLede')}
      icon="code"
      closeLabel={t('ui.close')}
      onClose={onClose}
    >
      <div class="adm-stack">
        <div class="toolbar">
          <SearchBox label={t('adm.data.searchRepo')} value={q} onInput={setQ} clearLabel={t('ui.clear')} />
        </div>
        <div class="chips" role="group" aria-label={t('adm.data.reposTitle')}>
          {(['all', 'in', 'out'] as const).map((k) => (
            <button type="button" key={k} class="chip" aria-pressed={only === k} onClick={() => setOnly(k)}>
              {t(`adm.data.repos.${k}`)}
            </button>
          ))}
        </div>
        <ul class="listing compact repo-scroll">
          {shown.map((r) => (
            <li key={r.name}>
              <Icon name="code" size={16} />
              <span class="grow" title={r.name}>
                {r.name}
              </span>
              <Badge tone={r.ok ? 'success' : 'secondary'}>
                {r.ok ? t('adm.data.repos.inBadge') : t('adm.data.repos.outBadge')}
              </Badge>
            </li>
          ))}
          {!shown.length && <li class="muted">{t('dash.none.title')}</li>}
        </ul>
      </div>
    </Modal>
  );
}

export { cx };
