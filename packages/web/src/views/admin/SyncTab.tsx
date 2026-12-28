import { useState } from 'preact/hooks';
import { GITHUB_PRIVATE_SCOPE } from '../../auth/oauth';
import { canWriteRepo } from '../../auth/session';
import { useApp } from '../../ctx';
import { dispatchWorkflow, type SyncResult } from '../../sync';
import { hrefs } from '../../route';
import { Alert, Button, Card, EmptyState } from '../../ui/kit';

/** Starts the workflow that rebuilds the site, with the administrator's own GitHub session. */
export function SyncTab() {
  const { t, cfg, session, signIn } = useApp();
  const [res, setRes] = useState<SyncResult | 'working' | null>(null);
  const workflow = cfg.workflow ?? 'wrapped.yml';
  if (session.provider === 'demo') return <EmptyState icon="info" title={t('sync.demo.title')}>{t('sync.demo.text')}</EmptyState>;
  if (session.provider !== 'github') return <EmptyState icon="info" title={t('sync.github.title')}>{t('sync.github.text')}</EmptyState>;
  if (!cfg.repository) return <EmptyState icon="alert" title={t('sync.norepo.title')}>{t('sync.norepo.text')}</EmptyState>;
  const granted = canWriteRepo(session);
  const run = async () => { setRes('working'); setRes(await dispatchWorkflow(cfg.repository as string, workflow, session.token)); };
  return (
    <div class="stack">
      <Card title={t('sync.title')}>
        <p class="muted">{t('sync.text')}</p>
        <dl class="facts inline"><div><dt>{t('sync.repo')}</dt><dd><code>{cfg.repository}</code></dd></div><div><dt>{t('sync.workflow')}</dt><dd><code>{workflow}</code></dd></div><div><dt>{t('sync.last')}</dt><dd>{new Date(cfg.generatedAt).toLocaleString()}</dd></div></dl>
        <div class="config-actions">
          {granted
            ? <Button variant="primary" icon="refresh" busy={res === 'working'} onClick={run}>{t('sync.now')}</Button>
            : <Button variant="primary" icon="lock" onClick={() => void signIn({ provider: 'github' }, { scope: GITHUB_PRIVATE_SCOPE, next: hrefs.admin('sync') })}>{t('sync.grant')}</Button>}
        </div>
        {!granted && <p class="form-hint">{t('sync.grantHint')}</p>}
        {res && res !== 'working' && (res.ok
          ? <Alert tone="success" title={t('sync.ok.title')} actions={<a class="btn btn-outline btn-sm" href={`https://github.com/${cfg.repository}/actions`} target="_blank" rel="noopener noreferrer">{t('sync.view')}</a>}>{t('sync.ok.text', { ref: res.ref })}</Alert>
          : <Alert tone="danger" title={t('sync.err.title')} actions={res.reason === 'unauthorized' ? <Button size="sm" variant="outline" onClick={() => void signIn({ provider: 'github' }, { scope: GITHUB_PRIVATE_SCOPE, next: hrefs.admin('sync') })}>{t('home.update.reauth')}</Button> : undefined}>{t(`sync.err.${res.reason}`)}</Alert>)}
      </Card>
    </div>
  );
}
