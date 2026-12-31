import { PLATFORMS, isPlatformId, type AuthType, type PlatformId } from '@git-wrapped/core';
import { useMemo, useState } from 'preact/hooks';
import { draftsFromRaw, isSelf, keyProxyOf, sameAdmin, validAdmin } from './auth';
import { authPatch, hasErrors, move, validateDrafts } from '../../auth/draft';
import type { Draft, DraftErrors } from '../../auth/draft.types';
import { redirectUriOf } from '../../auth/oauth';
import { sayIssue } from '../shared/period';
import { isDemo } from '../shared/stats';
import { mainData, mergeAuth, publishedAuth, slots, splitAuth } from '../shared/unknown';
import { useApp } from '../../../app/ctx';
import { SIGNIN_PLATFORM_LIST, knownHosts, localized } from '../shared/platforms';
import { visibleProviders } from '../../auth/providers';
import { AdminName } from '../shared/accounts';
import { HOSTED } from '../../auth/providers';
import { providerLabel } from '../../auth/Login';
import { HostField } from '../people/AccountForm';
import { hrefs } from '../../../app/route';
import { Alert, Badge, Button, Card, EmptyState, LinkButton, Switch } from '../../../ui/kit';
import { Icon, platformIcon } from '../../../ui/icons';
import { TextField } from '../../../ui/inputs';
import { Confirm, Modal } from '../../../ui/overlay';
import { initialsOf } from '../shared/format';
import { CopyButton, FixedNote, PageHead, RadioCards, Stepper } from '../shared/parts';
import { cx } from '../../../utils/cx';
import { useAdmin } from '../shared/state';

type Probe = 'idle' | 'checking' | 'ok' | 'fail';
const hosted = (type: AuthType): boolean => (HOSTED as readonly string[]).includes(type);
const blank = (type: AuthType): Draft => ({
  type,
  label: '',
  host: hosted(type) ? (PLATFORMS[type].defaultHost ?? '') : '',
  clientId: '',
  proxy: '',
  visible: true,
});
const oauthOf = (type: AuthType) => PLATFORMS[type].oauth as NonNullable<(typeof PLATFORMS)[AuthType]['oauth']>;
/** A platform whose provider has no server and no directory to tell two apart can be configured once. */
const onlyOnce = (type: AuthType): boolean => !oauthOf(type).host && !oauthOf(type).tenant;
/** The address the «Check connection» button asks: the sign-in service when there is one, the server of the instance otherwise. */
const target = (d: Draft): string | null => {
  try {
    if (d.proxy.trim() && oauthOf(d.type).proxy !== 'none') return new URL(d.proxy.trim()).origin + '/';
    return hosted(d.type) && d.host.trim() ? `https://${d.host.trim().replace(/^https?:\/\//, '')}/` : null;
  } catch {
    return null;
  }
};
const nameOf = (d: Draft) => d.label || (hosted(d.type) && d.host) || PLATFORMS[d.type].name;
/** What tells one provider from another on its card. */
const detailOf = (d: Draft) => (hosted(d.type) ? d.host : d.tenant || d.proxy) || '–';

