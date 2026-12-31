/**
 * The validation messages of the core. Each one has a stable code, takes parameters and has a text in every language of
 * `MESSAGE_LANGS`; whoever shows it (the command line, the administration) chooses the language.
 *
 * Zod only carries a string as the message of an issue, so the code and its parameters travel inside it (`msg`) and are read back
 * with `issueOf`. Nothing else should look inside that string.
 */
import type { ZodError } from 'zod';
import type { MessageParams } from './messages.types';
import { type MessageLang, type MessageCode, MESSAGES } from './dictionary';

/** The language of the messages for a language tag or a `LANG` value («es_ES.UTF-8»); English for any other. */
export const messageLang = (tag: string | undefined): MessageLang => (/^es($|[-_.@])/i.test(tag ?? '') ? 'es' : 'en');

/** The text of a code in a language. A parameter that starts with «@» is itself a code and is translated too. */
export interface ConfigIssue {
  path: string;
  code: MessageCode;
  params: MessageParams;
}

export function renderMessage(code: MessageCode, params: MessageParams = {}, lang: MessageLang = 'en'): string {
  return MESSAGES[code][lang].replace(/\{(\w+)\}/g, (_, name: string) => {
    const v = String(params[name] ?? `{${name}}`);
    return v.startsWith('@') && Object.hasOwn(MESSAGES, v.slice(1))
      ? renderMessage(v.slice(1) as MessageCode, {}, lang)
      : v;
  });
}

const MARK = '\u0001';

/** A code and its parameters as the message of a Zod issue. */
export const msg = (code: MessageCode, params?: MessageParams): string => MARK + JSON.stringify([code, params ?? {}]);

/** What `msg` put in a message; null when the message is not one of ours. */
export function readMessage(message: string): { code: MessageCode; params: MessageParams } | null {
  if (!message.startsWith(MARK)) return null;
  const [code, params] = JSON.parse(message.slice(MARK.length)) as [MessageCode, MessageParams];
  return { code, params };
}

/** An error of the core. Its message is the English text; `text` gives it in another language. */
export class CodedError extends Error {
  constructor(
    readonly code: MessageCode,
    readonly params: MessageParams = {},
  ) {
    super(renderMessage(code, params));
  }
  text(lang: MessageLang): string {
    return renderMessage(this.code, this.params, lang);
  }
}

export class ConfigError extends Error {
  constructor(readonly issues: ConfigIssue[]) {
    super(formatIssues(issues, 'en'));
  }
  text(lang: MessageLang): string {
    return formatIssues(this.issues, lang);
  }
}

function formatIssues(issues: readonly ConfigIssue[], lang: MessageLang): string {
  const lines = issues.map(
    (i) => `  - ${i.path || renderMessage('config.root', {}, lang)}: ${renderMessage(i.code, i.params, lang)}`,
  );
  return [renderMessage('config.invalid', {}, lang), ...lines].join('\n');
}

type ZodIssue = ZodError['issues'][number];

/** The code of a Zod issue: the one of `msg` when the schema set it, and otherwise the one of the kind of check that failed. */
export function issueOf(i: ZodIssue): ConfigIssue {
  const path = i.path.map(String).join('.');
  const own = readMessage(i.message);
  if (own) return { path, ...own };
  const is = (code: MessageCode, params: MessageParams = {}): ConfigIssue => ({ path, code, params });
  switch (i.code) {
    case 'invalid_type': {
      // The input is only present when the check ran with `reportInput`; it is never put in a message.
      if ('input' in i && i.input === undefined) return is('required');
      const known = ['string', 'number', 'boolean', 'array', 'object'];
      return i.expected === 'int'
        ? is('integer')
        : is(
            known.includes(i.expected)
              ? (`type.${i.expected}` as MessageCode)
              : i.expected === 'record'
                ? 'type.object'
                : 'type.other',
          );
    }
    case 'too_small': {
      const min = Number(i.minimum);
      if (i.origin === 'string') return min <= 1 ? is('empty') : is('tooShort', { min });
      return i.origin === 'array' ? is('tooFew', { min }) : is('tooSmall', { min });
    }
    case 'too_big': {
      const max = Number(i.maximum);
      return i.origin === 'string'
        ? is('tooLong', { max })
        : i.origin === 'array'
          ? is('tooMany', { max })
          : is('tooBig', { max });
    }
    case 'invalid_value':
      return is('oneOf', { values: i.values.map(String).join(', ') });
    case 'unrecognized_keys':
      return is('unknownKeys', { keys: i.keys.join(', ') });
    default:
      return is('invalid');
  }
}
