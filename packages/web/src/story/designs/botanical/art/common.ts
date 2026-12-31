/** Drawing helpers that several acts share. */
import type { Ctx } from '../../../shared/ctx';
import { esc } from '../../../shared/util';
import { monthName, periodMonths } from '../../../screens/parts';
import { f } from './flora';

export const commits = (x: Ctx, n: number) => x.t('u.commits', { n });

export const monthly = (x: Ctx) => {
  const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits]));
  return periodMonths(x.b).map((ym) => ({ ym, v: by.get(ym) ?? 0 }));
};

export const month = (x: Ctx, ym: string): string => esc(monthName(x.locale, ym).replace('.', ''));

/** A drawing of fixed proportions that fills what it is given, with its labels placed by the units of the drawing. */
export function plate(
  w: number,
  h: number,
  body: string,
  labels: string,
  cls: string,
  attrs = 'aria-hidden="true"',
): string {
  return `<div class="bo-fit ${cls}"><div class="bo-plate" style="--w:${w};--h:${h}"><svg viewBox="0 0 ${w} ${h}" ${attrs}>${body}</svg>${labels}</div></div>`;
}

export const spot = (w: number, h: number, px: number, py: number): string =>
  `left:${f((px / w) * 100)}%;top:${f((py / h) * 100)}%`;

/* ───── print: the whole period as one tree, a twig per day and a leaf per commit ───── */
export const TWIG_LEAVES = 14;
