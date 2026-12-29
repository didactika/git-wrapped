/* Adds or changes a source of data of any platform: the fields, their names and their help come from the catalogue of the core. */
import { PLATFORM_LIST, PLATFORMS, type PlatformField, type PlatformId } from '@git-wrapped/core';
import { useState } from 'preact/hooks';
import { cleanSource, newSource, reposOf, sourceErrors, type Repos, type SourceEntry } from '../../admin/sources';
import { knownHosts, localized } from '../../admin/platforms';
import { useApp } from '../../ctx';
import { Alert, Button, Switch } from '../../ui/kit';
import { platformIcon } from '../../ui/icons';
import { SelectField, TextField } from '../../ui/inputs';
import { Modal } from '../../ui/overlay';
import { HostField } from './AccountForm';
import { CredentialSteps } from './Credentials';
import { TokenInput } from './parts';
import { useAdmin } from './state';

export function SourceEditor({ value, isNew, onClose, onSave }: { value: SourceEntry; isNew: boolean; onClose: () => void; onSave: (s: SourceEntry) => void }) {
  const { t, locale } = useApp(); const a = useAdmin();
  const [s, setS] = useState<SourceEntry>(value);
  const [touched, setTouched] = useState<ReadonlySet<string>>(() => new Set(isNew ? [] : Object.keys(value)));
  const set = (name: string, v: unknown) => { setS({ ...s, [name]: v }); setTouched(new Set(touched).add(name)); };
  const info = PLATFORMS[s.type as PlatformId];
  const clean = cleanSource(s);
  const { fields: errors, other } = sourceErrors(clean);
  const valid = !Object.keys(errors).length && !other.length;
  const repos = reposOf(s);
  const setRepos = (p: Partial<Repos>) => setS({ ...s, repos: { ...s.repos, ...repos, ...p } });

  /** An untouched empty field says nothing yet: the save button stays disabled until it is filled. */
  const error = (f: PlatformField): string | null => {
    const e = errors[f.name];
    if (!e || !touched.has(f.name)) return null;
    if (e === 'required') return t('data.err.required');
    if (e === 'host') return t('adm.acct.err.host');
    return t(`adm.data.err.${e}`);
  };

  /**
   * A credential: what to do in this deployment and, folded away, the name of the variable that carries it.
   * An optional one without a default asks first whether it is needed.
   */
  const credential = (f: PlatformField) => {
    // An empty field stays empty while it is being written; what is saved then is the default.
    const name = String(s[f.name] ?? f.default ?? '');
    const label = localized(f.label, locale);
    const optional = f.name === 'token_env' && !f.default;
    const problem = error(f);
    return (
      <div key={f.name}>
        {optional && <div class="source-switch"><Switch label={t('adm.cred.needsToken')} checked={s[f.name] !== undefined} onChange={(on) => set(f.name, on ? 'REPO_TOKEN' : undefined)} /></div>}
        {(!optional || s[f.name] !== undefined) && (
          <>
            <h3 class="sub">{label}</h3>
            {name && !problem && <CredentialSteps name={name} field={f.name} />}
            <details class="yaml" open={!!problem || undefined}>
              <summary>{t('adm.cred.rename')}</summary>
              <TextField label={t('adm.cred.variable')} value={name} mono onInput={(x) => set(f.name, x)} error={problem} hint={localized(f.help, locale)} />
            </details>
          </>
        )}
      </div>
    );
  };

  const field = (f: PlatformField) => {
    const label = localized(f.label, locale); const help = localized(f.help, locale);
    const v = s[f.name];
    const placeholder = typeof f.default === 'string' || typeof f.default === 'number' ? String(f.default) : undefined;
    if (f.kind === 'filter') return null;
    if (f.kind === 'env') return credential(f);
    if (f.kind === 'boolean') return <div key={f.name} class="source-switch"><Switch label={label} checked={typeof v === 'boolean' ? v : f.default === true} onChange={(x) => set(f.name, x)} /><p class="form-hint">{help}</p></div>;
    if (f.kind === 'list') return <TokenInput key={f.name} label={label} values={Array.isArray(v) ? (v as string[]) : []} onChange={(x) => set(f.name, x)} error={error(f)} hint={`${help} ${t('data.listHint')}`} removeLabel={(x) => t('adm.remove', { name: x })} />;
    if (f.kind === 'host') return <HostField key={f.name} label={label} value={typeof v === 'string' ? v : ''} onInput={(x) => set(f.name, x)} error={error(f)} hint={help} placeholder={placeholder} hosts={knownHosts(s.type, a.config)} />;
    return <TextField key={f.name} label={label} value={v === undefined ? '' : String(v)} type={f.kind === 'number' ? 'number' : 'text'} min={f.kind === 'number' ? 1 : undefined} mono
      onInput={(x) => set(f.name, f.kind === 'number' ? (x === '' ? undefined : Number(x)) : x)} error={error(f)} hint={help} placeholder={placeholder} />;
  };

  return (
    <Modal size="lg" title={isNew ? t('adm.data.newSource') : t('adm.data.editSourceTitle')} icon="code" closeLabel={t('ui.close')} onClose={onClose}
      footer={<><Button variant="outline" onClick={onClose}>{t('adm.cancel')}</Button><Button variant="primary" icon="check" disabled={!valid} onClick={() => onSave(clean)}>{t('adm.data.saveSource')}</Button></>}>
      <div class="adm-stack">
        {isNew && <SelectField label={t('adm.data.platform')} value={s.type} onChange={(type) => { setS({ ...newSource(type), ...(s.repos ? { repos: s.repos } : {}) }); setTouched(new Set()); }}
          options={PLATFORM_LIST.map((p) => ({ value: p.id as string, label: p.name, icon: platformIcon(p.id) }))} />}
        <p class="muted small">{localized(info.help, locale)}</p>
        {info.fields.map(field)}
        {info.fields.some((f) => f.kind === 'filter') && (
          <>
            <TokenInput label={t('admin.include')} values={repos.include} onChange={(v) => setRepos({ include: v })} placeholder="*" hint={t('adm.data.patternHint')} removeLabel={(v) => t('adm.remove', { name: v })} />
            <TokenInput label={t('admin.exclude')} values={repos.exclude} onChange={(v) => setRepos({ exclude: v })} placeholder="legacy_*, *-fork" removeLabel={(v) => t('adm.remove', { name: v })} />
            <div class="switches"><Switch label={t('admin.archived')} checked={repos.archived} onChange={(v) => setRepos({ archived: v })} /><Switch label={t('admin.forks')} checked={repos.forks} onChange={(v) => setRepos({ forks: v })} /></div>
          </>
        )}
        {other.length > 0 && <Alert tone="warning" title={t('admin.invalid')}>{other.join('; ')}</Alert>}
      </div>
    </Modal>
  );
}
