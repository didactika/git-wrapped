import { useState } from 'preact/hooks';
import type { TFn } from '@git-wrapped/core';
import { diffStats, type FileId, type Op } from '../shared/ops';
import type { DiffLine } from '../shared/ops.types';
import { isPlain, PLAIN_ISSUES, sayIssue } from '../shared/period';
import { openChangesPr } from '../shared/pr';
import { GITHUB_PRIVATE_SCOPE } from '../../auth/oauth';
import { canWriteRepo } from '../../auth/session';
import type { PrResult } from '../shared/configpr.types';
import { useApp } from '../../../app/ctx';
import { hrefs, type AdminPage } from '../../../app/route';
import { Alert, Badge, Button, Card, EmptyState, LinkButton, Skeleton } from '../../../ui/kit';
import { Icon, type IconName } from '../../../ui/icons';
import { Confirm } from '../../../ui/overlay';
import { CopyButton, PageHead } from '../shared/parts';
import { cx } from '../../../utils/cx';
import { useAdmin } from '../shared/state';
import type { Output } from '../shared/state.types';

/** The page where each configuration path is edited. */
export function pageOf(path: string): AdminPage {
  const k = path.split('.')[0] ?? '';
  if (/^(period|publish_on|sources|visibility|publish_private_data_unencrypted|history|people_mode)$/.test(k))
    return 'data';
  if (/^(auth|admins)$/.test(k)) return 'signin';
  if (/^(people|exclude)$/.test(k)) return 'people';
  if (/^(rules|badges|archetypes|modifiers|images)$/.test(k)) return 'studio';
  return 'settings';
}

export function describeOp(t: TFn, o: Op): { icon: IconName; text: string; page: AdminPage } {
  const key = o.key;
  const what = t(`adm.key.${key}`) === `adm.key.${key}` ? key : t(`adm.key.${key}`);
  const page = pageOf(key === 'badges' || key === 'archetypes' ? 'badges' : key);
  switch (o.k) {
    case 'set':
      return { icon: 'edit', text: t('adm.d.set', { what }), page };
    case 'unset':
      return { icon: 'trash', text: t('adm.d.unset', { what }), page };
    case 'upsert':
      return {
        icon: 'plus',
        text: t(`adm.d.upsert.${key}`, {
          id: o.id,
          name: String(
            (o.value as { name?: unknown }).name && typeof (o.value as { name?: unknown }).name === 'string'
              ? (o.value as { name: string }).name
              : o.id,
          ),
        }),
        page,
      };
    case 'drop':
      return { icon: 'trash', text: t(`adm.d.drop.${key}`, { id: o.id }), page };
    case 'add':
      return { icon: 'plus', text: t(`adm.d.add.${key}`, { value: o.value }), page };
    case 'del':
      return { icon: 'refresh', text: t(`adm.d.del.${key}`, { value: o.value }), page };
  }
}

function Diff({ lines, empty }: { lines: DiffLine[]; empty: string }) {
  if (!lines.length) return <p class="muted">{empty}</p>;
  return (
    <div class="diff" role="region" aria-label="diff" tabIndex={0}>
      {lines.map((l, i) =>
        l.t === '…' ? (
          <div key={i} class="diff-fold" aria-hidden="true">
            ⋯ {l.skipped}
          </div>
        ) : (
          <div key={i} class={cx('diff-line', l.t === '+' && 'is-add', l.t === '-' && 'is-del')}>
            <span class="diff-sign" aria-hidden="true">
              {l.t === ' ' ? '' : l.t}
            </span>
            <span class="sr">{l.t === '+' ? '+ ' : l.t === '-' ? '− ' : ''}</span>
            <code>{l.text || ' '}</code>
          </div>
        ),
      )}
    </div>
  );
}

