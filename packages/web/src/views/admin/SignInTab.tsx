import { useMemo, useState } from 'preact/hooks';
import { authPatch, draftsFrom, hasErrors, move, validateDrafts, type Draft } from '../../auth/draft';
import { redirectUriOf } from '../../auth/oauth';
import { useApp } from '../../ctx';
import { hrefs } from '../../route';
import { Alert, Badge, Button, Card, Switch } from '../../ui/kit';
import { Icon } from '../../ui/icons';
import { TextField } from '../../ui/inputs';
import { ConfigOutput } from './ConfigOutput';

type Probe = 'idle' | 'checking' | 'ok' | 'fail';
const target = (d: Draft): string | null => { try { return d.type === 'gitlab' ? (d.host.trim() ? `https://${d.host.trim().replace(/^https?:\/\//, '')}/` : null) : (d.proxy.trim() ? new URL(d.proxy.trim()).origin + '/' : null); } catch { return null; } };

/** Which sign-in buttons appear on the login screen: switch them on and off, put them in order and add a GitLab of your own. */
export function SignInTab() {
  const { t, cfg, session } = useApp();
  const [list, setList] = useState<Draft[]>(() => { const d = draftsFrom(cfg.auth); return !d.length && session.provider === 'demo' ? [{ type: 'github', label: '', host: '', clientId: '', proxy: '', visible: true }] : d; });
  const [probe, setProbe] = useState<Record<number, Probe>>({});
  const errors = useMemo(() => validateDrafts(list), [list]);
  const callback = redirectUriOf(location);
  const set = (i: number, p: Partial<Draft>) => { setList(list.map((d, k) => (k === i ? { ...d, ...p } : d))); setProbe({}); };
  const check = async (i: number) => {
    const url = target(list[i] as Draft); if (!url) return;
    setProbe((p) => ({ ...p, [i]: 'checking' }));
    try { await fetch(url, { mode: 'no-cors', cache: 'no-store' }); setProbe((p) => ({ ...p, [i]: 'ok' })); } catch { setProbe((p) => ({ ...p, [i]: 'fail' })); }
  };
  const err = (i: number, f: keyof NonNullable<(typeof errors)[number]>) => { const e = errors[i]?.[f]; return e ? t(`signin.err.${e}`) : null; };
  const hasGithub = list.some((d) => d.type === 'github');
  const shown = list.filter((d, i) => d.visible && !Object.keys(errors[i] ?? {}).length);

  return (
    <div class="stack">
      <Card title={t('signin.title')}>
        <p class="muted">{t('signin.lede')}</p>
        <div class="callback">
          <span class="eyebrow">{t('signin.callback')}</span>
          <code>{callback}</code>
          <span class="form-hint">{t('signin.callbackHint')}</span>
        </div>
        {!list.length && <Alert tone="info" title={t('signin.empty.title')}>{t('signin.empty.text')}</Alert>}
        <ol class="provider-list">
          {list.map((d, i) => (
            <li key={i} class={`provider${d.visible ? '' : ' is-off'}`}>
              <header class="provider-head">
                <span class="provider-name"><Icon name={d.type} size={20} /><b>{d.label || (d.type === 'github' ? 'GitHub' : d.host || 'GitLab')}</b>
                  {probe[i] === 'ok' && <Badge tone="success">{t('signin.reachable')}</Badge>}{probe[i] === 'fail' && <Badge tone="danger">{t('signin.unreachable')}</Badge>}
                  {!d.visible && <Badge>{t('signin.hidden')}</Badge>}</span>
                <span class="provider-tools">
                  <Switch label={t('signin.show')} checked={d.visible} onChange={(v) => set(i, { visible: v })} />
                  <Button round variant="link" icon="back" class="rot-up" label={t('signin.up')} disabled={i === 0} onClick={() => setList(move(list, i, i - 1))} />
                  <Button round variant="link" icon="back" class="rot-down" label={t('signin.down')} disabled={i === list.length - 1} onClick={() => setList(move(list, i, i + 1))} />
                  <Button round variant="link" icon="close" label={t('signin.remove')} onClick={() => { setList(list.filter((_, k) => k !== i)); setProbe({}); }} />
                </span>
              </header>
              <div class="form-grid">
                <TextField label={t('signin.label')} value={d.label} onInput={(v) => set(i, { label: v })} error={err(i, 'label')} hint={t('signin.labelHint')} />
                {d.type === 'gitlab'
                  ? <TextField label={t('signin.host')} value={d.host} onInput={(v) => set(i, { host: v })} error={err(i, 'host')} ok={!errors[i]?.host && !!d.host} placeholder="gitlab.example.com" mono />
                  : <TextField label={t('signin.proxy')} value={d.proxy} onInput={(v) => set(i, { proxy: v })} error={err(i, 'proxy')} ok={!errors[i]?.proxy && !!d.proxy} placeholder="https://auth.example.com" type="url" mono hint={t('signin.proxyHint')} />}
                <TextField label={t('signin.clientId')} value={d.clientId} onInput={(v) => set(i, { clientId: v })} error={err(i, 'clientId')} ok={!errors[i]?.clientId && !!d.clientId} mono />
              </div>
              <div class="provider-foot">
                <Button size="sm" variant="outline" icon="refresh" busy={probe[i] === 'checking'} disabled={!target(d)} onClick={() => void check(i)}>{t('signin.check')}</Button>
                <span class="form-hint">{t('signin.checkHint')}</span>
              </div>
            </li>
          ))}
        </ol>
        <div class="config-actions">
          <Button variant="outline" icon="gitlab" onClick={() => setList([...list, { type: 'gitlab', label: '', host: '', clientId: '', proxy: '', visible: true }])}>{t('signin.addGitlab')}</Button>
          {!hasGithub && <Button variant="outline" icon="github" onClick={() => setList([...list, { type: 'github', label: '', host: '', clientId: '', proxy: '', visible: true }])}>{t('signin.addGithub')}</Button>}
        </div>
      </Card>
      <Card title={t('signin.preview')}>
        <p class="muted">{t('signin.previewHint')}</p>
        <div class="preview-buttons" aria-hidden={shown.length ? undefined : true}>
          {shown.map((d, i) => <span key={i} class={`btn btn-lg ${i === 0 ? 'btn-primary' : 'btn-outline'}`}><Icon name={d.type} />{d.label || (d.type === 'github' ? t('login.github') : t('login.gitlab', { host: d.host }))}</span>)}
          {!shown.length && <span class="muted">{t('signin.previewEmpty')}</span>}
        </div>
      </Card>
      <ConfigOutput patch={authPatch(list, cfg.auth?.keyProxy)} valid={!hasErrors(errors)} title={t('signin.prTitle')} next={hrefs.admin('signin')} />
    </div>
  );
}
