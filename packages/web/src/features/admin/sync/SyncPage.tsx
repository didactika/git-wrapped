import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { DEFAULT_REMINDERS, daysUntil } from '@git-wrapped/core';
import { cadenceOf, cronFor, listRuns, stageOf } from '../shared/runs';
import type { Run, RunsResult, Stage } from '../shared/runs.types';
import { GITHUB_PRIVATE_SCOPE } from '../../auth/oauth';
import { canWriteRepo } from '../../auth/session';
import { useApp } from '../../../app/ctx';
import { hrefs } from '../../../app/route';
import { dispatchWorkflow } from './sync';
import type { SyncResult } from './sync.types';
import { Alert, Badge, Button, Card, EmptyState, Skeleton } from '../../../ui/kit';
import { Icon } from '../../../ui/icons';
import { Confirm } from '../../../ui/overlay';
import { dateText, relative } from '../shared/format';
import { useSchedule } from '../shared/hooks';
import { CopyButton, PageHead, Stepper } from '../shared/parts';
import { cx } from '../../../utils/cx';
import { ProfileLink } from '../shared/accounts';

const TONE: Record<Stage, 'success' | 'danger' | 'secondary' | 'info' | 'warning'> = {
  success: 'success',
  failed: 'danger',
  cancelled: 'secondary',
  running: 'info',
  queued: 'warning',
};
const duration = (r: Run) => {
  const s = Math.max(0, Math.round((new Date(r.updatedAt).getTime() - new Date(r.createdAt).getTime()) / 1000));
  return s >= 3600
    ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`
    : s >= 60
      ? `${Math.floor(s / 60)} min ${s % 60} s`
      : `${s} s`;
};

export function SyncPage() {
  const { t, cfg, session, locale, signIn } = useApp();
  const workflow = cfg.workflow ?? 'wrapped.yml';
  const schedule = useSchedule();
  const now = new Date();
  const [runs, setRuns] = useState<RunsResult | 'loading'>('loading');
  const [res, setRes] = useState<SyncResult | 'working' | null>(null);
  const [ask, setAsk] = useState(false);
  const [tracking, setTracking] = useState<number | null>(null); // the moment the run was started, while it is being followed
  const [since, setSince] = useState<number | null>(null); // the same moment, kept after it ends to tell what happened
  const timer = useRef(0);
  const real = session.provider === 'github' && !!cfg.repository;
  const granted = canWriteRepo(session);

  const refresh = useCallback(async () => {
    if (!real) return null;
    const r = await listRuns(cfg.repository as string, workflow, session.token);
    setRuns(r);
    return r;
  }, [real, cfg.repository, workflow, session.token]);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  // While a run started from here is going, the list is read again every few seconds until it ends.
  useEffect(() => {
    if (tracking === null) return;
    const tick = async () => {
      const r = await refresh();
      const mine = r?.ok ? r.runs.find((x) => new Date(x.createdAt).getTime() >= tracking - 30_000) : undefined;
      if (Date.now() - tracking > 15 * 60_000 || (mine && ['success', 'failed', 'cancelled'].includes(stageOf(mine)))) {
        setTracking(null);
        return;
      }
      timer.current = window.setTimeout(() => void tick(), 5000);
    };
    timer.current = window.setTimeout(() => void tick(), 3500);
    return () => clearTimeout(timer.current);
  }, [tracking, refresh]);

  const run = async () => {
    setAsk(false);
    setRes('working');
    const r = await dispatchWorkflow(cfg.repository as string, workflow, session.token);
    setRes(r);
    if (r.ok) {
      const n = Date.now();
      setSince(n);
      setTracking(n);
    }
  };
  const list = runs !== 'loading' && runs.ok ? runs.runs : [];
  const current = since !== null ? list.find((x) => new Date(x.createdAt).getTime() >= since - 30_000) : undefined;
  const stage: Stage | 'waiting' = current ? stageOf(current) : tracking !== null ? 'waiting' : 'success';
  const step = stage === 'waiting' ? 0 : stage === 'queued' ? 0 : stage === 'running' ? 1 : 2;
  const cad = schedule.state === 'ready' && schedule.crons[0] ? cadenceOf(schedule.crons[0]) : null;
  const weekday = (n: number) =>
    new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 7 + n)));
  const when = cad ? `${String(cad.hour).padStart(2, '0')}:${String(cad.minute).padStart(2, '0')} UTC` : '';
  const left = cfg.publishOn ? daysUntil(cfg.publishOn) : null;

  return (
    <div class="adm-stack">
      <PageHead title={t('adm.nav.sync')} lede={t('adm.sync.lede')} />
      {session.provider === 'demo' && (
        <Alert tone="info" title={t('sync.demo.title')}>
          {t('sync.demo.text')}
        </Alert>
      )}
      {session.provider !== 'demo' && session.provider !== 'github' && (
        <Alert tone="info" title={t('sync.github.title')}>
          {t(cfg.repository ? 'sync.github.text' : 'sync.github.textNoRepo')}
        </Alert>
      )}
      {session.provider === 'github' && !cfg.repository && (
        <Alert tone="warning" title={t('sync.norepo.title')}>
          {t('sync.norepo.text')}
        </Alert>
      )}

      <div class="split-layout is-even">
        <div class="adm-stack">
          <Card title={t('adm.sync.status')}>
            <div class="sync-hero">
              <span class={cx('sync-icon', tracking !== null && 'is-busy')} aria-hidden="true">
                <Icon name="refresh" size={26} />
              </span>
              <div class="sync-main">
                <b>{t('adm.sync.last', { when: relative(locale, new Date(cfg.generatedAt), now) })}</b>
                <span class="muted">{dateText(locale, cfg.generatedAt, true)}</span>
                <dl class="facts inline compact">
                  {cfg.repository && (
                    <div>
                      <dt>{t('sync.repo')}</dt>
                      <dd>
                        <code>{cfg.repository}</code>
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt>{t('sync.workflow')}</dt>
                    <dd>
                      <code>{workflow}</code>
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
            <div class="config-actions">
              {real &&
                (granted ? (
                  <Button
                    variant="primary"
                    icon="refresh"
                    busy={res === 'working' || tracking !== null}
                    onClick={() => setAsk(true)}
                  >
                    {t('sync.now')}
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    icon="lock"
                    onClick={() =>
                      void signIn({ provider: 'github' }, { scope: GITHUB_PRIVATE_SCOPE, next: hrefs.admin('sync') })
                    }
                  >
                    {t('sync.grant')}
                  </Button>
                ))}
              {session.provider === 'demo' && (
                <Button variant="primary" icon="refresh" disabled>
                  {t('sync.now')}
                </Button>
              )}
              {cfg.repository && (
                <a
                  class={`btn ${real || session.provider === 'demo' ? 'btn-outline' : 'btn-primary'}`}
                  href={`https://github.com/${cfg.repository}/actions${real ? '' : `/workflows/${encodeURIComponent(workflow)}`}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Icon name="external" />
                  {t(real || session.provider === 'demo' ? 'sync.view' : 'sync.openWorkflow')}
                </a>
              )}
            </div>
            {real && !granted && <p class="form-hint">{t('sync.grantHint')}</p>}
            {tracking !== null && (
              <div class="progress" aria-live="polite">
                <Stepper
                  label={t('adm.sync.progress')}
                  current={step}
                  steps={[t('adm.sync.step.queued'), t('adm.sync.step.running'), t('adm.sync.step.done')]}
                />
                <p class="muted">{stage === 'waiting' ? t('adm.sync.waiting') : t(`adm.sync.stage.${stage}`)}</p>
              </div>
            )}
            {res && res !== 'working' && !res.ok && (
              <Alert
                tone="danger"
                title={t('sync.err.title')}
                actions={
                  res.reason === 'unauthorized' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void signIn({ provider: 'github' }, { scope: GITHUB_PRIVATE_SCOPE, next: hrefs.admin('sync') })
                      }
                    >
                      {t('home.update.reauth')}
                    </Button>
                  ) : undefined
                }
              >
                {t(`sync.err.${res.reason}`)}
              </Alert>
            )}
            {res && res !== 'working' && res.ok && tracking === null && current && stageOf(current) === 'success' && (
              <Alert tone="success" title={t('adm.sync.doneTitle')}>
                {t('adm.sync.doneText')}
              </Alert>
            )}
            {tracking === null && current && stageOf(current) === 'failed' && (
              <Alert
                tone="danger"
                title={t('adm.sync.failedTitle')}
                actions={
                  current.url ? (
                    <a class="btn btn-outline btn-sm" href={current.url} target="_blank" rel="noopener noreferrer">
                      {t('adm.sync.viewRun')}
                    </a>
                  ) : undefined
                }
              >
                {t('adm.sync.failedText')}
              </Alert>
            )}
          </Card>

          <Card
            title={t('adm.sync.history')}
            actions={
              real ? (
                <Button
                  round
                  variant="link"
                  icon="refresh"
                  label={t('adm.sync.reload')}
                  onClick={() => {
                    setRuns('loading');
                    void refresh();
                  }}
                />
              ) : undefined
            }
          >
            {!real ? (
              <p class="muted">{t('adm.sync.historyNone')}</p>
            ) : runs === 'loading' ? (
              <Skeleton lines={4} />
            ) : !runs.ok ? (
              <Alert tone="info" title={t('adm.sync.runsErr')}>
                {t(`adm.sync.runsErr.${runs.reason}`)}
              </Alert>
            ) : list.length === 0 ? (
              <EmptyState icon="clock" title={t('adm.sync.noRuns')}>
                {t('adm.sync.noRunsText')}
              </EmptyState>
            ) : (
              <ul class="runs">
                {list.map((r) => {
                  const s = stageOf(r);
                  return (
                    <li key={r.id}>
                      <Badge tone={TONE[s]}>{t(`adm.sync.stage.${s}.short`)}</Badge>
                      <span class="grow">
                        <b>#{r.number}</b>{' '}
                        <span class="muted">
                          {t(
                            r.event === 'schedule'
                              ? 'adm.sync.ev.schedule'
                              : r.event === 'workflow_dispatch'
                                ? 'adm.sync.ev.manual'
                                : 'adm.sync.ev.other',
                          )}
                          {r.actor && r.event !== 'schedule' && (
                            <>
                              {' · '}
                              {/\[bot\]$/.test(r.actor) ? (
                                `@${r.actor}`
                              ) : (
                                <ProfileLink
                                  url={`https://github.com/${encodeURIComponent(r.actor)}`}
                                  name={r.actor}
                                  platform="GitHub"
                                  class="account-name"
                                >
                                  @{r.actor}
                                </ProfileLink>
                              )}
                            </>
                          )}
                        </span>
                      </span>
                      <span class="muted small" title={dateText(locale, r.createdAt, true)}>
                        {relative(locale, new Date(r.createdAt), now)}
                      </span>
                      <span class="muted small run-dur">{s === 'running' || s === 'queued' ? '…' : duration(r)}</span>
                      {r.url && (
                        <a
                          class="btn btn-link btn-icon btn-sm"
                          href={r.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={t('adm.sync.viewRunN', { n: r.number })}
                        >
                          <Icon name="external" size={16} />
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        <div class="adm-stack">
          <Card title={t('adm.sync.schedule')}>
            {schedule.state === 'loading' ? (
              <Skeleton lines={3} />
            ) : schedule.state === 'ready' ? (
              <>
                <p>
                  {cad && cad.kind === 'weekly'
                    ? t('adm.sync.cad.weekly', { day: weekday(cad.dow ?? 1), time: when })
                    : cad && cad.kind === 'monthly'
                      ? t('adm.sync.cad.monthly', { day: cad.dom ?? 1, time: when })
                      : cad && cad.kind === 'daily'
                        ? t('adm.sync.cad.daily', { time: when })
                        : t('adm.sync.cad.custom')}
                </p>
                <ul class="plain">
                  {schedule.crons.map((c) => (
                    <li key={c}>
                      <code>{c}</code>
                    </li>
                  ))}
                </ul>
                {schedule.next && (
                  <p class="ok-line">
                    <Icon name="clock" size={18} />
                    {t('adm.sync.next', {
                      when: dateText(locale, schedule.next.toISOString(), true),
                      rel: relative(locale, schedule.next, now),
                    })}
                  </p>
                )}
              </>
            ) : (
              <p class="muted">
                {session.provider === 'demo'
                  ? t('adm.sync.scheduleDemo')
                  : schedule.state === 'none'
                    ? t('adm.sync.noSchedule')
                    : t('adm.sync.scheduleUnknown')}
              </p>
            )}
            <h3 class="sub">{t('adm.sync.change')}</h3>
            <p class="muted">{t('adm.sync.changeText', { workflow })}</p>
            <div class="snippets">
              <div class="copy-line">
                <span>
                  <b>{t('adm.sync.weekly')}</b> <code>{cronFor('weekly')}</code>
                </span>
                <CopyButton size="sm" text={cronFor('weekly')} label={t('adm.copy')} done={t('cfg.copied')} />
              </div>
              <div class="copy-line">
                <span>
                  <b>{t('adm.sync.monthly')}</b> <code>{cronFor('monthly')}</code>
                </span>
                <CopyButton size="sm" text={cronFor('monthly')} label={t('adm.copy')} done={t('cfg.copied')} />
              </div>
            </div>
            <p class="form-hint">{t('adm.sync.utc')}</p>
          </Card>
          <Card title={t('adm.sync.reminders')}>
            {cfg.publishOn ? (
              <>
                <p class="ok-line">
                  <Icon name="calendar" size={18} />
                  {t('adm.sync.publishOn', { date: cfg.publishOn, days: left ?? 0, n: left ?? 0 })}
                </p>
                <p class="muted">
                  {t('adm.sync.remindersText', { list: DEFAULT_REMINDERS.map((x) => x.replace('d', '')).join(', ') })}
                </p>
              </>
            ) : (
              <p class="muted">{t('adm.sync.noPublishOn')}</p>
            )}
            <a class="btn btn-outline btn-sm" href={hrefs.admin('data')}>
              <Icon name="calendar" size={16} />
              {t('adm.sync.setDate')}
            </a>
          </Card>
        </div>
      </div>
      {ask && (
        <Confirm
          title={t('adm.sync.askTitle')}
          confirm={t('sync.now')}
          cancel={t('adm.cancel')}
          onCancel={() => setAsk(false)}
          onConfirm={() => void run()}
        >
          <p>{t('adm.sync.askText', { repo: cfg.repository ?? '' })}</p>
        </Confirm>
      )}
    </div>
  );
}
