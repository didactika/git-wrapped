/** What the screens of several acts share. */
import type { Ctx } from '../../../shared/ctx';
import { t } from '../art/common';

/** The wayfinding strip that opens each screen: a line bullet with an arrow, and the name of the service. */
export const kick = (x: Ctx, key: string): string =>
  `<p class="tr-kick tr-in"><span class="tr-arrow" aria-hidden="true"></span><span>${t(x, key)}</span></p>`;

export const head = (text: string, i = 1): string => `<p class="tr-h tr-in" style="--i:${i}">${text}</p>`;

/** Size class of a figure by its number of characters. */
export const len = (s: string): string => (s.length > 11 ? 'xl' : s.length > 8 ? 'l' : s.length > 5 ? 'm' : 's');
