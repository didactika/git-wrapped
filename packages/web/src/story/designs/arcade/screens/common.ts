/** What the screens of several acts share. */
import { breakParts, esc } from '../../../shared/util';
import { dayLabel } from '../../../screens/parts';
import type { Ctx } from '../../../shared/ctx';
import { px, sprite } from '../art/pixel';

/** The tag over a screen: where in the game it happens. */
export const tag = (text: string, art: readonly string[]): string =>
  `<p class="ar-tag fi">${sprite(art, 'ar-tagic')}<span>${esc(text)}</span></p>`;

export const say = (text: string, i = 1): string => (text ? `<p class="ar-say fi" style="--i:${i}">${text}</p>` : '');

export const big = (text: string | string[], cls = 'ar-big'): string => px(text, { cls: `${cls} ar-pop` });

export const chip = (text: string): string => `<span class="ar-chip">${esc(text)}</span>`;

export const note = (html: string, i = 7): string => `<p class="ar-note fi" style="--i:${i}">${html}</p>`;

/** A meter of `n` segments with `lit` of them on. */
export const meter = (lit: number, cls = '', n = 10): string =>
  `<span class="ar-meter ${cls}" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i${i < lit ? ' class="on"' : ''} style="--i:${i}"></i>`).join('')}</span>`;

export const share1 = (v: number, max: number, n: number): number =>
  v > 0 ? Math.max(1, Math.round((v / max) * n)) : 0;

export const dayName = (x: Ctx, day: string, v: number): string =>
  esc(`${dayLabel(x.locale, day)} · ${x.t('u.commits', { n: v })}`);

/** A long name that may break after a separator. */
export const breakable = (name: string): string => breakParts(name).map(esc).join('<wbr>');
