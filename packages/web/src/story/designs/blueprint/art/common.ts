/** Drawing helpers that several acts share. */
import type { Ctx } from '../../../shared/ctx';
import { periodMonths } from '../../../screens/parts';

export const commits = (x: Ctx, n: number) => x.t('u.commits', { n });

export const monthly = (x: Ctx) => {
  const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits]));
  return periodMonths(x.b).map((ym) => ({ ym, v: by.get(ym) ?? 0 }));
};
