/** Drawings for this act. Interchange: platform and stops. */
import type { Ctx } from '../../../shared/ctx';
import { esc } from '../../../shared/util';
import { collaborators } from '../../../screens/parts';
import { pct, pl, t, fit } from './common';

/**
 * You in the middle of the fare zones, each person on a line of their own: the closer the collaboration, the shorter
 * the line and the fewer the stops, and the more trips the thicker.
 */
export function netMap(x: Ctx): string {
  const people = collaborators(x).sort((a, b) => b.closeness - a.closeness);
  const max = Math.max(1, ...people.map((p) => p.count));
  // Diagonals for the nearest, the sides for the farthest: the short lines never meet the labels of the long ones.
  const slots = [-130, -40, 140, 40, 180, 0];
  let art = [46, 33, 20].map((r) => `<circle class="zone" cx="50" cy="50" r="${r}"/>`).join('');
  let labels = '';
  people.forEach((p, i) => {
    const deg = slots[i]!;
    const a = (deg * Math.PI) / 180;
    const stops = i + 1;
    // The distance is the closeness itself: from inside the first zone for the closest to the edge of the last.
    const far = 17 + (1 - p.closeness) * 31;
    const ex = 50 + far * Math.cos(a);
    const ey = 50 + far * Math.sin(a);
    let ticks = '';
    for (let k = 1; k < stops; k++) {
      const f = 10 + ((far - 10) * k) / stops;
      ticks += `<circle class="mid" cx="${(50 + f * Math.cos(a)).toFixed(2)}" cy="${(50 + f * Math.sin(a)).toFixed(2)}" r="1.15"/>`;
    }
    const w = 1.2 + 3.4 * (p.count / max);
    art += `<g class="c${i + 1} tr-grow" style="--i:${i}"><path class="ln" style="stroke-width:${w.toFixed(2)}" d="M50 50L${ex.toFixed(2)} ${ey.toFixed(2)}"/>${ticks}<circle class="end" cx="${ex.toFixed(2)}" cy="${ey.toFixed(2)}" r="3"/></g>`;
    const left = Math.max(17, Math.min(83, ex));
    const below = deg > 0 && deg < 180;
    const top = below ? ey + 4.5 : ey - 4.5;
    labels +=
      `<div class="tr-at${below ? ' below' : ''}" style="left:${pct(left)};top:${pct(top)}">` +
      `<button type="button" class="tr-person c${i + 1} tr-in" style="--i:${i}" data-d="person:${esc(p.login)}" aria-label="${esc(`${p.login} · ${pl(x, 'tr.net.stops', stops)} · ${x.t('u.interactions', { n: p.count })}`)}">` +
      `<b title="${esc(p.login)}">${esc(p.login)}</b><span>${esc(pl(x, 'tr.net.stops', stops))}</span></button></div>`;
  });
  const me = `<circle class="hub" cx="50" cy="50" r="9"/><text x="50" y="50">${t(x, 's.net.me')}</text>`;
  return fit(
    1,
    'tr-netmap',
    `<svg viewBox="0 0 100 100" role="img" aria-label="${t(x, 's.net.alt')}">${art}${me}</svg>${labels}`,
    ' data-rove',
  );
}
