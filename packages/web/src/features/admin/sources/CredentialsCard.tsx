/* The credentials of the sources: what each one needs for this deployment and what the last synchronisation found. */
import { PLATFORMS, isPlatformId } from '@git-wrapped/core';
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  HOW,
  STATE_TONE,
  checkedAt,
  credentialOrigin,
  credentialRows,
  deploymentKind,
  isMultiline,
  steps,
  storableCredentials,
} from './credentials';
import type { CredentialRow, Step } from './credentials.types';
import type { SavedCredential } from '../shared/live.types';
import { localized, platformName } from '../shared/platforms';
import { newSource, sourceTitle } from './sources';
import type { SourceEntry } from './sources.types';
import { useApp } from '../../../app/ctx';
import { loadCredentials } from '../../../data/data';
import { Badge, Card } from '../../../ui/kit';
import { Icon, platformIcon } from '../../../ui/icons';
import { dateText } from '../shared/format';
import { CopyButton } from '../shared/parts';
import { SavedCredentialControl } from './SavedCredential';
import { useAdmin } from '../shared/state';

function StepText({ step }: { step: Step }) {
  const { t } = useApp();
  return (
    <>
      <p class="muted small">
        {t(step.text, step.params)}{' '}
        {step.link && (
          <a href={step.link.href} target="_blank" rel="noopener noreferrer">
            {t(step.link.text)}
            <Icon name="external" size={14} />
          </a>
        )}
      </p>
      {step.copy && (
        <div class="copy-line">
          <code>{step.copy}</code>
          <CopyButton size="sm" text={step.copy} label={t('adm.copy')} done={t('cfg.copied')} />
        </div>
      )}
    </>
  );
}

/** Numbered when there is more than one. */
function StepList({ items }: { items: ComponentChildren[] }) {
  return items.length > 1 ? (
    <ol class="snippets">
      {items.map((x, i) => (
        <li key={i}>{x}</li>
      ))}
    </ol>
  ) : (
    <div class="snippets">
      <div>{items}</div>
    </div>
  );
}

