import { PLATFORMS, isPlatformId, type PlatformId } from '@git-wrapped/core';
import { useMemo, useState } from 'preact/hooks';
import { draftsFromRaw, isSelf, keyProxyOf, sameAdmin, validAdmin } from '../../admin/auth';
import { authPatch, hasErrors, move, validateDrafts, type Draft } from '../../auth/draft';
import { redirectUriOf } from '../../auth/oauth';
import { isDemo } from '../../admin/stats';
import { mainData, mergeAuth, publishedAuth, slots, splitAuth } from '../../admin/unknown';
import { useApp } from '../../ctx';
import { hrefs } from '../../route';
import { Alert, Badge, Button, Card, EmptyState, LinkButton, Switch } from '../../ui/kit';
import { Icon, type IconName } from '../../ui/icons';
import { TextField } from '../../ui/inputs';
import { Confirm, Modal } from '../../ui/overlay';
import { CopyButton, PageHead, RadioCards, Stepper, cx } from './parts';
import { useAdmin } from './state';

type Probe = 'idle' | 'checking' | 'ok' | 'fail';
const blank = (type: 'github' | 'gitlab', host = ''): Draft => ({ type, label: '', host, clientId: '', proxy: '', visible: true });
const target = (d: Draft): string | null => { try { return d.type === 'gitlab' ? (d.host.trim() ? `https://${d.host.trim().replace(/^https?:\/\//, '')}/` : null) : (d.proxy.trim() ? new URL(d.proxy.trim()).origin + '/' : null); } catch { return null; } };
const nameOf = (d: Draft) => d.label || (d.type === 'github' ? 'GitHub' : d.host || 'GitLab');

