import type { Look } from '@git-wrapped/core';
import { medalParts } from '../../../features/badges/medal';
import { h, s } from '../../shared/sheet';
import { IC } from '../../shared/util';
import type { DetailView } from '../model';

/** The medal of the header of a view: the icon, in the shape and colour its rule chose. */
export function medalFor(v: DetailView): HTMLElement {
  const med = h('span', 'dt-medal');
  med.setAttribute('aria-hidden', 'true');
  // The drawing of an icon: a constant of the library, never data.
  const glyph = (cls = ''): SVGSVGElement => {
    const ic = s('svg', { viewBox: '0 0 24 24', ...(cls ? { class: cls } : {}) });
    ic.innerHTML = (Object.hasOwn(IC, v.icon ?? 'star') ? IC[v.icon ?? 'star'] : IC.star) ?? '';
    return ic;
  };
  const { image, locked, ...look } = v.look ?? {};
  const m = medalParts(
    image ? { own: image } : undefined,
    { ...(look as Look), image: image ? 'own' : undefined },
    { locked },
  );
  med.className += m.cls;
  if (m.tint) {
    med.style.setProperty('--tint', m.tint.fill);
    med.style.setProperty('--on-tint', m.tint.ink);
  }
  if (!m.shape) med.append(glyph());
  else {
    const shape = s('svg', { class: 'mdl-shape', viewBox: '-2 -2 104 104' });
    shape.append(...m.paths.map(([c, d]) => s('path', { class: c, d })));
    med.append(shape);
    if (m.src) {
      const img = h('img', 'mdl-img');
      img.src = m.src;
      img.alt = '';
      img.style.clipPath = m.clip;
      med.append(img);
    } else med.append(glyph('mdl-icon'));
  }
  return med;
}
