/** Drawing helpers that several acts share. */
import { esc } from '../../../shared/util';
import { dd } from '../../../screens/parts';
import type { Ctx } from '../../../shared/ctx';

export const total = (list: number[]): number => list.reduce((t, v) => t + v, 0);

/** A pressable group of a chart: its own hit area, a name for those who do not see it. */
export const spot = (x: Ctx, key: string, name: string, content: string): string => {
  const at = dd(x, key);
  return at ? `<g class="cos-spot"${at} aria-label="${esc(name)}">${content}</g>` : `<g>${content}</g>`;
};