export function SignInPage({ sub }: { sub: string | null }) {
  const { t, cfg, session, locale } = useApp();
  const a = useAdmin();
  const raw = a.config.auth;
  const touched = a.ops.some((o) => o.key === 'auth');
  // Providers of a type this form does not know are set apart: shown read-only and written back untouched.
  const section = a.configKnown || touched ? raw : publishedAuth(cfg.auth);
  const { known, kept } = splitAuth(section);
  const list: Draft[] = draftsFromRaw(known);
  const keyProxy = keyProxyOf(raw) ?? cfg.auth?.keyProxy;
  const errors = useMemo(() => validateDrafts(list), [JSON.stringify(list)]);
  const [probe, setProbe] = useState<Record<string, Probe>>({});
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [edit, setEdit] = useState<{ index: number; draft: Draft } | null>(null);
  const [del, setDel] = useState<number | null>(null);
  const [live, setLive] = useState('');
  const callback = redirectUriOf(location);
  const commit = (next: Draft[]) =>
    a.setKey('auth', mergeAuth(authPatch(next, keyProxy).auth as Record<string, unknown>, section, kept));
  const check = async (d: Draft) => {
    const url = target(d);
    if (!url) return;
    const k = nameOf(d);
    setProbe((p) => ({ ...p, [k]: 'checking' }));
    try {
      await fetch(url, { mode: 'no-cors', cache: 'no-store' });
      setProbe((p) => ({ ...p, [k]: 'ok' }));
    } catch {
      setProbe((p) => ({ ...p, [k]: 'fail' }));
    }
  };
  const reorder = (from: number, to: number) => {
    if (from === to) return;
    commit(move(list, from, to));
    setLive(t('adm.signin.moved', { name: nameOf(list[from] as Draft), n: to + 1 }));
  };
  const shown = slots(list.length, kept).flatMap((slot): { type: string; label: string }[] => {
    if ('kept' in slot) {
      const k = slot.kept;
      return k.visible === false
        ? []
        : [
            {
              type: String(k.type),
              label: String(
                k.label ?? k.host ?? (isPlatformId(String(k.type)) ? PLATFORMS[k.type as PlatformId].name : k.type),
              ),
            },
          ];
    }
    const d = list[slot.known] as Draft;
    return d.visible && !Object.keys(errors[slot.known] ?? {}).length
      ? [{ type: d.type, label: d.label || providerLabel({ type: d.type, host: d.host || undefined }, t) }]
      : [];
  });
  const fixed = a.fixed;
  const adding = sub === 'new' && !fixed;
  const close = () => {
    location.hash = hrefs.admin('signin');
  };
  const issues = a.issues.filter((i) => i.path.startsWith('auth'));

  return (
    <div class="adm-stack">
      <PageHead
        title={t('adm.nav.signin')}
        lede={t('adm.signin.lede')}
        actions={
          fixed ? undefined : (
            <LinkButton variant="primary" icon="plus" href={hrefs.admin('signin', 'new')}>
              {t('adm.signin.add')}
            </LinkButton>
          )
        }
      />
      {!a.configKnown && !touched && a.files.config !== null && list.length > 0 && (
        <Alert tone="info" title={t('adm.signin.hiddenTitle')}>
          {t('adm.signin.hiddenText')}
        </Alert>
      )}
      {cfg.encrypted && !keyProxy && !isDemo(cfg) && (
        <Alert tone="danger" title={t('adm.note.noKeyProxy.title')}>
          {t('adm.note.noKeyProxy.text')}
        </Alert>
      )}
      <div class="split-layout">
        <div class="adm-stack">
          <Card title={t('signin.title')}>
            {fixed ? (
              <FixedNote text={t('adm.live.fixed', { path: a.paths.config })} />
            ) : (
              <p class="muted">{t('adm.signin.listLede')}</p>
            )}
            {list.length === 0 && kept.length === 0 ? (
              <EmptyState
                icon="lock"
                title={isDemo(cfg) ? t('adm.note.demo.title') : t('signin.empty.title')}
                actions={
                  <LinkButton variant="primary" icon="plus" href={hrefs.admin('signin', 'new')}>
                    {t('adm.signin.add')}
                  </LinkButton>
                }
              >
                {t(
                  isDemo(cfg)
                    ? 'adm.note.demo.text'
                    : cfg.encrypted && cfg.personalLinks !== false
                      ? 'adm.signin.emptyTextLinks'
                      : 'adm.signin.emptyText',
                )}
              </EmptyState>
            ) : (
              <ol class="provider-cards">
                {slots(list.length, kept).map((slot, at) => {
                  if ('kept' in slot)
                    return (
                      <li key={`kept:${at}`} class="pcard is-readonly">
                        <span class="pcard-pos" aria-hidden="true">
                          {at + 1}
                        </span>
                        <span class="source-icon" aria-hidden="true">
                          <Icon name="lock" size={20} />
                        </span>
                        <div class="pcard-main">
                          <span class="cell-badges">
                            <b>{String(slot.kept.type)}</b>
                            <Badge>{t('adm.unknown.badge')}</Badge>
                          </span>
                          <dl class="kept-data">
                            {mainData(slot.kept).map(([k, v]) => (
                              <div key={k}>
                                <dt>{k}</dt>
                                <dd>{v}</dd>
                              </div>
                            ))}
                          </dl>
                          <span class="muted small">{t('adm.unknown.note')}</span>
                        </div>
                      </li>
                    );
                  const i = slot.known;
                  const d = list[i] as Draft;
                  const e = errors[i] ?? {};
                  const bad = Object.keys(e).length > 0;
                  const p = probe[nameOf(d)];
                  return (
                    <li
                      key={`${d.type}:${d.host}:${i}`}
                      class={cx(
                        'pcard',
                        !d.visible && 'is-off',
                        drag === i && 'is-drag',
                        over === i && drag !== i && 'is-over',
                      )}
                      draggable={!fixed}
                      onDragStart={(ev) => {
                        setDrag(i);
                        ev.dataTransfer?.setData('text/plain', String(i));
                        if (ev.dataTransfer) ev.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragOver={(ev) => {
                        ev.preventDefault();
                        setOver(i);
                      }}
                      onDragLeave={() => setOver(null)}
                      onDrop={(ev) => {
                        ev.preventDefault();
                        if (drag !== null) reorder(drag, i);
                        setDrag(null);
                        setOver(null);
                      }}
                      onDragEnd={() => {
                        setDrag(null);
                        setOver(null);
                      }}
                    >
                      {!fixed && (
                        <span class="pcard-grip" aria-hidden="true" title={t('adm.signin.drag')}>
                          <Icon name="grip" size={18} />
                        </span>
                      )}
                      <span class="pcard-pos" aria-hidden="true">
                        {at + 1}
                      </span>
                      <span class="source-icon" aria-hidden="true">
                        <Icon name={platformIcon(d.type)} size={20} />
                      </span>
                      <div class="pcard-main">
                        <b>{nameOf(d)}</b>
                        <span class="muted small" title={`${PLATFORMS[d.type].name} · ${detailOf(d)}`}>
                          {PLATFORMS[d.type].name} · {detailOf(d)}
                        </span>
                        <span class="cell-badges">
                          {bad ? (
                            <Badge tone="danger">{t('adm.signin.incomplete')}</Badge>
                          ) : d.visible ? (
                            <Badge tone="success">{t('adm.on')}</Badge>
                          ) : (
                            <Badge>{t('signin.hidden')}</Badge>
                          )}
                          {p === 'ok' && <Badge tone="success">{t('signin.reachable')}</Badge>}
                          {p === 'fail' && <Badge tone="danger">{t('signin.unreachable')}</Badge>}
                        </span>
                      </div>
                      {!fixed && (
                        <div class="pcard-tools">
                          <Switch
                            label={t('signin.show')}
                            checked={d.visible}
                            onChange={(v) => commit(list.map((x, k) => (k === i ? { ...x, visible: v } : x)))}
                          />
                          <Button
                            round
                            variant="link"
                            icon="back"
                            class="rot-up"
                            label={t('signin.up')}
                            disabled={i === 0}
                            onClick={() => reorder(i, i - 1)}
                          />
                          <Button
                            round
                            variant="link"
                            icon="back"
                            class="rot-down"
                            label={t('signin.down')}
                            disabled={i === list.length - 1}
                            onClick={() => reorder(i, i + 1)}
                          />
                          <Button
                            round
                            variant="link"
                            icon="edit"
                            label={t('adm.signin.edit', { name: nameOf(d) })}
                            onClick={() => setEdit({ index: i, draft: d })}
                          />
                          <Button
                            round
                            variant="link"
                            icon="trash"
                            label={t('signin.remove')}
                            onClick={() => setDel(i)}
                          />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
            <p class="sr" role="status" aria-live="polite">
              {live}
            </p>
            {issues.length > 0 && (
              <Alert tone="warning" title={t('admin.invalid')}>
                {issues.map((i) => sayIssue(i, t, locale)).join('; ')}
              </Alert>
            )}
          </Card>
          <AdminsCard />
        </div>
        <aside class="adm-stack sticky-col">
          <Card title={t('signin.preview')}>
            <p class="muted">{t('signin.previewHint')}</p>
            <div class="login-preview" aria-hidden={shown.length ? undefined : true}>
              <span class="login-preview-title">{cfg.title}</span>
              {shown.map((d, i) => (
                <span key={i} class={`btn btn-lg ${i === 0 ? 'btn-primary' : 'btn-outline'}`}>
                  <Icon name={platformIcon(d.type)} />
                  {d.label}
                </span>
              ))}
              {!shown.length && <span class="muted">{t('signin.previewEmpty')}</span>}
            </div>
          </Card>
          <Card title={t('signin.callback')}>
            <code class="callback-url">{callback}</code>
            <CopyButton text={callback} label={t('adm.copy')} done={t('cfg.copied')} />
            <p class="form-hint">{t('signin.callbackHint')}</p>
          </Card>
          <Card title={t('adm.signin.keyService')}>
            {keyProxy ? (
              <p>
                <code>{keyProxy}</code>
              </p>
            ) : (
              <p class="muted">{t('adm.signin.noKeyService')}</p>
            )}
            <p class="form-hint">{t('adm.signin.keyServiceHint')}</p>
          </Card>
        </aside>
      </div>

      {adding && (
        <ProviderWizard
          existing={list}
          callback={callback}
          onClose={close}
          onAdd={(d) => {
            commit([...list, d]);
            a.notify(t('adm.signin.added', { name: nameOf(d) }), a.undo);
            close();
          }}
        />
      )}
      {edit && (
        <ProviderEditor
          value={edit.draft}
          others={list.filter((_, i) => i !== edit.index)}
          onCheck={check}
          probe={probe[nameOf(edit.draft)] ?? 'idle'}
          onClose={() => setEdit(null)}
          onSave={(d) => {
            commit(list.map((x, i) => (i === edit.index ? d : x)));
            setEdit(null);
            a.notify(t('adm.signin.saved', { name: nameOf(d) }), a.undo);
          }}
        />
      )}
      {del !== null && (
        <Confirm
          danger
          title={t('adm.signin.removeTitle')}
          confirm={t('signin.remove')}
          cancel={t('adm.cancel')}
          onCancel={() => setDel(null)}
          onConfirm={() => {
            commit(list.filter((_, i) => i !== del));
            setDel(null);
            a.notify(t('adm.signin.removed'), a.undo);
          }}
        >
          <p>{t('adm.signin.removeText', { name: nameOf(list[del] as Draft) })}</p>
          {list.length === 1 && !kept.length && (
            <p class="muted">
              {t(cfg.personalLinks === false ? 'adm.signin.removeLastNoLinks' : 'adm.signin.removeLast')}
            </p>
          )}
        </Confirm>
      )}
    </div>
  );
}

function AdminsCard() {
  const { t, cfg, session, locale } = useApp();
  const a = useAdmin();
  // An encrypted site publishes no names: without the configuration file the list is unknown, not empty.
  const unpublished = cfg.encrypted && !a.configKnown;
  const admins = ((a.config.admins as string[] | undefined) ?? []).map(String);
  const [text, setText] = useState('');
  const [del, setDel] = useState<string | null>(null);
  const err =
    text.trim() && !validAdmin(text.trim())
      ? t('adm.admins.err')
      : text.trim() && admins.some((x) => sameAdmin(x, text.trim()))
        ? t('adm.admins.dupe')
        : null;
  const add = () => {
    if (text.trim() && !err) {
      a.put({ k: 'add', file: 'config', key: 'admins', value: text.trim() });
      setText('');
      a.notify(t('adm.admins.added'), a.undo);
    }
  };
  return (
    <Card title={t('adm.admins.title')}>
      <p class="muted">{t('adm.admins.lede')}</p>
      <ul class="listing">
        {admins.map((x) => (
          <li key={x}>
            <span class="avatar sm" aria-hidden="true">
              {initialsOf(x)}
            </span>
            <span class="grow">
              <AdminName entry={x} />
              {isSelf(x, session) && (
                <>
                  {' '}
                  <Badge tone="primary">{t('adm.admins.you')}</Badge>
                </>
              )}
            </span>
            <Button
              round
              size="sm"
              variant="link"
              icon="trash"
              label={t('adm.remove', { name: x })}
              onClick={() => setDel(x)}
            />
          </li>
        ))}
        {!admins.length && <li class="muted">{t(unpublished ? 'adm.admins.unpublished' : 'adm.admins.none')}</li>}
      </ul>
      <form
        class="inline-form is-row"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <TextField
          label={t('adm.admins.loginAny')}
          value={text}
          onInput={setText}
          mono
          error={err}
          ok={!!text.trim() && !err}
          hint={t('adm.admins.hintAny')}
        />
        <Button type="submit" variant="outline" icon="plus" disabled={!text.trim() || !!err}>
          {t('adm.acct.add')}
        </Button>
      </form>
      {del && (
        <Confirm
          danger
          title={t('adm.admins.removeTitle')}
          confirm={t('adm.admins.remove')}
          cancel={t('adm.cancel')}
          onCancel={() => setDel(null)}
          onConfirm={() => {
            a.put({ k: 'del', file: 'config', key: 'admins', value: del });
            setDel(null);
            a.notify(t('adm.admins.removed'), a.undo);
          }}
        >
          <p>{isSelf(del, session) ? t('adm.admins.removeSelf') : t('adm.admins.removeText', { name: del })}</p>
        </Confirm>
      )}
    </Card>
  );
}

/** The fields of a provider, those its platform needs, for the assistant and the editor. */
function ProviderFields({
  d,
  errs,
  onChange,
  strict,
}: {
  d: Draft;
  errs: DraftErrors;
  onChange: (d: Draft) => void;
  strict?: boolean;
}) {
  const { t, locale } = useApp();
  const a = useAdmin();
  const o = oauthOf(d.type);
  /** In the assistant an empty field is not yet wrong. */
  const err = (f: 'label' | 'host' | 'clientId' | 'proxy' | 'tenant') => {
    const e = errs[f];
    if (!e || (!strict && !d[f])) return null;
    return f === 'tenant' ? t('adm.signin.err.tenant') : t(`signin.err.${e}`);
  };
  const usual = PLATFORMS[d.type].defaultHost;
  return (
    <>
      {hosted(d.type) && (
        <HostField
          label={t('adm.acct.server')}
          value={d.host}
          onInput={(v) => onChange({ ...d, host: v })}
          error={err('host')}
          ok={!errs.host && !!d.host}
          placeholder={usual ?? undefined}
          hosts={knownHosts(d.type, a.config)}
        />
      )}
      {o.proxy !== 'none' && (
        <TextField
          label={t('signin.proxy')}
          value={d.proxy}
          onInput={(v) => onChange({ ...d, proxy: v })}
          error={err('proxy')}
          ok={!errs.proxy && !!d.proxy}
          placeholder="https://auth.example.com"
          type="url"
          mono
          hint={t(o.proxy === 'optional' ? 'adm.signin.proxyOptional' : 'signin.proxyHint')}
        />
      )}
      {o.tenant && (
        <TextField
          label={t('adm.signin.tenant')}
          value={d.tenant ?? ''}
          onInput={(v) => onChange({ ...d, tenant: v })}
          error={err('tenant')}
          hint={t('adm.signin.tenantHint')}
          mono
        />
      )}
      <TextField
        label={t('signin.clientId')}
        value={d.clientId}
        onInput={(v) => onChange({ ...d, clientId: v })}
        error={err('clientId')}
        ok={!errs.clientId && !!d.clientId}
        mono
      />
      <TextField
        label={t('signin.label')}
        value={d.label}
        onInput={(v) => onChange({ ...d, label: v })}
        error={err('label')}
        hint={t('signin.labelHint')}
      />
      <p class="muted small">{localized(o.app.settings, locale)}</p>
    </>
  );
}

function CheckLine({ d, probe, onCheck }: { d: Draft; probe: Probe; onCheck: () => void }) {
  const { t } = useApp();
  if (!hosted(d.type) && oauthOf(d.type).proxy === 'none') return null;
  return (
    <div class="provider-foot">
      <Button
        size="sm"
        variant="outline"
        icon="refresh"
        busy={probe === 'checking'}
        disabled={!target(d)}
        onClick={onCheck}
      >
        {t('signin.check')}
      </Button>
      {probe === 'ok' && <Badge tone="success">{t('signin.reachable')}</Badge>}
      {probe === 'fail' && <Badge tone="danger">{t('signin.unreachable')}</Badge>}
      <span class="form-hint">{probe === 'fail' ? t('adm.signin.probeHint') : t('signin.checkHint')}</span>
    </div>
  );
}

function ProviderEditor({
  value,
  others,
  onCheck,
  probe,
  onClose,
  onSave,
}: {
  value: Draft;
  others: Draft[];
  onCheck: (d: Draft) => void;
  probe: Probe;
  onClose: () => void;
  onSave: (d: Draft) => void;
}) {
  const { t } = useApp();
  const [d, setD] = useState(value);
  const errs = validateDrafts([...others, d])[others.length] ?? {};
  return (
    <Modal
      title={t('adm.signin.editTitle', { name: nameOf(value) })}
      icon={platformIcon(d.type)}
      closeLabel={t('ui.close')}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('adm.cancel')}
          </Button>
          <Button variant="primary" icon="check" disabled={Object.keys(errs).length > 0} onClick={() => onSave(d)}>
            {t('adm.signin.keep')}
          </Button>
        </>
      }
    >
      <div class="adm-stack">
        <ProviderFields d={d} errs={errs} onChange={setD} strict />
        <CheckLine d={d} probe={probe} onCheck={() => onCheck(d)} />
      </div>
    </Modal>
  );
}

/** Adds a provider with its application: which one, how to create it with the redirect address, the data it gives, and the proof that it answers. */
function ProviderWizard({
  existing,
  callback,
  onClose,
  onAdd,
}: {
  existing: Draft[];
  callback: string;
  onClose: () => void;
  onAdd: (d: Draft) => void;
}) {
  const { t, locale } = useApp();
  const taken = (type: AuthType) => onlyOnce(type) && existing.some((d) => d.type === type);
  const [step, setStep] = useState(0);
  const [d, setD] = useState<Draft>(() =>
    blank((SIGNIN_PLATFORM_LIST.find((p) => !taken(p.id as AuthType)) ?? SIGNIN_PLATFORM_LIST[0])?.id as AuthType),
  );
  const [probe, setProbe] = useState<Probe>('idle');
  const o = oauthOf(d.type);
  const name = PLATFORMS[d.type].name;
  const errs = validateDrafts([...existing, d])[existing.length] ?? {};
  const steps = [t('adm.wiz.step.which'), t('adm.wiz.step.create'), t('adm.wiz.step.data'), t('adm.wiz.step.review')];
  const ready = Object.keys(errs).length === 0;
  const check = async () => {
    const url = target(d);
    if (!url) return;
    setProbe('checking');
    try {
      await fetch(url, { mode: 'no-cors', cache: 'no-store' });
      setProbe('ok');
    } catch {
      setProbe('fail');
    }
  };
  const label = d.label || providerLabel({ type: d.type, host: d.host || undefined }, t);
  return (
    <Modal
      size="lg"
      title={t('adm.signin.wizTitle')}
      lede={t('adm.signin.wizLede')}
      icon="lock"
      closeLabel={t('ui.close')}
      onClose={onClose}
      eyebrow={<Stepper steps={steps} current={step} label={t('adm.wiz.steps')} />}
      footer={
        <>
          <Button variant="outline" onClick={step === 0 ? onClose : () => setStep(step - 1)}>
            {step === 0 ? t('adm.cancel') : t('adm.back')}
          </Button>
          {step < 3 ? (
            <Button variant="primary" disabled={step === 2 && !ready} onClick={() => setStep(step + 1)}>
              {t('adm.next')}
            </Button>
          ) : (
            <Button variant="primary" icon="check" disabled={!ready} onClick={() => onAdd(d)}>
              {t('adm.wiz.toDraft')}
            </Button>
          )}
        </>
      }
    >
      {step === 0 && (
        <div class="wiz-body">
          <RadioCards
            label={t('adm.signin.which')}
            value={d.type}
            onChange={(v) => {
              setD(blank(v));
              setProbe('idle');
            }}
            cols={3}
            options={SIGNIN_PLATFORM_LIST.map((p) => ({
              value: p.id as AuthType,
              label: p.name,
              icon: platformIcon(p.id),
              hint: taken(p.id as AuthType)
                ? t('adm.signin.onlyOne')
                : t(p.oauth?.flow === 'proxy' ? 'adm.signin.needsService' : 'adm.signin.noService'),
            }))}
          />
          {taken(d.type) && <Alert tone="warning">{t('adm.signin.onlyOneNamed', { name })}</Alert>}
        </div>
      )}
      {step === 1 && (
        <ol class="howto wiz-body">
          <li>
            <b>{localized(o.app.create, locale)}</b>
            <span class="muted">{localized(o.app.where, locale)}</span>
          </li>
          <li>
            <b>{t('adm.signin.how.callback')}</b>
            <div class="copy-line">
              <code class="callback-url">{callback}</code>
              <CopyButton size="sm" text={callback} label={t('adm.copy')} done={t('cfg.copied')} />
            </div>
          </li>
          <li>
            <b>{t('adm.signin.how.gh3')}</b>
            <span class="muted">{localized(o.app.settings, locale)}</span>
          </li>
          <li>
            <b>{t('adm.signin.how.copy')}</b>
            <span class="muted">{t(o.proxy === 'required' ? 'adm.signin.how.copyGh' : 'adm.signin.how.copyGl')}</span>
          </li>
        </ol>
      )}
      {step === 2 && (
        <div class="wiz-body adm-stack">
          <ProviderFields
            d={d}
            errs={errs}
            onChange={(x) => {
              setD(x);
              setProbe('idle');
            }}
          />
          <CheckLine d={d} probe={probe} onCheck={() => void check()} />
        </div>
      )}
      {step === 3 && (
        <div class="wiz-body adm-stack">
          <p class="muted">{t('adm.signin.reviewLede')}</p>
          <div class="login-preview">
            <span class="login-preview-title">{t('signin.preview')}</span>
            <span class="btn btn-lg btn-primary">
              <Icon name={platformIcon(d.type)} />
              {label}
            </span>
          </div>
          <dl class="facts">
            <div>
              <dt>{t('adm.signin.type')}</dt>
              <dd>{name}</dd>
            </div>
            {hosted(d.type) && (
              <div>
                <dt>{t('adm.acct.server')}</dt>
                <dd>
                  <code>{d.host}</code>
                </dd>
              </div>
            )}
            {d.proxy && o.proxy !== 'none' && (
              <div>
                <dt>{t('signin.proxy')}</dt>
                <dd>
                  <code>{d.proxy}</code>
                </dd>
              </div>
            )}
            {d.tenant && o.tenant && (
              <div>
                <dt>{t('adm.signin.tenant')}</dt>
                <dd>
                  <code>{d.tenant}</code>
                </dd>
              </div>
            )}
            <div>
              <dt>{t('signin.clientId')}</dt>
              <dd>
                <code>{d.clientId}</code>
              </dd>
            </div>
          </dl>
          <p class="form-hint">{t('adm.signin.noSecret')}</p>
        </div>
      )}
    </Modal>
  );
}

export { hasErrors };
