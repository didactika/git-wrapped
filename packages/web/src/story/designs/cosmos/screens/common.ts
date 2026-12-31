/** What the screens of several acts share. */
import type { Ctx } from '../../../ctx';

export const num = (x: Ctx, v: number, cls = '', pre = ''): string =>
  `<span class="${cls}" data-count="${v}" data-pre="${pre}">${pre}${x.n(v)}</span>`;
