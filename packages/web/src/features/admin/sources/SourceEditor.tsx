/* Adds or changes a source of data of any platform: the fields, their names and their help come from the catalogue of the core. */
import { PLATFORM_LIST, PLATFORMS, type PlatformField, type PlatformId } from '@git-wrapped/core';
import { useState } from 'preact/hooks';
import { cleanSource, hasBranches, newSource, reposOf, sourceErrors } from './sources';
import type { Repos, SourceEntry } from './sources.types';
import { knownHosts, localized } from '../shared/platforms';
import { addTokens } from '../../../utils/tokens';
import { useApp } from '../../../app/ctx';
import { Alert, Button, Switch } from '../../../ui/kit';
import { platformIcon } from '../../../ui/icons';
import { SelectField, TextField } from '../../../ui/inputs';
import { Modal } from '../../../ui/overlay';
import { HostField } from '../people/AccountForm';
import { CredentialSteps } from './CredentialsCard';
import { TokenInput } from '../shared/parts';
import { useAdmin } from '../shared/state';

export function SourceEditor({
  value,
  isNew,
  filtersOnly,
  onClose,
  onSave,
}: {
  value: SourceEntry;
  isNew: boolean;
  filtersOnly?: boolean;
  onClose: () => void;
  onSave: (s: SourceEntry) => void;
}) {
  const { t, locale } = useApp();
  const a = useAdmin();
  const [s, setS] = useState<SourceEntry>(value);
  const [touched, setTouched] = useState<ReadonlySet<string>>(() => new Set(isNew ? [] : Object.keys(value)));
  // What is written in a list and not added yet: it counts, so that saving never loses it.
  const [typed, setTyped] = useState<Record<string, string>>({});
  const set = (name: string, v: unknown) => {
    setS({ ...s, [name]: v });
    setTouched(new Set(touched).add(name));
  };
  const info = PLATFORMS[s.type as PlatformId];
  const listValues = (name: string): string[] => (Array.isArray(s[name]) ? (s[name] as string[]) : []);
  /** Why a value of a list is refused by the schema of the core, or null. */
  const refused =
    (name: string) =>
    (value: string): string | null =>
      sourceErrors(cleanSource({ ...s, [name]: [value] }), locale).fields[name]
        ? t('adm.data.err.item', { value })
        : null;
  const spaced = s.type === 'azure-devops';
  const withTyped = (
    name: string,
    values: string[],
    spaces: boolean,
    validate?: (v: string) => string | null,
  ): string[] => addTokens(typed[name] ?? '', values, spaces, validate).values;
  const repos = reposOf(s);
  const full: SourceEntry = { ...s };
  for (const f of info.fields)
    if (f.kind === 'list' && typed[f.name]?.trim())
      full[f.name] = withTyped(f.name, listValues(f.name), !(spaced && f.name === 'projects'), refused(f.name));
  if (info.fields.some((f) => f.kind === 'filter') && (typed.include?.trim() || typed.exclude?.trim()))
    full.repos = {
      ...repos,
      include: withTyped('include', repos.include, !spaced),
      exclude: withTyped('exclude', repos.exclude, !spaced),
    };
  const clean = cleanSource(full);
  const { fields: errors, other } = sourceErrors(clean, locale);
  const valid = !Object.keys(errors).length && !other.length;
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
        {optional && (
          <div class="source-switch">
            <Switch
              label={t('adm.cred.needsToken')}
              checked={s[f.name] !== undefined}
              onChange={(on) => set(f.name, on ? 'REPO_TOKEN' : undefined)}
            />
          </div>
        )}
        {(!optional || s[f.name] !== undefined) && (
          <>
            <h3 class="sub">{label}</h3>
            {name && !problem && <CredentialSteps name={name} field={f.name} />}
            <details class="yaml" open={!!problem || undefined}>
              <summary>{t('adm.cred.rename')}</summary>
              <TextField
                label={t('adm.cred.variable')}
                value={name}
                mono
                onInput={(x) => set(f.name, x)}
                error={problem}
                hint={localized(f.help, locale)}
              />
            </details>
          </>
        )}
      </div>
    );
  };

  const field = (f: PlatformField) => {
    const label = localized(f.label, locale);
    const help = localized(f.help, locale);
    const v = s[f.name];
    const placeholder = typeof f.default === 'string' || typeof f.default === 'number' ? String(f.default) : undefined;
    if (f.kind === 'filter') return null;
    if (f.kind === 'env') return credential(f);
    if (f.kind === 'boolean')
      return (
        <div key={f.name} class="source-switch">
          <Switch
            label={label}
            checked={typeof v === 'boolean' ? v : f.default === true}
            onChange={(x) => set(f.name, x)}
          />
          <p class="form-hint">{help}</p>
        </div>
      );
    if (f.kind === 'list')
      return (
        <TokenInput
          key={`${s.type}:${f.name}`}
          label={label}
          values={listValues(f.name)}
          onChange={(x) => set(f.name, x)}
          error={error(f)}
          validate={refused(f.name)}
          spaces={!(spaced && f.name === 'projects')}
          onText={(x) => setTyped((p) => ({ ...p, [f.name]: x }))}
          hint={`${help} ${t('data.listHint')}`}
          removeLabel={(x) => t('adm.remove', { name: x })}
        />
      );
    if (f.kind === 'host')
      return (
        <HostField
          key={f.name}
          label={label}
          value={typeof v === 'string' ? v : ''}
          onInput={(x) => set(f.name, x)}
          error={error(f)}
          hint={help}
          placeholder={placeholder}
          hosts={knownHosts(s.type, a.config)}
        />
      );
    return (
      <TextField
        key={f.name}
        label={label}
        value={v === undefined ? '' : String(v)}
        type={f.kind === 'number' ? 'number' : 'text'}
        min={f.kind === 'number' ? 1 : undefined}
        mono
        onInput={(x) => set(f.name, f.kind === 'number' ? (x === '' ? undefined : Number(x)) : x)}
        error={error(f)}
        hint={help}
        placeholder={placeholder}
      />
    );
  };

  return (
    <Modal
      size="lg"
      title={isNew ? t('adm.data.newSource') : t('adm.data.editSourceTitle')}
      icon="code"
      closeLabel={t('ui.close')}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('adm.cancel')}
          </Button>
          <Button variant="primary" icon="check" disabled={!filtersOnly && !valid} onClick={() => onSave(clean)}>
            {t('adm.data.saveSource')}
          </Button>
        </>
      }
    >
      <div class="adm-stack">
        {isNew && (
          <SelectField
            label={t('adm.data.platform')}
            value={s.type}
            onChange={(type) => {
              setS({ ...newSource(type), ...(s.repos ? { repos: s.repos } : {}) });
              setTouched(new Set());
              setTyped({});
            }}
            options={PLATFORM_LIST.map((p) => ({ value: p.id as string, label: p.name, icon: platformIcon(p.id) }))}
          />
        )}
        <p class="muted small">{localized(info.help, locale)}</p>
        {!filtersOnly && info.fields.map(field)}
        {info.fields.some((f) => f.kind === 'filter') && (
          <>
            <TokenInput
              label={t('admin.include')}
              values={repos.include}
              onChange={(v) => setRepos({ include: v })}
              placeholder="*"
              hint={t('adm.data.patternHint')}
              spaces={!spaced}
              onText={(x) => setTyped((p) => ({ ...p, include: x }))}
              removeLabel={(v) => t('adm.remove', { name: v })}
            />
            <TokenInput
              label={t('admin.exclude')}
              values={repos.exclude}
              onChange={(v) => setRepos({ exclude: v })}
              placeholder="legacy_*"
              hint={t('data.listHint')}
              spaces={!spaced}
              onText={(x) => setTyped((p) => ({ ...p, exclude: x }))}
              removeLabel={(v) => t('adm.remove', { name: v })}
            />
            <div class="switches">
              <Switch
                label={t('admin.archived')}
                checked={repos.archived}
                onChange={(v) => setRepos({ archived: v })}
              />
              <Switch label={t('admin.forks')} checked={repos.forks} onChange={(v) => setRepos({ forks: v })} />
              {hasBranches(s.type) && (
                <Switch
                  label={t('admin.branches')}
                  checked={repos.branches === 'all'}
                  onChange={(v) => setRepos({ branches: v ? 'all' : 'default' })}
                />
              )}
            </div>
          </>
        )}
        {/* Git sources have no list of repositories: their choice of branches is a key of its own. */}
        {!filtersOnly && hasBranches(s.type) && !info.fields.some((f) => f.kind === 'filter') && (
          <div class="source-switch">
            <Switch
              label={t('admin.branches')}
              checked={s.branches ? s.branches === 'all' : !s.branch}
              onChange={(v) => set('branches', v ? 'all' : 'default')}
            />
          </div>
        )}
        {other.length > 0 && (
          <Alert tone="warning" title={t('admin.invalid')}>
            {other.join('; ')}
          </Alert>
        )}
      </div>
    </Modal>
  );
}
