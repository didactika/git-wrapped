import { useApp } from '../../../app/ctx';
import { Card, ChipToggles, Switch } from '../../../ui/kit';
import { useAdmin } from '../shared/state';

/** The switch of the notices and the years that are left out. Where they are posted is written only in the repository. */
export function NoticesCard() {
  const { cfg, t } = useApp();
  const a = useAdmin();
  const channels = (
    a.config.notifications as
      { channels?: { type: string; repository?: string; project?: string; host?: string }[] } | undefined
  )?.channels;
  const value = a.config.notify as { enabled?: boolean; except_years?: number[] } | undefined;
  const except = new Set(value?.except_years ?? []);
  const current = Number(cfg.generatedAt.slice(0, 4));
  const years = [...new Set([current, current + 1, ...except])].sort();
  const save = (enabled: boolean, left: number[]) =>
    a.setKey(
      'notify',
      !enabled && !left.length && !a.saving
        ? undefined
        : { enabled, ...(left.length ? { except_years: left.sort() } : {}) },
    );
  return (
    <Card title={t('adm.notice.title')}>
      {!channels?.length ? (
        <p class="muted">{t('adm.notice.none')}</p>
      ) : (
        <>
          <Switch
            label={t('adm.notice.switch')}
            checked={value?.enabled === true}
            onChange={(v) => save(v, [...except])}
          />
          <p class="muted">{t('adm.notice.hint')}</p>
          <ul>
            {channels.map((c) => (
              <li key={c.type}>
                {c.type === 'webhook'
                  ? t('adm.notice.webhook')
                  : t('adm.notice.issues', {
                      name:
                        c.type === 'github-issue'
                          ? (c.repository ?? cfg.repository ?? 'GitHub')
                          : `${c.host ?? 'gitlab.com'}/${c.project}`,
                    })}
              </li>
            ))}
          </ul>
          {value?.enabled === true && (
            <div class="field">
              <span class="form-label">{t('adm.notice.years')}</span>
              <ChipToggles
                label={t('adm.notice.years')}
                values={new Set(years.filter((y) => !except.has(y)).map(String))}
                options={years.map((y) => ({ value: String(y), label: String(y) }))}
                onToggle={(y) => {
                  const s = new Set(except);
                  if (s.has(Number(y))) s.delete(Number(y));
                  else s.add(Number(y));
                  save(true, [...s]);
                }}
              />
            </div>
          )}
        </>
      )}
    </Card>
  );
}
