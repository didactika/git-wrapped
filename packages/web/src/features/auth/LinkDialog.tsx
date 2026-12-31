import { useEffect, useId, useRef, useState } from 'preact/hooks';
import type { TFn } from '@git-wrapped/core';
import { checkLink } from './personalLink';
import { Dialog } from '../../ui/Dialog';
import { Button } from '../../ui/kit';
import { Icon } from '../../ui/icons';

interface Props {
  t: TFn;
  onClose: () => void;
  onLink: (hash: string) => void;
}

/** «Sign in with a personal link»: says what the link is, lets the visitor paste it and checks it while they type. */
export function LinkDialog({ t, onClose, onLink }: Props) {
  const [value, setValue] = useState('');
  const [touched, setTouched] = useState(false);
  const [canPaste, setCanPaste] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const res = checkLink(value);
  const showErr = touched && (res.status === 'invalid' || res.status === 'partial');
  useEffect(() => {
    setCanPaste(typeof navigator !== 'undefined' && !!navigator.clipboard?.readText);
  }, []);
  // A little after the visitor stops typing, a wrong link is pointed out; an empty field is never an error until they try to send it.
  useEffect(() => {
    if (!value.trim() || touched) return;
    const h = window.setTimeout(() => setTouched(true), 700);
    return () => window.clearTimeout(h);
  }, [value, touched]);

  const submit = (e: Event) => {
    e.preventDefault();
    const r = checkLink(value);
    if (r.status === 'ok') onLink(r.hash);
    else {
      setTouched(true);
      input.current?.focus();
    }
  };
  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setValue(text.trim());
      setTouched(true);
      input.current?.focus();
    } catch {
      input.current?.focus();
    }
  };
  const msg = showErr ? (res.status === 'partial' ? t('login.link.partial') : t('login.link.bad')) : null;
  const ok = res.status === 'ok';

  return (
    <Dialog title={t('login.link.title')} closeLabel={t('ui.close')} onClose={onClose} tone={1}>
      <p class="dlg-lede">{t('login.link.explain')}</p>
      <form class="dlg-form" onSubmit={submit} noValidate>
        <div class={`link-field${msg ? ' is-invalid' : ok ? ' is-valid' : ''}`}>
          <label class="form-label" for={id}>
            {t('login.link.label')}
          </label>
          <div class="link-input">
            <Icon name="link" size={18} class="link-lead" />
            <input
              id={id}
              ref={input}
              class="form-control"
              type="text"
              inputMode="url"
              autocomplete="off"
              autocapitalize="off"
              spellcheck={false}
              autofocus
              placeholder="https://…/#u=…&k=…"
              value={value}
              aria-invalid={msg ? true : undefined}
              aria-describedby={`${id}-m`}
              onInput={(e) => setValue((e.target as HTMLInputElement).value)}
              onBlur={() => {
                if (value.trim()) setTouched(true);
              }}
              onPaste={() => setTouched(true)}
            />
            {canPaste && !value && (
              <button type="button" class="btn btn-sm btn-outline link-paste" onClick={paste}>
                <Icon name="paste" size={15} />
                {t('login.link.paste')}
              </button>
            )}
            {value && (
              <button
                type="button"
                class="btn btn-link btn-icon btn-sm link-clear"
                aria-label={t('ui.clear')}
                onClick={() => {
                  setValue('');
                  setTouched(false);
                  input.current?.focus();
                }}
              >
                <Icon name="close" size={15} />
              </button>
            )}
          </div>
          <span
            id={`${id}-m`}
            class={msg ? 'form-error' : ok ? 'form-ok' : 'form-hint'}
            role={msg ? 'alert' : 'status'}
          >
            {msg ? (
              <>
                <Icon name="alert" size={14} />
                {msg}
              </>
            ) : ok ? (
              <>
                <Icon name="check" size={14} />
                {t('login.link.ok')}
              </>
            ) : (
              <>{t('login.link.hint')}</>
            )}
          </span>
        </div>
        <div class="dlg-actions">
          <Button variant="link" onClick={onClose}>
            {t('login.link.cancel')}
          </Button>
          <Button variant="primary" type="submit" class="btn-end">
            {t('login.link.go')}
            <Icon name="arrow" size={16} />
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
