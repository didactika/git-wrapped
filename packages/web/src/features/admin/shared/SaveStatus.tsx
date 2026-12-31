/** How the saving of the administration goes, said where it is seen from every page, with what can be done about it. */
import { stepText } from './live';
import { isPlain, sayIssue } from './period';
import { useApp } from '../../../app/ctx';
import { hrefs } from '../../../app/route';
import { Alert, Button } from '../../../ui/kit';
import { Icon, type IconName } from '../../../ui/icons';
import { Confirm } from '../../../ui/overlay';
import { cx } from '../../../utils/cx';
import type { SaveState } from './saving.types';
import { useAdmin } from './state';

const STOPPED: readonly SaveState[] = ['failed', 'conflict', 'confirm', 'signin', 'lastAdmin', 'invalid', 'denied'];

/** The mark of the bar of the administration: it leads to the history. */
export function SavePill() {
  const { t } = useApp();
  const a = useAdmin();
  const s = a.saving!;
  const unsaved = a.ops.length > 0;
  const [key, icon]: [string, IconName] = a.readOnly
    ? ['readOnly', 'lock']
    : s.loadError || STOPPED.includes(s.state) || (unsaved && !a.valid)
      ? ['unsaved', 'alert']
      : !s.saved
        ? ['loading', 'clock']
        : s.state === 'saving' || unsaved
          ? ['saving', 'refresh']
          : s.state === 'saved'
            ? ['saved', 'check']
            : ['history', 'clock'];
  return (
    <a
      class={cx('pending-pill', (key === 'unsaved' || key === 'saving') && 'has-changes')}
      href={hrefs.admin('changes')}
      aria-label={t(`adm.live.${key}`)}
    >
      <Icon name={icon} size={16} />
      <span role="status">{t(`adm.live.${key}`)}</span>
    </a>
  );
}

/** What stops the saving, over the page, until it is decided. */
export function SaveNotice() {
  const { t, locale, session, signIn } = useApp();
  const a = useAdmin();
  const s = a.saving!;
  if (a.readOnly)
    return (
      <Alert tone="info" title={t('adm.live.readOnlyTitle')}>
        {t('adm.live.readOnlyText')}
      </Alert>
    );
  if (s.loadError)
    return (
      <Alert
        tone="danger"
        title={t('adm.live.loadTitle')}
        actions={
          <Button size="sm" variant="outline" icon="refresh" onClick={s.reload}>
            {t('adm.live.retry')}
          </Button>
        }
      >
        {t(s.loadError === 'denied' ? 'adm.live.deniedText' : (stepText(s.step) ?? 'adm.live.loadText'))}
      </Alert>
    );
  const signInAgain = () =>
    void signIn(
      session.provider === 'gitlab' ? { provider: 'gitlab', host: session.host ?? '' } : { provider: 'github' },
      { next: location.hash },
    );
  const issues = [
    ...a.issues.map((i) => (isPlain(i) ? sayIssue(i, t, locale) : `${i.path} ${sayIssue(i, t, locale)}`)),
    ...a.ruleIssues.map((r) => `${r.id} ${t('adm.changes.ruleBad')}`),
  ];
  return (
    <>
      {a.ops.length > 0 && !a.valid && (
        <Alert tone="warning" title={t('adm.live.fixTitle')}>
          {issues.join('; ')}
        </Alert>
      )}
      {s.state === 'failed' && (
        <Alert
          tone="danger"
          title={t('adm.live.failedTitle')}
          actions={
            <Button size="sm" variant="outline" icon="refresh" onClick={s.retry}>
              {t('adm.live.retry')}
            </Button>
          }
        >
          {t(stepText(s.step) ?? 'adm.live.failedText')}
        </Alert>
      )}
      {s.state === 'conflict' && (
        <Alert
          tone="warning"
          title={t('adm.live.conflictTitle')}
          actions={
            <>
              <Button size="sm" variant="primary" onClick={s.keepMine}>
                {t('adm.live.keepMine')}
              </Button>
              <Button size="sm" variant="outline" onClick={s.takeTheirs}>
                {t('adm.live.takeTheirs')}
              </Button>
            </>
          }
        >
          {t('adm.live.conflictText')}
        </Alert>
      )}
      {s.state === 'signin' && (
        <Alert
          tone="warning"
          title={t('adm.live.signinTitle')}
          actions={
            <>
              <Button size="sm" variant="primary" icon="lock" onClick={signInAgain}>
                {t('adm.live.signinAgain')}
              </Button>
              <Button size="sm" variant="outline" onClick={s.takeTheirs}>
                {t('adm.live.dropMine')}
              </Button>
            </>
          }
        >
          {t('adm.live.signinText')}
        </Alert>
      )}
      {(s.state === 'lastAdmin' || s.state === 'invalid' || s.state === 'denied') && (
        <Alert
          tone="danger"
          title={t('adm.live.refusedTitle')}
          actions={
            <Button size="sm" variant="outline" onClick={s.takeTheirs}>
              {t('adm.live.dropMine')}
            </Button>
          }
        >
          {t(
            s.state === 'lastAdmin'
              ? 'adm.live.lastAdminText'
              : s.state === 'denied'
                ? 'adm.live.deniedText'
                : 'adm.live.invalidText',
          )}
        </Alert>
      )}
      {s.state === 'confirm' && (
        <Confirm
          title={t('adm.live.confirmTitle')}
          confirm={t('adm.live.confirm')}
          cancel={t('adm.live.dropMine')}
          onCancel={s.takeTheirs}
          onConfirm={s.confirm}
        >
          <p>{t('adm.live.confirmText')}</p>
          <ul class="plain">
            {a.ops
              .map((o, i) => <li key={i}>{t(`adm.key.${o.key}`)}</li>)
              .filter((_, i) => a.ops.findIndex((o) => o.key === a.ops[i]!.key) === i)}
          </ul>
        </Confirm>
      )}
    </>
  );
}