/** What to do to give the instance the credential called `name`. */
export function CredentialSteps({ name, field }: { name: string; field: string }) {
  const { t, cfg } = useApp();
  const all = steps({
    deployment: deploymentKind(cfg.deployment),
    name,
    multiline: isMultiline(field),
    repository: cfg.repository,
    workflow: cfg.workflow,
  });
  const options = (['env', 'file'] as const)
    .map((option) => ({ option, list: all.filter((s) => s.option === option) }))
    .filter((o) => o.list.length);
  const choice = options.length
    ? [
        <div class="snippets">
          <p class="muted small">{t('adm.cred.compose.choose')}</p>
          {options.map((o) => (
            <div key={o.option} class="cred-option" data-option={o.option}>
              <b class="small">{t(`adm.cred.compose.in.${o.option}`)}</b>
              <StepList
                items={o.list.map((s) => (
                  <StepText key={s.text} step={s} />
                ))}
              />
            </div>
          ))}
        </div>,
      ]
    : [];
  return (
    <div class="cred-steps">
      <StepList
        items={[...choice, ...all.filter((s) => !s.option && !s.note).map((s) => <StepText key={s.text} step={s} />)]}
      />
      {all
        .filter((s) => s.note)
        .map((s) => (
          <StepText key={s.text} step={s} />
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
  const { t, locale, cfg, session } = useApp();
  const { credentials: api } = useAdmin();
  const [report, setReport] = useState<unknown>(null);
  // null where no credential can be saved (no public key, or the service does not answer): nothing about it is shown.
  const [kept, setKept] = useState<SavedCredential[] | null>(null);
  useEffect(() => {
    let live = true;
    setKept(null);
    void api?.credentials().then((r) => {
      if (live && r.ok && r.data.enabled) setKept(r.data.entries);
    });
    return () => {
      live = false;
    };
  }, [api]);
  useEffect(() => {
    let live = true;
    void loadCredentials(cfg, session).then((r) => {
      if (live) setReport(r);
    });
    return () => {
      live = false;
    };
  }, [cfg, session]);
  const at = checkedAt(report);
  // An encrypted instance gives each administrator their copy with the key of their own Wrapped: without one there is none to read.
  const noCopy = cfg.encrypted && !session.access?.file;
  const rows: CredentialRow[] = useMemo(
    () => credentialRows(sources?.map(withDefaults) ?? null, report, sourceTitle),
    [sources, report],
  );
  const storable = useMemo(
    () => (kept && sources ? storableCredentials(sources.map(withDefaults)) : null),
    [kept, sources],
  );
  return (
    <Card title={t('adm.cred.title')}>
      <p class="muted">{t(storable ? 'adm.cred.ledeSaved' : 'adm.cred.lede')}</p>
      {!rows.length && <p class="muted">{t('adm.cred.none')}</p>}
      {rows.length > 0 && (
        <ul class="source-list">
          {rows.map((r) => (
            <li key={r.key} class="source" data-region="credential">
              <span class="source-icon" aria-hidden="true">
                <Icon name={platformIcon(r.type)} size={20} />
              </span>
              <div class="source-main">
                <b title={r.label}>{r.label}</b>
                <span class="muted small">{platformName(r.type)}</span>
                {r.credentials.map((c) => {
                  const binding = storable?.get(c.name);
                  const saved = binding ? kept?.find((k) => k.name === c.name) : undefined;
                  const origin = binding ? credentialOrigin(c.state, c.stored, saved) : null;
                  // Where the value comes from says it better than “present”; a warning of the build is still shown.
                  const state = !origin || (origin !== 'missing' && (c.state === 'expiring' || c.state === 'rejected'));
                  return (
                    <div key={c.field}>
                      <span class="cell-badges">
                        <span>{fieldLabel(r.type, c.field, locale)}</span>
                        {state && (
                          <Badge tone={STATE_TONE[c.state]}>
                            {t(
                              `adm.cred.state.${c.state}`,
                              c.expires ? { date: dateText(locale, c.expires) } : undefined,
                            )}
                          </Badge>
                        )}
                        {origin === 'saved' && (
                          <Badge tone="success">
                            {t('adm.cred.save.saved', { date: dateText(locale, saved!.saved) })}
                          </Badge>
                        )}
                        {origin === 'environment' && <Badge tone="info">{t('adm.cred.save.environment')}</Badge>}
                        {origin === 'missing' && <Badge tone="danger">{t('adm.cred.state.missing')}</Badge>}
                        {c.state !== 'expiring' && c.expires && (
                          <span class="muted small">
                            {t('adm.cred.expires', { date: dateText(locale, c.expires) })}
                          </span>
                        )}
                      </span>
                      {c.state === 'rejected' && <p class="small">{t('adm.cred.whyRejected')}</p>}
                      {binding && (
                        <SavedCredentialControl
                          key={c.name}
                          binding={binding}
                          saved={saved}
                          environment={origin === 'environment'}
                          onSaved={(x) => setKept((list) => [...(list ?? []).filter((k) => k.name !== x.name), x])}
                          onRemoved={(name) => setKept((list) => (list ?? []).filter((k) => k.name !== name))}
                        />
                      )}
                      <details class="yaml">
                        <summary>{t(HOW[c.state])}</summary>
                        <CredentialSteps name={c.name} field={c.field} />
                      </details>
                    </div>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      )}
      {rows.length > 0 && (
        <p class="muted small">
          {noCopy ? (
            t('adm.cred.noCopy')
          ) : (
            <>
              {at ? t('adm.cred.checked', { date: dateText(locale, at, true) }) : t('adm.cred.notChecked')}{' '}
              {at && t('adm.cred.next')}
            </>
          )}
        </p>
      )}
    </Card>
  );
}
