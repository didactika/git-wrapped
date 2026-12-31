/**
 * How a badge that chose its look is drawn, in every design: the design places it in the element where it puts its own badge
 * and keeps painting that place its way. A badge that chose nothing is left exactly as the design draws it.
 */
import { isBadgeShape, isImageUri, isRuleColor, type Look } from '@git-wrapped/core';
import { esc, icon } from '../../story/util';
import { RIBBON, TINTS, clipOf, pathOf, rimOf, SHAPE_POINTS } from './shapes';

/** An own image of the bundle, only if it has the one form an image is written with. */
export const imageOf = (images: Record<string, string> | undefined, id: string | undefined): string | null => {
  const uri = id && images && Object.hasOwn(images, id) ? images[id] : undefined;
  return isImageUri(uri) ? uri : null;
};

export interface Medal {
  /** Classes to add to the element of the badge. */
  cls: string;
  /** Attributes to add to it (with a leading space), or nothing. */
  attr: string;
  /** What goes inside it. */
  inner: string;
}

/** What a badge looks like, every part of it checked: the markup of a screen and the elements of a sheet are both made of this. */
export function medalParts(images: Record<string, string> | undefined, b: Look, o: { locked?: boolean } = {}) {
  const src = imageOf(images, b.image);
  // The colour tells the ones earned apart: one not earned stays grey.
  const tint = !o.locked && isRuleColor(b.color) ? TINTS[b.color] : null;
  const shape = isBadgeShape(b.shape) ? b.shape : src ? 'circle' as const : null;
  const cls = shape ? ` mdl mdl-${shape}${tint ? ' tint' : ''}${o.locked ? ' locked' : ''}` : tint ? ' tint' : '';
  /** The drawing of the shape, as the class and the outline of each path. */
  const paths: [string, string][] = !shape ? [] : [
    ...(shape === 'medal' ? [['mdl-ribbon', RIBBON.map(pathOf).join('')] as [string, string]] : []),
    ['mdl-body', pathOf(SHAPE_POINTS[shape])],
    ['mdl-rim', pathOf(rimOf(shape))],
  ];
  return { cls, tint, shape, src, paths, clip: shape ? clipOf(shape) : '' };
}

export function medal(images: Record<string, string> | undefined, b: Look & { icon: string }, o: { locked?: boolean; alt?: string } = {}): Medal {
  const { cls, tint, shape, src, paths, clip } = medalParts(images, b, o);
  const attr = tint ? ` style="--tint:${tint.fill};--on-tint:${tint.ink}"` : '';
  if (!shape) return { cls, attr, inner: icon(b.icon) };
  const body = `<svg class="mdl-shape" viewBox="-2 -2 104 104" aria-hidden="true">${paths.map(([c, d]) => `<path class="${c}" d="${d}"/>`).join('')}</svg>`;
  const content = src
    ? `<img class="mdl-img" src="${esc(src)}" alt="${esc(o.alt ?? '')}" style="clip-path:${clip}">`
    : icon(b.icon).replace('<svg ', '<svg class="mdl-icon" ');
  return { cls, attr, inner: body + content };
}
