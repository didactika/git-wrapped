import { createHash } from 'node:crypto';
import { publicLogin } from '@git-wrapped/core';

export const hash = (...parts: (string | number | boolean | null)[]): string =>
  createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 32);

const DOMAIN = String.raw`(?:(?:[\p{L}\p{N}_-]+\.)+\p{L}{2,}|localhost(?![\p{L}\p{N}])|\[[0-9a-fA-F.:]+\])`;
// The local part starts where the word starts: without that condition, a long text without “@” would take quadratic time.
const LOCAL = String.raw`[^\s<>@()\[\],;:"]`;
const EMAIL = new RegExp(String.raw`(?<!${LOCAL})(${LOCAL}+)@${DOMAIN}`, 'gu');
const BRACKETED = /<([^\s<>@]+)@[^\s<>]+>/g;

/** No e-mail address is written: only the local part remains, as on the site. */
export const stripEmails = (s: string): string => publicLogin(s).replace(BRACKETED, '<$1>').replace(EMAIL, '$1');

/** No null characters (PostgreSQL rejects them) or lone surrogates (they are not UTF-8). */
const wellFormed = (s: string): string =>
  s.replace(/\u0000/g, '').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '\uFFFD');

/** Cuts by characters. What is cut carries a digest of the original so that two different texts do not become the same. */
function clip(s: string, max: number): string {
  if (s.length <= max) return s;
  const chars = Array.from(s);
  if (chars.length <= max) return s;
  return `${chars.slice(0, max - 9).join('')}~${hash(s).slice(0, 8)}`;
}

/** The only way a text of the data reaches the database. */
export const text = (s: unknown, max: number): string => clip(stripEmails(wellFormed(String(s ?? ''))), max);
