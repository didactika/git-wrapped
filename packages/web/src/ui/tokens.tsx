import { useId, useState } from 'preact/hooks';
import { addTokens, tokenBreak } from '../utils/tokens';
import { Icon } from './icons';

/**
 * A list of short texts that are typed and removed one by one: Enter adds, Backspace in the empty field removes the last one, and a
 * pasted list adds them all. Leaving the field adds what is still written. What is not valid stays in the field with the reason.
 */
export function TokenInput({
  label,
  values,
  onChange,
  placeholder,
  hint,
  removeLabel,
  validate,
  error,
  spaces = true,
  onText,
}: {
  error?: string | null;
  label: string;
  values: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  hint?: string;
  removeLabel: (v: string) => string;
  validate?: (v: string) => string | null;
  /** Off for values that may hold spaces. */ spaces?: boolean;
  /** What is written and not yet added. */ onText?: (text: string) => void;
}) {
  const id = useId();
  const [text, setText] = useState('');
  const [bad, setBad] = useState<string | null>(null);
  const write = (v: string, why: string | null = null) => {
    setText(v);
    setBad(why);
    onText?.(v);
  };
  const add = (raw: string) => {
    const next = addTokens(raw, values, spaces, validate);
    if (next.values.length > values.length) onChange(next.values);
    write(next.rejected.join(', '), next.reason);
  };
  const paste = (e: ClipboardEvent) => {
    const clip = e.clipboardData?.getData('text') ?? '';
    if (!tokenBreak(spaces).test(clip.trim())) return;
    e.preventDefault();
    const box = e.target as HTMLInputElement;
    add(`${text.slice(0, box.selectionStart ?? text.length)}${clip}${text.slice(box.selectionEnd ?? text.length)}`);
  };
  const problem = bad ?? error;
  return (
    <div class="field">
      <label class="form-label" for={id}>
        {label}
      </label>
      <div
        class="form-control"
        data-region="tokens"
        onClick={(e) => {
          if (e.target === e.currentTarget) document.getElementById(id)?.focus();
        }}
      >
        {values.map((v) => (
          <span key={v} class="badge badge-secondary">
            <code title={v}>{v}</code>
            <button
              type="button"
              class="btn btn-link btn-icon btn-sm"
              aria-label={removeLabel(v)}
              onClick={() => {
                onChange(values.filter((x) => x !== v));
                document.getElementById(id)?.focus();
              }}
            >
              <Icon name="close" size={12} />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={text}
          placeholder={values.length ? '' : placeholder}
          autocomplete="off"
          autocapitalize="off"
          spellcheck={false}
          enterkeyhint="enter"
          aria-describedby={problem || hint ? `${id}-h` : undefined}
          aria-invalid={problem ? true : undefined}
          onInput={(e) => {
            const v = (e.target as HTMLInputElement).value;
            if (v.endsWith(',')) add(v);
            else write(v);
          }}
          onPaste={paste}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              if (!e.isComposing) add(text);
            } else if (e.key === 'Backspace' && !text && values.length) onChange(values.slice(0, -1));
          }}
          onBlur={() => text.trim() && add(text)}
        />
      </div>
      {problem ? (
        <span id={`${id}-h`} class="form-error" role="alert">
          <Icon name="alert" size={14} />
          {problem}
        </span>
      ) : (
        hint && (
          <span id={`${id}-h`} class="form-hint">
            {hint}
          </span>
        )
      )}
    </div>
  );
}
