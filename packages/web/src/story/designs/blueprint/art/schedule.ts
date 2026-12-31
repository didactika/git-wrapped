/** Drawings for this act. The work programme. */
import type { Ctx } from '../../../shared/ctx';
import { esc } from '../../../shared/util';
import { fx, hatch } from './draw';

/** A section of a building under the path of the sun: the sun (or the moon) stands where the hours lean, and can be dragged
 * along it (the player turns it about 100,100 of a 200 x 118 box). */
export function sunPath(x: Ctx, angle: number): string {
  const at = (a: number, r: number) =>
    `${fx(100 + r * Math.sin((a * Math.PI) / 180))} ${fx(100 - r * Math.cos((a * Math.PI) / 180))}`;
  let marks = '';
  for (let a = -90; a <= 90; a += 30) marks += `M${at(a, 80)}L${at(a, 88)}`;
  const orb =
    angle > 0
      ? '<circle class="disc" cx="100" cy="16" r="11"/><path class="moon full" d="M102 8.500a8 8 0 1 0 5 13a6.500 6.500 0 0 1-5-13z"/>'
      : '<circle class="disc" cx="100" cy="16" r="11"/><circle class="moon" cx="100" cy="16" r="4"/><path class="moon" d="M100 7.500v2M100 22.500v2M91.500 16h2M106.500 16h2M94 10l1.500 1.500M104.500 20.500l1.500 1.500M106 10l-1.500 1.500M95.500 20.500l-1.500 1.500"/>';
  // Walls and slabs are cut, so hatched; what lies beyond is drawn thin.
  const cutParts = 'M66 100V60H71V100ZM129 100V60H134V100ZM71 78H112V81H71ZM62 60L100 38 138 60V64L100 43 62 64Z';
  return (
    `<svg class="gauge bp-sun" data-drag viewBox="0 0 200 118" role="img" aria-label="${esc(x.t('s.chrono.alt'))}">` +
    `<defs>${hatch('bp-sunwall', 3)}</defs><path class="path" d="M${at(-90, 84)}A84 84 0 0 1 ${at(90, 84)}"/>` +
    `<path class="thin" d="${marks}"/><path class="ground" d="M4 100H196"/><path class="thin" d="M14 106l6-6M30 106l6-6M46 106l6-6M148 106l6-6M164 106l6-6M180 106l6-6"/>` +
    `<path class="cutfill" d="${cutParts}"/><path fill="url(#bp-sunwall)" d="${cutParts}"/>` +
    `<path class="thin" d="M112 81L129 100M116 81v4.500h4v4.500h4v4.500h4V100M76 63h13v11H76zM82.500 63v11M106 68h14v10M84 100V86h11v14"/>` +
    `<rect class="lamp${angle > 0 ? ' lit' : ''}" x="76" y="63" width="13" height="11"/>` +
    `<g class="needle" data-angle="${angle}" style="--a:${angle}deg">${orb}</g><text x="4" y="115">${esc(x.t('s.chrono.endLark').toUpperCase())}</text><text x="196" y="115" text-anchor="end">${esc(x.t('s.chrono.endOwl').toUpperCase())}</text></svg>`
  );
}
