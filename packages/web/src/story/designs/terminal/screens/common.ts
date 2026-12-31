/** What the screens of several acts share. */
import { esc } from '../../../shared/util';
import { viewFor } from '../../../screens/parts';
import { type Ctx } from '../../../screens';

export const screen = (name: string, body: string): string => `<div class="tm tm-${name}">${body}</div>`;

/** A command being typed at the prompt: it names the screen for whoever reads consoles; the headline says it for everybody. */
export const cmd = (x: Ctx, text: string): string =>
  `<p class="tm-cmd" aria-hidden="true"><b>~/${esc(x.b.period.label)} $</b> <span class="tm-type" style="--n:${text.length}"><span>${esc(text)}</span></span><i class="tm-cur"></i></p>`;

export const head = (x: Ctx, command: string, title: string): string =>
  `<header class="tm-head">${cmd(x, command)}<h4 class="tm-h tm-in" style="--i:1">${title}</h4></header>`;

export const mark = (s: string): string => `<em>${s}</em>`;

export const more = (x: Ctx, key: string, i: number): string =>
  viewFor(x, key)
    ? `<button type="button" class="tm-more tm-in" style="--i:${i}" data-more data-d="${esc(key)}">[ ${esc(x.t('d.more'))} ]</button>`
    : '';

/** Font size, in hundredths of the box, that lets a text of this length take one line of a monospaced face. */
export const fitted = (s: string, max: number): string =>
  `--fit:${Math.min(max, 162 / Math.max(1, [...s].length)).toFixed(2)}`;
