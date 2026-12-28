import { useState } from 'preact/hooks';
import { stringify } from 'yaml';
import { GITHUB_PRIVATE_SCOPE } from '../../auth/oauth';
import { canWriteRepo } from '../../auth/session';
import { openConfigPr, type PrResult } from '../../configpr';
import { useApp } from '../../ctx';
import { Alert, Button, Card } from '../../ui/kit';
import { Icon } from '../../ui/icons';

/** The result of a form: the YAML to apply, and the easiest safe ways to apply it (copy, download, or a pull request from the administrator's own session). */
export function ConfigOutput({ patch, valid, title, next, pr: allowPr = true, hint }: { patch: Record<string, unknown>; valid: boolean; title: string; next: string; pr?: boolean; hint?: string }) {
  const { t, cfg, session, signIn } = useApp();
  const [copied, setCopied] = useState(false);
  const [pr, setPr] = useState<PrResult | 'working' | null>(null);
  const yaml = stringify(patch);
  const path = cfg.configPath ?? 'config/wrapped.yml';
  const canPr = allowPr && session.provider === 'github' && !!cfg.repository;
  const granted = canWriteRepo(session);

  const copy = async () => { try { await navigator.clipboard.writeText(yaml); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { /* the text stays selectable */ } };
  const download = () => {
    const url = URL.createObjectURL(new Blob([yaml], { type: 'text/yaml' }));
    const a = document.createElement('a'); a.href = url; a.download = 'wrapped-changes.yml'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  const open = async () => {
    setPr('working');
    setPr(await openConfigPr({ token: session.token, repository: cfg.repository as string, path, patch, title, body: t('cfg.pr.body', { login: session.login }), branch: `wrapped-config-${Date.now().toString(36)}` }));
  };
  return (
    <Card title={allowPr ? <>{t('cfg.title')} <code class="path">{path}</code></> : t('cfg.result')} class="config-out">
      <pre class="code" tabIndex={0} aria-label={t('cfg.yaml')}>{yaml}</pre>
      <div class="config-actions">
        <Button variant="outline" icon={copied ? 'check' : 'copy'} onClick={copy} disabled={!valid}>{copied ? t('cfg.copied') : t('cfg.copy')}</Button>
        <Button variant="outline" icon="save" onClick={download} disabled={!valid}>{t('cfg.download')}</Button>
        {canPr && (granted
          ? <Button variant="primary" icon="external" busy={pr === 'working'} disabled={!valid} onClick={open}>{t('cfg.pr.open')}</Button>
          : <Button variant="primary" icon="lock" disabled={!valid} onClick={() => void signIn({ provider: 'github' }, { scope: GITHUB_PRIVATE_SCOPE, next })}>{t('cfg.pr.grant')}</Button>)}
      </div>
      {!valid && <p class="form-hint">{t('cfg.fix')}</p>}
      {canPr && !granted && <p class="form-hint"><Icon name="lock" size={14} /> {t('cfg.pr.grantHint')}</p>}
      {!canPr && <p class="form-hint">{hint ?? t(session.provider === 'demo' ? 'cfg.demoHint' : 'cfg.manualHint', { path })}</p>}
      {pr && pr !== 'working' && (pr.ok
        ? <Alert tone="success" title={t('cfg.pr.done')} actions={<a class="btn btn-outline btn-sm" href={pr.url} target="_blank" rel="noopener noreferrer">{t('cfg.pr.view')}</a>}>{t('cfg.pr.doneText')}</Alert>
        : <Alert tone="danger" title={t('cfg.pr.failed')}>{t(`cfg.pr.err.${pr.reason}`)}</Alert>)}
    </Card>
  );
}
