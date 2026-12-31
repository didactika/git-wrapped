import { extractLinkHash } from '../../app/route';

export type LinkCheck =
  | { status: 'empty' }
  | { status: 'ok'; hash: string }
  | { status: 'partial' }
  | { status: 'invalid' };

/** Looks at what the visitor typed or pasted and says what it is: a personal link, one that was cut off, something else, or nothing. */
export function checkLink(input: string): LinkCheck {
  const text = input.trim();
  if (!text) return { status: 'empty' };
  const hash = extractLinkHash(text);
  if (hash) return { status: 'ok', hash };
  // The start of a link, or its end without the key: worth a more precise message than «that is not a link».
  if (/(?:^|[#?&\s])u=[^&\s]+/.test(text) || /#u=/.test(text) || /(?:^|[#?&\s])k=[^&\s]+/.test(text)) return { status: 'partial' };
  return { status: 'invalid' };
}
