/** What the screens of several acts share. */
import type { Ctx } from '../../../shared/ctx';
import { breakParts, esc } from '../../../shared/util';
import { periodMonths } from '../../../screens/parts';

/** `key.one` for one, `key.other` for none or many, with the number written as the reader writes it. */
export const many = (x: Ctx, key: string, n: number): string =>
  x.t(`${key}.${n === 1 ? 'one' : 'other'}`, { n: x.n(n) });

export const kicker = (x: Ctx, key: string): string => `<p class="mz-k fi">${esc(x.t(key))}</p>`;

/** A headline set in lines that rise one after the other. */
export const headline = (lines: string[], cls = 'say'): string =>
  `<h3 class="${cls} mz-hl">${lines.map((l, i) => `<span class="rv" style="--i:${i}"><span>${l}</span></span>`).join('')}</h3>`;

export const em = (s: string): string => `<em>${s}</em>`;

export const note = (html: string, i = 6): string => `<p class="mz-note fi" style="--i:${i}">${html}</p>`;

/** A long name that may wrap after its separators, never in the middle of a word. */
export const soft = (s: string): string => breakParts(s).map(esc).join('<wbr>');

/** The months of the period with what each day of them holds. */
export function months(x: Ctx): { ym: string; days: { key: string; n: number }[]; total: number }[] {
  return periodMonths(x.b).map((ym) => {
    const [y, m] = ym.split('-').map(Number) as [number, number];
    const len = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const days = Array.from({ length: len }, (_, i) => {
      const key = `${ym}-${String(i + 1).padStart(2, '0')}`;
      return { key, n: x.s['calendar.days'][key] ?? 0 };
    });
    return { ym, days, total: days.reduce((t, d) => t + d.n, 0) };
  });
}
