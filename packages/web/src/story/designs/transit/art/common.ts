/** Drawing helpers that several acts share. */
import type { Ctx } from '../../../shared/ctx';
import { esc } from '../../../shared/util';

/** A key of this design with a form of its own for exactly one. */
export const pl = (x: Ctx, key: string, n: number, vars: Record<string, string | number> = {}): string =>
  x.t(n === 1 ? `${key}1` : key, { n: x.n(n), ...vars });

export const t = (x: Ctx, key: string, vars?: Record<string, string | number>): string => esc(x.t(key, vars));

export const note = (text: string, i = 6, cls = ''): string =>
  `<p class="tr-note tr-in ${cls}" style="--i:${i}">${text}</p>`;

/** A drawing that keeps its ratio inside whatever room the screen leaves. */
export const fit = (ratio: number, cls: string, inner: string, attrs = ''): string =>
  `<div class="tr-fit"><div class="tr-box ${cls}" style="--r:${ratio.toFixed(4)}"${attrs}>${inner}</div></div>`;

export const pct = (v: number): string => `${v.toFixed(2)}%`;