export function Changes() {
  const { t, cfg, session, signIn, locale } = useApp();
  const a = useAdmin();
  const [file, setFile] = useState<FileId>('config');
  const [ask, setAsk] = useState<null | 'pr' | 'discard'>(null);
  const [pr, setPr] = useState<PrResult | 'working' | null>(null);
  const out: Output | undefined = a.outputs.find((o) => o.file === file) ?? a.outputs[0];
  // A pull request is written over the file of the repository: not over the copy the site carries when that one cannot be read.
  const canPr =
    session.provider === 'github' &&
    !!cfg.repository &&
    a.configKnown &&
    !(a.files.config?.state === 'ready' && a.files.config.origin === 'site');
  const granted = canWriteRepo(session);
  const src = a.files.config;
  const download = (o: Output) => {
    const url = URL.createObjectURL(new Blob([o.after], { type: 'text/yaml' }));
    const l = document.createElement('a');
    l.href = url;
    l.download = o.file === 'config' ? 'wrapped.yml' : 'rules.yml';
    l.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  const open = async () => {
    setAsk(null);
    setPr('working');
    setPr(
      await openChangesPr({
        token: session.token,
        repository: cfg.repository as string,
        files: a.outputs.map((o) => ({ file: o.file, path: o.path })),
        ops: a.ops,
        title: t('adm.changes.prTitle'),
        body: t('cfg.pr.body', { login: session.login }),
        branch: `wrapped-config-${Date.now().toString(36)}`,
      }),
    );
  };
  const sourceNote =
    src === null
      ? t('adm.loading')
      : src.state === 'ready'
        ? t(
            src.origin === 'demo'
              ? 'adm.changes.srcDemo'
              : src.origin === 'site'
                ? 'adm.changes.srcSite'
                : 'adm.changes.srcRepo',
            { path: a.paths.config },
          )
        : src.state === 'missing'
          ? t('adm.changes.srcNew', { path: a.paths.config })
          : t('adm.changes.srcNone');
  const ds = out ? diffStats(out.diff) : { added: 0, removed: 0 };

  if (!a.ops.length && pr === null) {
    return (
      <div class="adm-stack">
        <PageHead title={t('adm.nav.changes')} lede={t('adm.changes.lede')} />
        <EmptyState
          icon="pr"
          title={t('adm.changes.emptyTitle')}
          actions={
            <>
              <LinkButton variant="primary" href={hrefs.admin('data')}>
                {t('adm.nav.data')}
              </LinkButton>
              <LinkButton variant="outline" href={hrefs.admin('people')}>
                {t('adm.nav.people')}
              </LinkButton>
              <LinkButton variant="outline" href={hrefs.admin('studio')}>
                {t('adm.nav.studio')}
              </LinkButton>
            </>
          }
        >
          {t('adm.changes.emptyText')}
        </EmptyState>
        {a.canRedo && (
          <p>
            <Button variant="outline" icon="redo" onClick={a.redo}>
              {t('adm.redo')}
            </Button>
          </p>
        )}
      </div>
    );
  }
  return (
    <div class="adm-stack">
      <PageHead
        title={t('adm.nav.changes')}
        lede={t('adm.changes.lede')}
        actions={
          <Button variant="outline" icon="trash" onClick={() => setAsk('discard')} disabled={!a.ops.length}>
            {t('adm.changes.discard')}
          </Button>
        }
      />
      <p class="muted small source-note">
        <Icon name="info" size={14} />
        {sourceNote}
      </p>
      <div class="split-layout">
        <div class="adm-stack">
          <Card title={t('adm.changes.list', { n: a.ops.length })}>
            <ul class="changes">
              {a.ops.map((o, i) => {
                const d = describeOp(t, o);
                return (
                  <li key={i}>
                    <span class="changes-icon" aria-hidden="true">
                      <Icon name={d.icon} size={16} />
                    </span>
                    <a class="grow" href={hrefs.admin(d.page)}>
                      {d.text}
                    </a>
                    <Badge>{o.file === 'rules' ? 'rules' : 'config'}</Badge>
                    <Button
                      round
                      size="sm"
                      variant="link"
                      icon="close"
                      label={t('adm.changes.drop')}
                      onClick={() => a.removeAt(i)}
                    />
                  </li>
                );
              })}
            </ul>
          </Card>
          <Card
            title={t('adm.changes.diff')}
            actions={
              a.outputs.length > 1 ? (
                <div class="btn-group" role="group" aria-label={t('adm.changes.files')}>
                  {a.outputs.map((o) => (
                    <button
                      type="button"
                      key={o.file}
                      class="btn btn-outline btn-sm"
                      aria-pressed={o.file === out?.file}
                      onClick={() => setFile(o.file)}
                    >
                      {o.path.split('/').pop()}
                    </button>
                  ))}
                </div>
              ) : out ? (
                <code class="small">{out.path}</code>
              ) : undefined
            }
          >
            {a.files.config === null ? (
              <Skeleton lines={5} />
            ) : out ? (
              <>
                <p class="diff-stats">
                  <span class="is-add">+{ds.added}</span> <span class="is-del">−{ds.removed}</span>
                  {out.snippet && (
                    <>
                      {' · '}
                      <span class="muted">{t('adm.changes.snippet')}</span>
                    </>
                  )}
                </p>
                <Diff lines={out.diff} empty={t('adm.changes.noDiff')} />
              </>
            ) : null}
          </Card>
        </div>
        <aside class="adm-stack sticky-col">
          <Card title={t('adm.changes.check')}>
            {a.valid ? (
              <p class="ok-line">
                <Icon name="check" size={18} />
                {t('admin.valid')}
              </p>
            ) : (
              <>
                <p class="bad-line">
                  <Icon name="alert" size={18} />
                  {t('adm.changes.invalid')}
                </p>
                <ul class="issues">
                  {a.issues.map((i, k) => (
                    <li key={`c${k}`}>
                      <Icon name="alert" size={16} />
                      <span>
                        <a href={hrefs.admin(PLAIN_ISSUES[i.code] ?? pageOf(i.path))}>
                          {isPlain(i) ? t(`adm.nav.${PLAIN_ISSUES[i.code]}`) : i.path || t('adm.changes.yaml')}
                        </a>{' '}
                        {sayIssue(i, t, locale)}
                      </span>
                    </li>
                  ))}
                  {a.ruleIssues.map((r) => (
                    <li key={`r${r.id}`}>
                      <Icon name="alert" size={16} />
                      <span>
                        <a href={hrefs.admin('studio', `${r.kind}:${r.id}`)}>{r.id}</a> {t('adm.changes.ruleBad')}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p class="muted small">{t('adm.changes.schema')}</p>
          </Card>
          <Card title={t('adm.changes.apply')}>
            <p class="muted">{t('adm.changes.applyLede')}</p>
            <div class="apply">
              {out && <CopyButton text={out.after} label={t('cfg.copy')} done={t('cfg.copied')} />}
              {out && (
                <Button variant="outline" icon="download" onClick={() => download(out)} disabled={!a.valid}>
                  {t('cfg.download')}
                </Button>
              )}
              {canPr &&
                (granted ? (
                  <Button
                    variant="primary"
                    icon="pr"
                    busy={pr === 'working'}
                    disabled={!a.valid}
                    onClick={() => setAsk('pr')}
                  >
                    {t('cfg.pr.open')}
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    icon="lock"
                    disabled={!a.valid}
                    onClick={() =>
                      void signIn({ provider: 'github' }, { scope: GITHUB_PRIVATE_SCOPE, next: hrefs.admin('changes') })
                    }
                  >
                    {t('cfg.pr.grant')}
                  </Button>
                ))}
              {!canPr && session.provider !== 'demo' && cfg.repository && (
                <a
                  class="btn btn-outline"
                  href={`https://github.com/${cfg.repository}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Icon name="external" />
                  {t('adm.changes.openRepo')}
                </a>
              )}
            </div>
            {!a.valid && <p class="form-hint">{t('cfg.fix')}</p>}
            {canPr && !granted && (
              <p class="form-hint">
                <Icon name="lock" size={14} /> {t('cfg.pr.grantHint')}
              </p>
            )}
            {!canPr && (
              <p class="form-hint">
                {session.provider === 'demo'
                  ? t('cfg.demoHint')
                  : !a.configKnown && session.provider === 'github' && cfg.repository
                    ? t('adm.changes.noPrUnread')
                    : t('cfg.manualHint', { path: a.paths.config })}
              </p>
            )}
            {pr &&
              pr !== 'working' &&
              (pr.ok ? (
                <Alert
                  tone="success"
                  title={t('cfg.pr.done')}
                  actions={
                    <>
                      <a class="btn btn-outline btn-sm" href={pr.url} target="_blank" rel="noopener noreferrer">
                        {t('cfg.pr.view')}
                      </a>
                      <Button
                        size="sm"
                        variant="link"
                        onClick={() => {
                          a.clear();
                          setPr(null);
                          a.reloadFiles();
                        }}
                      >
                        {t('adm.changes.clearDone')}
                      </Button>
                    </>
                  }
                >
                  {t('cfg.pr.doneText')}
                </Alert>
              ) : (
                <Alert tone="danger" title={t('cfg.pr.failed')}>
                  {t(`cfg.pr.err.${pr.reason}`)}
                </Alert>
              ))}
          </Card>
        </aside>
      </div>
      {ask === 'pr' && (
        <Confirm
          title={t('adm.changes.prAskTitle')}
          confirm={t('cfg.pr.open')}
          cancel={t('adm.cancel')}
          onCancel={() => setAsk(null)}
          onConfirm={() => void open()}
        >
          <p>{t('adm.changes.prAskText', { repo: cfg.repository ?? '', n: a.ops.length })}</p>
          <ul class="plain">
            {a.outputs.map((o) => (
              <li key={o.file}>
                <code>{o.path}</code>
              </li>
            ))}
          </ul>
          <p class="muted small">{t('adm.changes.prAskHint')}</p>
        </Confirm>
      )}
      {ask === 'discard' && (
        <Confirm
          danger
          title={t('adm.changes.discardTitle')}
          confirm={t('adm.changes.discard')}
          cancel={t('adm.cancel')}
          onCancel={() => setAsk(null)}
          onConfirm={() => {
            a.discard();
            setAsk(null);
            a.notify(t('adm.changes.discarded'), a.undo);
          }}
        >
          <p>{t('adm.changes.discardText', { n: a.ops.length })}</p>
          <p class="muted small">{t('adm.changes.discardHint')}</p>
        </Confirm>
      )}
    </div>
  );
}
