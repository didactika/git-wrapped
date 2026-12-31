import type { Stats } from '@git-wrapped/core';
import type { Ctx } from '../../shared/ctx';
import { keyOf, metrics, text, type DetailView } from '../model';

/** Value at which each trait reaches 100. */
const TRAIT_FULL: Record<string, number> = { consistency: 260, collaboration: 8, nocturnal: 50, scale: 250 };
export const traitValues = (s: Stats): [string, number, number][] => [
  ['consistency', Math.min(100, Math.round((s['volume.activeDays'] / 260) * 100)), s['volume.activeDays']],
  [
    'collaboration',
    Math.min(100, Math.round(((s['collab.network']?.length ?? 0) / 8) * 100)),
    s['collab.network']?.length ?? 0,
  ],
  ['nocturnal', Math.min(100, Math.round((s['rhythm.nightPct'] / 50) * 100)), s['rhythm.nightPct']],
  ['scale', Math.min(100, Math.round((s['code.avgLines'] / 250) * 100)), s['code.avgLines']],
];

export function traitView(x: Ctx, id: string): DetailView | null {
  const all = traitValues(x.s);
  const cur = all.find((v) => v[0] === id);
  if (!cur) return null;
  const full = TRAIT_FULL[id] as number;
  const decimals = id === 'nocturnal' || id === 'scale' ? 1 : 0;
  const suffix = id === 'nocturnal' ? ' %' : '';
  return {
    key: keyOf('trait', id),
    kicker: x.t('s.archetype.k'),
    title: x.t('trait.' + id),
    icon: 'spark',
    blocks: [
      metrics(
        { label: x.t('d.trait.raw.' + id), value: cur[2], decimals, suffix },
        ...(cur[2] === full ? [] : [{ label: x.t('d.trait.full'), value: full, suffix }]),
      ),
      text(x.t('d.trait.how.' + id)),
    ],
  };
}
