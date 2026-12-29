/* The credentials of the sources: what each one needs for this deployment and what the last synchronisation found. */
import { PLATFORMS, isPlatformId } from '@git-wrapped/core';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { STATE_TONE, credentialRows, deploymentKind, isMultiline, steps, type CredentialRow } from '../../admin/credentials';
import { localized, platformName } from '../../admin/platforms';
import { newSource, sourceTitle, type SourceEntry } from '../../admin/sources';
import { useApp } from '../../ctx';
import { tryLoad } from '../../data';
import { Badge, Card } from '../../ui/kit';
import { Icon, platformIcon } from '../../ui/icons';
import { dateText } from './format';
import { CopyButton } from './parts';

/** What to do to give the instance the credential called `name`. */
export function CredentialSteps({ name, field }: { name: string; field: string }) {
  const { t, cfg } = useApp();
  return (
    <div class="snippets">
      {steps({ deployment: deploymentKind(cfg.deployment), name, multiline: isMultiline(field), repository: cfg.repository, workflow: cfg.workflow }).map((s) => (
        <div key={s.text}>
          <p class="muted small">{t(s.text, s.params)} {s.link && <a href={s.link.href} target="_blank" rel="noopener noreferrer">{t(s.link.text)}<Icon name="external" size={14} /></a>}</p>
          {s.copy && <div class="copy-line"><code>{s.copy}</code><CopyButton size="sm" text={s.copy} label={t('adm.copy')} done={t('cfg.copied')} /></div>}
        </div>
      ))}
    </div>
  );
}

const fieldLabel = (type: string, field: string, locale: string): string => {
  const f = isPlatformId(type) ? PLATFORMS[type].fields.find((x) => x.name === field) : undefined;
  return f ? localized(f.label, locale) : field;
};

/** The variable a source reads for a field: the one written or the one the platform has by default. */
export const withDefaults = (s: SourceEntry): SourceEntry => ({ ...newSource(s.type), ...s });

export function CredentialsCard({ sources }: { sources: SourceEntry[] | null }) {
  const { t, locale } = useApp();
  const [report, setReport] = useState<unknown>(null);
  useEffect(() => { let live = true; void tryLoad('data/credentials.json').then((r) => { if (live) setReport(r); }); return () => { live = false; }; }, []);
  const rows: CredentialRow[] = useMemo(() => credentialRows(sources?.map(withDefaults) ?? null, report, sourceTitle), [sources, report]);
  return (
    <Card title={t('adm.cred.title')}>
      <p class="muted">{t('adm.cred.lede')}</p>
      {!rows.length && <p class="muted">{t('adm.cred.none')}</p>}
      {rows.length > 0 && (
        <ul class="source-list">
          {rows.map((r) => (
            <li key={r.key} class="source">
              <span class="source-icon" aria-hidden="true"><Icon name={platformIcon(r.type)} size={20} /></span>
              <div class="source-main">
                <b title={r.label}>{r.label}</b>
                <span class="muted small">{platformName(r.type)}</span>
                {r.credentials.map((c) => (
                  <div key={c.field}>
                    <span class="cell-badges">
                      <span>{fieldLabel(r.type, c.field, locale)}</span>
                      <Badge tone={STATE_TONE[c.state]}>{t(`adm.cred.state.${c.state}`, c.expires ? { date: dateText(locale, c.expires) } : undefined)}</Badge>
                      {c.state !== 'expiring' && c.expires && <span class="muted small">{t('adm.cred.expires', { date: dateText(locale, c.expires) })}</span>}
                    </span>
                    <details class="yaml"><summary>{t('adm.cred.how')}</summary><CredentialSteps name={c.name} field={c.field} /></details>
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
