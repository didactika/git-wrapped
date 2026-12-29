/* The credentials of the sources: what each one needs for this deployment and what the last synchronisation found. */
import { PLATFORMS, isPlatformId } from '@git-wrapped/core';
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { HOW, STATE_TONE, checkedAt, credentialRows, deploymentKind, isMultiline, steps, type CredentialRow, type Step } from '../../admin/credentials';
import { localized, platformName } from '../../admin/platforms';
import { newSource, sourceTitle, type SourceEntry } from '../../admin/sources';
import { useApp } from '../../ctx';
import { loadCredentials } from '../../data';
import { Badge, Card } from '../../ui/kit';
import { Icon, platformIcon } from '../../ui/icons';
import { dateText } from './format';
import { CopyButton } from './parts';

function StepText({ step }: { step: Step }) {
  const { t } = useApp();
  return (
    <>
      <p class="muted small">{t(step.text, step.params)} {step.link && <a href={step.link.href} target="_blank" rel="noopener noreferrer">{t(step.link.text)}<Icon name="external" size={14} /></a>}</p>
      {step.copy && <div class="copy-line"><code>{step.copy}</code><CopyButton size="sm" text={step.copy} label={t('adm.copy')} done={t('cfg.copied')} /></div>}
    </>
  );
}

/** Numbered when there is more than one. */
function StepList({ items }: { items: ComponentChildren[] }) {
  return items.length > 1 ? <ol class="snippets">{items.map((x, i) => <li key={i}>{x}</li>)}</ol> : <div class="snippets"><div>{items}</div></div>;
}

/** What to do to give the instance the credential called `name`. */
export function CredentialSteps({ name, field }: { name: string; field: string }) {
  const { t, cfg } = useApp();
  const all = steps({ deployment: deploymentKind(cfg.deployment), name, multiline: isMultiline(field), repository: cfg.repository, workflow: cfg.workflow });
  const options = (['env', 'file'] as const).map((option) => ({ option, list: all.filter((s) => s.option === option) })).filter((o) => o.list.length);
  const choice = options.length ? [(
    <div class="snippets">
      <p class="muted small">{t('adm.cred.compose.choose')}</p>
      {options.map((o) => (
        <div key={o.option} class="cred-option" data-option={o.option}>
          <b class="small">{t(`adm.cred.compose.in.${o.option}`)}</b>
          <StepList items={o.list.map((s) => <StepText key={s.text} step={s} />)} />
        </div>
      ))}
    </div>
  )] : [];
  return (
    <div class="cred-steps">
      <StepList items={[...choice, ...all.filter((s) => !s.option && !s.note).map((s) => <StepText key={s.text} step={s} />)]} />
      {all.filter((s) => s.note).map((s) => <StepText key={s.text} step={s} />)}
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
  const { t, locale, cfg, session } = useApp();
  const [report, setReport] = useState<unknown>(null);
  useEffect(() => { let live = true; void loadCredentials(cfg, session).then((r) => { if (live) setReport(r); }); return () => { live = false; }; }, [cfg, session]);
  const at = checkedAt(report);
  // An encrypted instance gives each administrator their copy with the key of their own Wrapped: without one there is none to read.
  const noCopy = cfg.encrypted && !session.access?.file;
  const rows: CredentialRow[] = useMemo(() => credentialRows(sources?.map(withDefaults) ?? null, report, sourceTitle), [sources, report]);
  return (
    <Card title={t('adm.cred.title')}>
      <p class="muted">{t('adm.cred.lede')}</p>
      {!rows.length && <p class="muted">{t('adm.cred.none')}</p>}
      {rows.length > 0 && (
        <ul class="source-list">
          {rows.map((r) => (
            <li key={r.key} class="source" data-region="credential">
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
                    {c.state === 'rejected' && <p class="small">{t('adm.cred.whyRejected')}</p>}
                    <details class="yaml"><summary>{t(HOW[c.state])}</summary><CredentialSteps name={c.name} field={c.field} /></details>
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
      {rows.length > 0 && <p class="muted small">{noCopy ? t('adm.cred.noCopy') : <>{at ? t('adm.cred.checked', { date: dateText(locale, at, true) }) : t('adm.cred.notChecked')} {at && t('adm.cred.next')}</>}</p>}
    </Card>
  );
}
