/*
 * The value of a credential saved from the administration: typed, sent once and never shown again. The sign-in service stores it
 * sealed and only says its name and the date.
 */
import { useId, useState } from 'preact/hooks';
import type { Refusal, SavedCredential } from '../shared/live.types';
import { stepText } from '../shared/live';
import type { storableCredentials } from './credentials';
import { useApp } from '../../../app/ctx';
import { Alert, Button } from '../../../ui/kit';
import { TextField } from '../../../ui/inputs';
import { Confirm } from '../../../ui/overlay';
import { useAdmin } from '../shared/state';

export type Storable = ReturnType<typeof storableCredentials> extends Map<string, infer B> ? B : never;

const failure = (r: Refusal, t: (key: string) => string): string => {
  if (r.kind === 'denied') return t('adm.cred.save.denied');
  if (r.kind === 'invalid') return t('adm.cred.save.invalid');
  const step = r.kind === 'failed' ? stepText(r.step) : undefined;
  return step ? `${t('adm.cred.save.failed')} ${t(step)}` : t('adm.cred.save.failed');
};

export function SavedCredentialControl({
  binding,
  saved,
  environment,
  onSaved,
  onRemoved,
}: {
  binding: Storable;
  saved: SavedCredential | undefined;
  /** The last build read it from the environment. */ environment: boolean;
  onSaved: (s: SavedCredential) => void;
  onRemoved: (name: string) => void;
}) {
  const { t } = useApp();
  const { credentials: api } = useAdmin();
  const id = useId();
  const [value, setValue] = useState('');
  const [replacing, setReplacing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { name, type, host, multiline, shared } = binding;
  if (!api) return null;
  if (shared)
    return (
      <div class="cred-saved">
        <p class="muted small">{t('adm.cred.save.shared', { name })}</p>
      </div>
    );

  const save = async () => {
    if (!value.trim() || busy) return;
    setBusy(true);
    setError(null);
    const got = await api.saveCredential({ name, type, host }, value);
    setBusy(false);
    if (!got.ok) {
      setError(failure(got.refusal, t));
      return;
    }
    // Nothing of it stays in the page.
    setValue('');
    setReplacing(false);
    onSaved(got.data);
  };
  const remove = async () => {
    setBusy(true);
    setError(null);
    const got = await api.removeCredential(name);
    setBusy(false);
    setRemoving(false);
    if (!got.ok) {
      setError(failure(got.refusal, t));
      return;
    }
    onRemoved(name);
  };
  const label = t('adm.cred.save.value', { name });

  return (
    <div class="cred-saved" data-region="saved-credential">
      {environment && <p class="muted small">{t('adm.cred.save.environmentWins')}</p>}
      {saved && !replacing ? (
        <div class="cred-actions">
          <Button
            size="sm"
            variant="outline"
            icon="edit"
            onClick={() => {
              setError(null);
              setReplacing(true);
            }}
          >
            {t('adm.cred.save.replace')}
          </Button>
          <Button size="sm" variant="outline" icon="trash" onClick={() => setRemoving(true)}>
            {t('adm.cred.save.remove')}
          </Button>
        </div>
      ) : (
        <form
          class="cred-save"
          autocomplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          {multiline ? (
            <div class="float-field is-mono">
              <div class="float-box">
                <textarea
                  id={id}
                  class="form-control"
                  data-secret
                  rows={4}
                  placeholder=" "
                  value={value}
                  autocomplete="off"
                  autocapitalize="off"
                  spellcheck={false}
                  onInput={(e) => setValue((e.target as HTMLTextAreaElement).value)}
                />
                <label for={id}>{label}</label>
              </div>
            </div>
          ) : (
            <TextField label={label} type="password" value={value} onInput={setValue} autoComplete="off" mono />
          )}
          <div class="cred-actions">
            <Button type="submit" variant="primary" icon="check" busy={busy} disabled={!value.trim()}>
              {t('adm.cred.save.save')}
            </Button>
            {replacing && (
              <Button
                variant="link"
                onClick={() => {
                  setValue('');
                  setError(null);
                  setReplacing(false);
                }}
              >
                {t('adm.cancel')}
              </Button>
            )}
          </div>
        </form>
      )}
      {error && <Alert tone="danger">{error}</Alert>}
      {removing && (
        <Confirm
          danger
          busy={busy}
          title={t('adm.cred.save.removeTitle', { name })}
          confirm={t('adm.cred.save.remove')}
          cancel={t('adm.cancel')}
          onCancel={() => setRemoving(false)}
          onConfirm={() => void remove()}
        >
          <p>{t('adm.cred.save.removeText')}</p>
        </Confirm>
      )}
    </div>
  );
}