export function SignInPage({ sub }: { sub: string | null }) {
  const { t, cfg, session } = useApp(); const a = useAdmin();
  const raw = a.config.auth;
  const touched = a.ops.some((o) => o.key === 'auth');
  // Providers of a type this form does not know are set apart: shown read-only and written back untouched.
  const section = a.configKnown || touched ? raw : publishedAuth(cfg.auth);
  const { known, kept } = splitAuth(section);
  const list: Draft[] = draftsFromRaw(known);
  const keyProxy = keyProxyOf(raw) ?? cfg.auth?.keyProxy;
  const errors = useMemo(() => validateDrafts(list), [JSON.stringify(list)]);
  const [probe, setProbe] = useState<Record<string, Probe>>({});
  const [drag, setDrag] = useState<number | null>(null); const [over, setOver] = useState<number | null>(null);
  const [edit, setEdit] = useState<{ index: number; draft: Draft } | null>(null);
  const [del, setDel] = useState<number | null>(null);
  const [live, setLive] = useState('');
  const callback = redirectUriOf(location);
  const commit = (next: Draft[]) => a.setKey('auth', mergeAuth(authPatch(next, keyProxy).auth as Record<string, unknown>, section, kept));
  const check = async (d: Draft) => { const url = target(d); if (!url) return; const k = nameOf(d); setProbe((p) => ({ ...p, [k]: 'checking' })); try { await fetch(url, { mode: 'no-cors', cache: 'no-store' }); setProbe((p) => ({ ...p, [k]: 'ok' })); } catch { setProbe((p) => ({ ...p, [k]: 'fail' })); } };
  const reorder = (from: number, to: number) => { if (from === to) return; commit(move(list, from, to)); setLive(t('adm.signin.moved', { name: nameOf(list[from] as Draft), n: to + 1 })); };
  const shown = slots(list.length, kept).flatMap((slot): { type: string; label: string }[] => {
    if ('kept' in slot) { const k = slot.kept; return k.visible === false ? [] : [{ type: String(k.type), label: String(k.label ?? k.host ?? (isPlatformId(String(k.type)) ? PLATFORMS[k.type as PlatformId].name : k.type)) }]; }
    const d = list[slot.known] as Draft;
    return d.visible && !Object.keys(errors[slot.known] ?? {}).length ? [{ type: d.type, label: d.label || (d.type === 'github' ? t('login.github') : t('login.gitlab', { host: d.host })) }] : [];
  });
  const adding = sub === 'new';
  const close = () => { location.hash = hrefs.admin('signin'); };
  const issues = a.issues.filter((i) => i.path.startsWith('auth'));

  return (
    <div class="adm-stack">
      <PageHead title={t('adm.nav.signin')} lede={t('adm.signin.lede')} actions={<LinkButton variant="primary" icon="plus" href={hrefs.admin('signin', 'new')}>{t('adm.signin.add')}</LinkButton>} />
      {!a.configKnown && !touched && a.files.config !== null && list.length > 0 && <Alert tone="info" title={t('adm.signin.hiddenTitle')}>{t('adm.signin.hiddenText')}</Alert>}
      {cfg.encrypted && !keyProxy && !isDemo(cfg) && <Alert tone="danger" title={t('adm.note.noKeyProxy.title')}>{t('adm.note.noKeyProxy.text')}</Alert>}
      <div class="split-layout">
        <div class="adm-stack">
          <Card title={t('signin.title')}>
            <p class="muted">{t('adm.signin.listLede')}</p>
            {list.length === 0 && kept.length === 0 ? (
              <EmptyState icon="lock" title={isDemo(cfg) ? t('adm.note.demo.title') : t('signin.empty.title')} actions={<LinkButton variant="primary" icon="plus" href={hrefs.admin('signin', 'new')}>{t('adm.signin.add')}</LinkButton>}>{isDemo(cfg) ? t('adm.note.demo.text') : t('signin.empty.text')}</EmptyState>
            ) : (
              <ol class="provider-cards">
                {slots(list.length, kept).map((slot, at) => {
                  if ('kept' in slot) return (
                    <li key={`kept:${at}`} class="pcard is-readonly">
                      <span class="pcard-pos" aria-hidden="true">{at + 1}</span>
                      <span class="source-icon" aria-hidden="true"><Icon name="lock" size={20} /></span>
                      <div class="pcard-main">
                        <span class="cell-badges"><b>{String(slot.kept.type)}</b><Badge>{t('adm.unknown.badge')}</Badge></span>
                        <dl class="kept-data">{mainData(slot.kept).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
                        <span class="muted small">{t('adm.unknown.note')}</span>
                      </div>
                    </li>
                  );
                  const i = slot.known; const d = list[i] as Draft;
                  const e = errors[i] ?? {}; const bad = Object.keys(e).length > 0; const p = probe[nameOf(d)];
                  return (
                    <li key={`${d.type}:${d.host}:${i}`} class={cx('pcard', !d.visible && 'is-off', drag === i && 'is-drag', over === i && drag !== i && 'is-over')} draggable
                      onDragStart={(ev) => { setDrag(i); ev.dataTransfer?.setData('text/plain', String(i)); if (ev.dataTransfer) ev.dataTransfer.effectAllowed = 'move'; }}
                      onDragOver={(ev) => { ev.preventDefault(); setOver(i); }} onDragLeave={() => setOver(null)}
                      onDrop={(ev) => { ev.preventDefault(); if (drag !== null) reorder(drag, i); setDrag(null); setOver(null); }} onDragEnd={() => { setDrag(null); setOver(null); }}>
                      <span class="pcard-grip" aria-hidden="true" title={t('adm.signin.drag')}><Icon name="grip" size={18} /></span>
                      <span class="pcard-pos" aria-hidden="true">{at + 1}</span>
                      <span class="source-icon" aria-hidden="true"><Icon name={d.type} size={20} /></span>
                      <div class="pcard-main">
                        <b>{nameOf(d)}</b>
                        <span class="muted small" title={d.type === 'gitlab' ? d.host : d.proxy}>{d.type === 'gitlab' ? d.host || '–' : d.proxy || '–'}</span>
                        <span class="cell-badges">
                          {bad ? <Badge tone="danger">{t('adm.signin.incomplete')}</Badge> : d.visible ? <Badge tone="success">{t('adm.on')}</Badge> : <Badge>{t('signin.hidden')}</Badge>}
                          {p === 'ok' && <Badge tone="success">{t('signin.reachable')}</Badge>}{p === 'fail' && <Badge tone="danger">{t('signin.unreachable')}</Badge>}
                        </span>
                      </div>
                      <div class="pcard-tools">
                        <Switch label={t('signin.show')} checked={d.visible} onChange={(v) => commit(list.map((x, k) => (k === i ? { ...x, visible: v } : x)))} />
                        <Button round variant="link" icon="back" class="rot-up" label={t('signin.up')} disabled={i === 0} onClick={() => reorder(i, i - 1)} />
                        <Button round variant="link" icon="back" class="rot-down" label={t('signin.down')} disabled={i === list.length - 1} onClick={() => reorder(i, i + 1)} />
                        <Button round variant="link" icon="edit" label={t('adm.signin.edit', { name: nameOf(d) })} onClick={() => setEdit({ index: i, draft: d })} />
                        <Button round variant="link" icon="trash" label={t('signin.remove')} onClick={() => setDel(i)} />
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
            <p class="sr" role="status" aria-live="polite">{live}</p>
            {issues.length > 0 && <Alert tone="warning" title={t('admin.invalid')}>{issues.map((i) => i.message).join('; ')}</Alert>}
          </Card>
          <AdminsCard />
        </div>
        <aside class="adm-stack sticky-col">
          <Card title={t('signin.preview')}>
            <p class="muted">{t('signin.previewHint')}</p>
            <div class="login-preview" aria-hidden={shown.length ? undefined : true}>
              <span class="login-preview-title">{cfg.title}</span>
              {shown.map((d, i) => <span key={i} class={`btn btn-lg ${i === 0 ? 'btn-primary' : 'btn-outline'}`}><Icon name={d.type as IconName} />{d.label}</span>)}
              {!shown.length && <span class="muted">{t('signin.previewEmpty')}</span>}
            </div>
          </Card>
          <Card title={t('signin.callback')}>
            <code class="callback-url">{callback}</code>
            <CopyButton text={callback} label={t('adm.copy')} done={t('cfg.copied')} />
            <p class="form-hint">{t('signin.callbackHint')}</p>
          </Card>
          <Card title={t('adm.signin.keyService')}>
            {keyProxy ? <p><code>{keyProxy}</code></p> : <p class="muted">{t('adm.signin.noKeyService')}</p>}
            <p class="form-hint">{t('adm.signin.keyServiceHint')}</p>
          </Card>
        </aside>
      </div>

      {adding && <ProviderWizard existing={list} callback={callback} onClose={close} onAdd={(d) => { commit([...list, d]); a.notify(t('adm.signin.added', { name: nameOf(d) }), a.undo); close(); }} />}
      {edit && <ProviderEditor value={edit.draft} others={list.filter((_, i) => i !== edit.index)} onCheck={check} probe={probe[nameOf(edit.draft)] ?? 'idle'} onClose={() => setEdit(null)} onSave={(d) => { commit(list.map((x, i) => (i === edit.index ? d : x))); setEdit(null); a.notify(t('adm.signin.saved', { name: nameOf(d) }), a.undo); }} />}
      {del !== null && (
        <Confirm danger title={t('adm.signin.removeTitle')} confirm={t('signin.remove')} cancel={t('adm.cancel')} onCancel={() => setDel(null)} onConfirm={() => { commit(list.filter((_, i) => i !== del)); setDel(null); a.notify(t('adm.signin.removed'), a.undo); }}>
          <p>{t('adm.signin.removeText', { name: nameOf(list[del] as Draft) })}</p>{list.length === 1 && !kept.length && <p class="muted">{t('adm.signin.removeLast')}</p>}
        </Confirm>
      )}
    </div>
  );
}

function AdminsCard() {
  const { t, cfg, session } = useApp(); const a = useAdmin();
  // An encrypted site publishes no names: without the configuration file the list is unknown, not empty.
  const unpublished = cfg.encrypted && !a.configKnown;
  const admins = ((a.config.admins as string[] | undefined) ?? []).map(String);
  const [text, setText] = useState(''); const [del, setDel] = useState<string | null>(null);
  const err = text.trim() && !validAdmin(text.trim()) ? t('adm.admins.err') : text.trim() && admins.some((x) => sameAdmin(x, text.trim())) ? t('adm.admins.dupe') : null;
  const add = () => { if (text.trim() && !err) { a.put({ k: 'add', file: 'config', key: 'admins', value: text.trim() }); setText(''); a.notify(t('adm.admins.added'), a.undo); } };
  return (
    <Card title={t('adm.admins.title')}>
      <p class="muted">{t('adm.admins.lede')}</p>
      <ul class="listing">
        {admins.map((x) => <li key={x}><span class="avatar sm" aria-hidden="true">{x.slice(0, 2).toUpperCase()}</span><span class="grow"><b>{x}</b>{isSelf(x, session) && <> <Badge tone="primary">{t('adm.admins.you')}</Badge></>}</span><Button round size="sm" variant="link" icon="trash" label={t('adm.remove', { name: x })} onClick={() => setDel(x)} /></li>)}
        {!admins.length && <li class="muted">{t(unpublished ? 'adm.admins.unpublished' : 'adm.admins.none')}</li>}
      </ul>
      <form class="inline-form is-row" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <TextField label={t('adm.admins.login')} value={text} onInput={setText} mono error={err} ok={!!text.trim() && !err} hint={t('adm.admins.hint')} />
        <Button type="submit" variant="outline" icon="plus" disabled={!text.trim() || !!err}>{t('adm.acct.add')}</Button>
      </form>
      {del && (
        <Confirm danger title={t('adm.admins.removeTitle')} confirm={t('adm.admins.remove')} cancel={t('adm.cancel')} onCancel={() => setDel(null)} onConfirm={() => { a.put({ k: 'del', file: 'config', key: 'admins', value: del }); setDel(null); a.notify(t('adm.admins.removed'), a.undo); }}>
          <p>{isSelf(del, session) ? t('adm.admins.removeSelf') : t('adm.admins.removeText', { name: del })}</p>
        </Confirm>
      )}
    </Card>
  );
}

function ProviderEditor({ value, others, onCheck, probe, onClose, onSave }: { value: Draft; others: Draft[]; onCheck: (d: Draft) => void; probe: Probe; onClose: () => void; onSave: (d: Draft) => void }) {
  const { t } = useApp(); const [d, setD] = useState(value);
  const errs = validateDrafts([...others, d])[others.length] ?? {};
  const err = (f: 'label' | 'host' | 'clientId' | 'proxy') => { const e = errs[f]; return e ? t(`signin.err.${e}`) : null; };
  return (
    <Modal title={t('adm.signin.editTitle', { name: nameOf(value) })} icon={d.type} closeLabel={t('ui.close')} onClose={onClose}
      footer={<><Button variant="outline" onClick={onClose}>{t('adm.cancel')}</Button><Button variant="primary" icon="check" disabled={Object.keys(errs).length > 0} onClick={() => onSave(d)}>{t('adm.signin.keep')}</Button></>}>
      <div class="adm-stack">
        <TextField label={t('signin.label')} value={d.label} onInput={(v) => setD({ ...d, label: v })} error={err('label')} hint={t('signin.labelHint')} />
        {d.type === 'gitlab' ? <TextField label={t('signin.host')} value={d.host} onInput={(v) => setD({ ...d, host: v })} error={err('host')} ok={!errs.host && !!d.host} placeholder="gitlab.example.com" mono />
          : <TextField label={t('signin.proxy')} value={d.proxy} onInput={(v) => setD({ ...d, proxy: v })} error={err('proxy')} ok={!errs.proxy && !!d.proxy} placeholder="https://auth.example.com" type="url" mono hint={t('signin.proxyHint')} />}
        <TextField label={t('signin.clientId')} value={d.clientId} onInput={(v) => setD({ ...d, clientId: v })} error={err('clientId')} ok={!errs.clientId && !!d.clientId} mono />
        <div class="provider-foot"><Button size="sm" variant="outline" icon="refresh" busy={probe === 'checking'} disabled={!target(d)} onClick={() => onCheck(d)}>{t('signin.check')}</Button>
          {probe === 'ok' && <Badge tone="success">{t('signin.reachable')}</Badge>}{probe === 'fail' && <Badge tone="danger">{t('signin.unreachable')}</Badge>}<span class="form-hint">{probe === 'fail' ? t('adm.signin.probeHint') : t('signin.checkHint')}</span></div>
      </div>
    </Modal>
  );
}

/** Adds a provider with its application: which one, how to create it with the redirect address, the data it gives, and the proof that it answers. */
function ProviderWizard({ existing, callback, onClose, onAdd }: { existing: Draft[]; callback: string; onClose: () => void; onAdd: (d: Draft) => void }) {
  const { t } = useApp();
  const hasGithub = existing.some((d) => d.type === 'github');
  const [step, setStep] = useState(0);
  const [kind, setKind] = useState<'github' | 'gitlab' | 'selfhosted'>(hasGithub ? 'gitlab' : 'github');
  const [d, setD] = useState<Draft>(blank(hasGithub ? 'gitlab' : 'github', hasGithub ? 'gitlab.com' : ''));
  const [probe, setProbe] = useState<Probe>('idle');
  const pick = (k: 'github' | 'gitlab' | 'selfhosted') => { setKind(k); setD(k === 'github' ? blank('github') : blank('gitlab', k === 'gitlab' ? 'gitlab.com' : '')); setProbe('idle'); };
  const errs = validateDrafts([...existing, d])[existing.length] ?? {};
  const err = (f: 'label' | 'host' | 'clientId' | 'proxy') => (d[f] || f === 'clientId' ? (errs[f] ? t(`signin.err.${errs[f]}`) : null) : null);
  const steps = [t('adm.wiz.step.which'), t('adm.wiz.step.create'), t('adm.wiz.step.data'), t('adm.wiz.step.review')];
  const ready = Object.keys(errs).length === 0;
  const check = async () => { const url = target(d); if (!url) return; setProbe('checking'); try { await fetch(url, { mode: 'no-cors', cache: 'no-store' }); setProbe('ok'); } catch { setProbe('fail'); } };
  return (
    <Modal size="lg" title={t('adm.signin.wizTitle')} lede={t('adm.signin.wizLede')} icon="lock" closeLabel={t('ui.close')} onClose={onClose} eyebrow={<Stepper steps={steps} current={step} label={t('adm.wiz.steps')} />}
      footer={<><Button variant="outline" onClick={step === 0 ? onClose : () => setStep(step - 1)}>{step === 0 ? t('adm.cancel') : t('adm.back')}</Button>
        {step < 3 ? <Button variant="primary" disabled={step === 2 && !ready} onClick={() => setStep(step + 1)}>{t('adm.next')}</Button> : <Button variant="primary" icon="check" disabled={!ready} onClick={() => onAdd(d)}>{t('adm.wiz.toDraft')}</Button>}</>}>
      {step === 0 && (
        <div class="wiz-body">
          <RadioCards label={t('adm.signin.which')} value={kind} onChange={pick} cols={3}
            options={[{ value: 'github', label: 'GitHub', hint: hasGithub ? t('adm.signin.githubOnce') : t('adm.signin.githubHint'), icon: 'github' }, { value: 'gitlab', label: 'GitLab.com', hint: t('adm.signin.gitlabHint'), icon: 'gitlab' }, { value: 'selfhosted', label: t('adm.signin.selfHosted'), hint: t('adm.signin.selfHostedHint'), icon: 'gitlab' }]} />
          {kind === 'github' && hasGithub && <Alert tone="warning">{t('adm.signin.githubOnce')}</Alert>}
        </div>
      )}
      {step === 1 && (
        <ol class="howto wiz-body">
          <li><b>{t(d.type === 'github' ? 'adm.signin.how.gh1' : 'adm.signin.how.gl1')}</b><span class="muted">{t(d.type === 'github' ? 'adm.signin.how.gh1b' : 'adm.signin.how.gl1b')}</span></li>
          <li><b>{t('adm.signin.how.callback')}</b><div class="copy-line"><code class="callback-url">{callback}</code><CopyButton size="sm" text={callback} label={t('adm.copy')} done={t('cfg.copied')} /></div></li>
          <li><b>{t(d.type === 'github' ? 'adm.signin.how.gh3' : 'adm.signin.how.gl3')}</b><span class="muted">{t(d.type === 'github' ? 'adm.signin.how.gh3b' : 'adm.signin.how.gl3b')}</span></li>
          <li><b>{t('adm.signin.how.copy')}</b><span class="muted">{t(d.type === 'github' ? 'adm.signin.how.copyGh' : 'adm.signin.how.copyGl')}</span></li>
        </ol>
      )}
      {step === 2 && (
        <div class="wiz-body adm-stack">
          {d.type === 'gitlab' && <TextField label={t('signin.host')} value={d.host} onInput={(v) => { setD({ ...d, host: v }); setProbe('idle'); }} error={err('host')} ok={!errs.host && !!d.host} placeholder="gitlab.example.com" mono disabled={kind === 'gitlab'} />}
          {d.type === 'github' && <TextField label={t('signin.proxy')} value={d.proxy} onInput={(v) => { setD({ ...d, proxy: v }); setProbe('idle'); }} error={err('proxy')} ok={!errs.proxy && !!d.proxy} placeholder="https://auth.example.com" type="url" mono hint={t('signin.proxyHint')} />}
          <TextField label={t('signin.clientId')} value={d.clientId} onInput={(v) => setD({ ...d, clientId: v })} error={d.clientId ? err('clientId') : null} ok={!errs.clientId && !!d.clientId} mono />
          <TextField label={t('signin.label')} value={d.label} onInput={(v) => setD({ ...d, label: v })} error={err('label')} hint={t('signin.labelHint')} />
          <div class="provider-foot"><Button size="sm" variant="outline" icon="refresh" busy={probe === 'checking'} disabled={!target(d)} onClick={() => void check()}>{t('signin.check')}</Button>
            {probe === 'ok' && <Badge tone="success">{t('signin.reachable')}</Badge>}{probe === 'fail' && <Badge tone="danger">{t('signin.unreachable')}</Badge>}<span class="form-hint">{probe === 'fail' ? t('adm.signin.probeHint') : t('signin.checkHint')}</span></div>
        </div>
      )}
      {step === 3 && (
        <div class="wiz-body adm-stack">
          <p class="muted">{t('adm.signin.reviewLede')}</p>
          <div class="login-preview"><span class="login-preview-title">{t('signin.preview')}</span><span class="btn btn-lg btn-primary"><Icon name={d.type} />{d.label || (d.type === 'github' ? t('login.github') : t('login.gitlab', { host: d.host }))}</span></div>
          <dl class="facts"><div><dt>{t('adm.signin.type')}</dt><dd>{d.type === 'github' ? 'GitHub' : 'GitLab'}</dd></div><div><dt>{d.type === 'github' ? t('signin.proxy') : t('signin.host')}</dt><dd><code>{d.type === 'github' ? d.proxy : d.host}</code></dd></div><div><dt>{t('signin.clientId')}</dt><dd><code>{d.clientId}</code></dd></div></dl>
          <p class="form-hint">{t('adm.signin.noSecret')}</p>
        </div>
      )}
    </Modal>
  );
}

export { hasErrors };
