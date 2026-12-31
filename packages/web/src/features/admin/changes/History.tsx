/** What has been saved from the administration, newest first, and the way back to any of it. */
import { useEffect, useState } from 'preact/hooks';
import { revisionOf, stepText } from '../shared/live';
import type { Refusal, Revision } from '../shared/live.types';
import { useApp } from '../../../app/ctx';
import { Alert, Badge, Button, Card, EmptyState, Skeleton } from '../../../ui/kit';
import { Confirm } from '../../../ui/overlay';
import { dateText } from '../shared/format';
import { PageHead } from '../shared/parts';
import { useAdmin } from '../shared/state';

export function History() {
  const { t, session, signIn, locale } = useApp();
  const a = useAdmin();
  const s = a.saving!;
  const api = s.api;
  const [list, setList] = useState<Revision[] | 'failed' | null>(null);
  /** The step at which the store of the service failed, when it says it. */
  const [step, setStep] = useState<string>();
  const [ask, setAsk] = useState<{ entry: Revision; confirmed: boolean } | null>(null);
  const [refused, setRefused] = useState<Refusal['kind'] | null>(null);
  const [busy, setBusy] = useState(false);
  const version = s.saved?.version;

  useEffect(() => {
    if (!api || !version) return;
    let live = true;
    void api.history().then((r) => {
      if (!live) return;
      setList(r.ok ? r.data.entries : 'failed');
      setStep(!r.ok && r.refusal.kind === 'failed' ? r.refusal.step : undefined);
    });
    return () => {
      live = false;
    };
  }, [api, version]);

  /** The keys a save names, in the words of the administration. */
  const whatText = (what: string): string => {
    // The first version of a demonstration is written by nobody; its name is said in the language of the page.
    if (session.provider === 'demo' && what === 'Demonstration') return t('adm.live.demoStart');
    if (what.startsWith('restore of ')) return t('adm.live.restoreOf', { id: what.slice('restore of '.length) });
    return what
      .split(', ')
      .map((part) => {
        const [key = '', ...rest] = part.replace(/^rules\./, '').split('.');
        const name = t(`adm.key.${key}`);
        return name === `adm.key.${key}` ? part : `${name}${rest.length ? ` (${rest.join('.')})` : ''}`;
      })
      .join(', ');
  };
  const restore = async (entry: Revision, confirmed: boolean) => {
    if (!api || !version) return;
    setAsk(null);
    setRefused(null);
    setBusy(true);
    const r = await api.restore(entry.id, version, confirmed);
    setBusy(false);
    if (r.ok) {
      a.notify(t('adm.live.restored'));
      s.reload();
      return;
    }
    setStep(r.refusal.kind === 'failed' ? r.refusal.step : undefined);
    if (r.refusal.kind === 'confirm') setAsk({ entry, confirmed: true });
    else {
      setRefused(r.refusal.kind);
      if (r.refusal.kind === 'conflict') s.reload();
    }
  };
  const when = (iso: string) => dateText(locale, iso, true);
  const signInAgain = () =>
    void signIn(
      session.provider === 'gitlab' ? { provider: 'gitlab', host: session.host ?? '' } : { provider: 'github' },
      { next: location.hash },
    );

  return (
    <div class="adm-stack">
      <PageHead title={t('adm.live.history')} lede={t('adm.live.historyLede')} />
      {session.provider === 'demo' && <Alert tone="info">{t('adm.live.demoNote')}</Alert>}
      {refused === 'signin' && (
        <Alert
          tone="warning"
          title={t('adm.live.signinTitle')}
          actions={
            <Button size="sm" variant="primary" icon="lock" onClick={signInAgain}>
              {t('adm.live.signinAgain')}
            </Button>
          }
        >
          {t('adm.live.signinText')}
        </Alert>
      )}
      {refused && refused !== 'signin' && (
        <Alert tone="danger" title={t('adm.live.restoreFailed')}>
          {t(
            refused === 'lastAdmin'
              ? 'adm.live.lastAdminText'
              : refused === 'conflict'
                ? 'adm.live.restoreConflict'
                : refused === 'denied'
                  ? 'adm.live.deniedText'
                  : (stepText(step) ?? 'adm.live.failedText'),
          )}
        </Alert>
      )}
      <Card title={t('adm.live.saves')}>
        {a.readOnly ? (
          <p class="muted">{t('adm.live.readOnlyText')}</p>
        ) : list === 'failed' || s.loadError ? (
          <Alert tone="danger">{t(stepText(s.loadError ? s.step : step) ?? 'adm.live.loadText')}</Alert>
        ) : list === null ? (
          <Skeleton lines={5} />
        ) : !list.length ? (
          <EmptyState icon="clock" title={t('adm.live.noSaves')}>
            {t('adm.live.noSavesText')}
          </EmptyState>
        ) : (
          <ul class="changes">
            {list.map((e, i) => {
              const r = revisionOf(e.message);
              return (
                <li key={e.id}>
                  <span class="grow">
                    <span class="changes-what">{whatText(r.what)}</span>
                    <span class="muted small">
                      {when(e.date)}
                      {r.who ? ` · ${r.who}` : ''}
                    </span>
                  </span>
                  {i === 0 ? (
                    <Badge tone="success">{t('adm.live.current')}</Badge>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      icon="undo"
                      busy={busy}
                      onClick={() => setAsk({ entry: e, confirmed: false })}
                    >
                      {t('adm.live.restore')}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      {ask && (
        <Confirm
          title={t(ask.confirmed ? 'adm.live.confirmTitle' : 'adm.live.restoreTitle')}
          confirm={t('adm.live.restore')}
          cancel={t('adm.cancel')}
          onCancel={() => setAsk(null)}
          onConfirm={() => void restore(ask.entry, ask.confirmed)}
        >
          <p>{ask.confirmed ? t('adm.live.confirmText') : t('adm.live.restoreText', { date: when(ask.entry.date) })}</p>
        </Confirm>
      )}
    </div>
  );
}
