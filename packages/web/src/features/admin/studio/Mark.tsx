import { isRuleColor, type RuleColor } from '@git-wrapped/core';
import { imageOf, medal } from '../../badges/medal';
import { TINTS } from '../../badges/shapes';
import { figureSvg } from '../../../story/shared/figures';
import type { RuleDraft } from './rules';
import { markup } from '../../../ui/markup';

/** A badge or an archetype drawn as the story draws it, outside of any design: what the list and the editor's samples show. */
export function Mark({
  d,
  images,
  locked,
}: {
  d: RuleDraft;
  images: Record<string, string> | undefined;
  locked?: boolean;
}) {
  const image = String(d.extra?.image ?? '');
  if (d.kind === 'badge') {
    const color = d.extra?.color as RuleColor | undefined;
    const shape = d.extra?.shape as never;
    // A badge that chose no shape gets the one of each design: here it is shown on the first design's hexagon.
    const m = medal(
      images,
      {
        icon: d.icon,
        shape: shape ?? (imageOf(images, image) ? undefined : 'hexagon'),
        color: isRuleColor(color) ? color : undefined,
        image,
      },
      { locked },
    );
    return (
      <span class="art-host rule-mark" aria-hidden="true" data-rarity={d.rarity === 'auto' ? undefined : d.rarity}>
        <span class={`hx${m.cls}`} {...styleOf(m.attr)}>
          {markup(m.inner)}
        </span>
      </span>
    );
  }
  const src = imageOf(images, image);
  const tint = isRuleColor(d.color) ? TINTS[d.color] : TINTS.blue;
  return src ? (
    <span class="rule-mark" aria-hidden="true">
      <img class="mark-picture" src={src} alt="" />
    </span>
  ) : (
    <span
      class="rule-mark mark-figure"
      aria-hidden="true"
      style={{ '--tint': tint.fill, '--on-tint': tint.ink } as never}
    >
      {markup(figureSvg(d.id, d.emblem))}
    </span>
  );
}
const styleOf = (attr: string): { style?: string } => {
  const m = /style="([^"]*)"/.exec(attr);
  return m ? { style: m[1] } : {};
};
