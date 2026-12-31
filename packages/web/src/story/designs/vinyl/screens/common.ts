/** What the screens of several acts share. */
import { breakParts, esc } from '../../../shared/util';
import { dayLabel, viewFor } from '../../../screens/parts';
import type { Ctx } from '../../../shared/ctx';

/** The label over a screen: which piece of the record it is. */
export const tag = (text: string): string =>
  `<p class="vn-tag fi"><i aria-hidden="true"></i><span>${esc(text)}</span></p>`;

export const say = (html: string, i = 1): string => `<h4 class="vn-say fi" style="--i:${i}">${html}</h4>`;

export const note = (html: string, i = 7): string => `<p class="vn-note fi" style="--i:${i}">${html}</p>`;

export const chip = (text: string): string => `<span class="vn-chip">${esc(text)}</span>`;

export const hi = (html: string): string => `<span class="vn-hi">${html}</span>`;

/** A long name that may break after a separator. */
export const breakable = (name: string): string => breakParts(name).map(esc).join('<wbr>');

/** A large figure in layered lettering; `--len` lets it shrink when it is long. */
export const figure = (text: string, cls = ''): string =>
  `<span class="vn-fig ${cls}" style="--len:${Math.max(3, [...text].length)}">${esc(text)}</span>`;

export const dayName = (x: Ctx, day: string, v: number): string =>
  esc(`${dayLabel(x.locale, day)} · ${x.t('u.commits', { n: v })}`);

/** A button when the detail exists, else the same piece without it. */
export const piece = (x: Ctx, key: string, cls: string, style: string, name: string, inner: string): string =>
  viewFor(x, key)
    ? `<button type="button" class="${cls}" style="${style}" data-d="${esc(key)}" aria-label="${esc(name)}">${inner}</button>`
    : `<div class="${cls}" style="${style}">${inner}</div>`;
