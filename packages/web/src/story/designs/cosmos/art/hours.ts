/** Drawings for this act. The hours: the arc of the sun and the moon. */
import { esc } from '../../../shared/util';
import type { Ctx } from '../../../shared/ctx';
import { circle, f, line, polar, star, svg, text } from './kit';
import { spot } from './common';

/** The diurnal arc: hours on the path of a sun that rises at six and sets at eighteen; below the horizon, the night. */
export function sunPath(x: Ctx): string {
  const h = x.s['rhythm.hours'];
  const max = Math.max(1, ...h);
  const peak = x.s['rhythm.peakHour'];
  const W = 120;
  const Y = 56;
  const X = (hour: number) => 6 + (hour * 108) / 24;
  const path = (hour: number) => Y - 42 * Math.sin(((hour - 6) * Math.PI) / 12);
  let night = '';
  for (let k = -46; k < W; k += 3.2) {
    const a = Math.max(0, 6 - k);
    const b = Math.min(46, 114 - k);
    if (b > a) night += `M${f(k + a)} ${f(Y + a)}L${f(k + b)} ${f(Y + b)}`;
  }
  let arc = '';
  for (let k = 0; k <= 96; k++) arc += `${k ? 'L' : 'M'}${f(X(k / 4))} ${f(path(k / 4))}`;
  let stars = '';
  let marks = '';
  h.forEach((v, i) => {
    const px = X(i + 0.5);
    const py = path(i + 0.5);
    if (v <= 0) {
      stars += circle(px, py, 0.7, 'cos-knock');
      return;
    }
    const r = 1 + Math.sqrt(v / max) * 2.2;
    const body =
      circle(px, py, 3.4, 'cos-hit') +
      (i === peak
        ? circle(px, py, 4.8, 'cos-ln hi') + star(px, py, 4.4, 'cos-dot hi', 8, 0.45)
        : circle(px, py, r, 'cos-dot knocked'));
    stars += `<g class="cos-pop" style="--i:${i};transform-origin:${f(px)}px ${f(py)}px">${spot(x, `hour:${i}`, `${String(i).padStart(2, '0')}:00 · ${x.t('u.commits', { n: v })}`, body)}</g>`;
  });
  [0, 6, 12, 18, 24].forEach((t) => {
    marks +=
      line(X(t), Y - 2, X(t), Y + 2, 'cos-ln bold') +
      text(
        X(t) + (t === 6 ? 5 : t === 18 ? -5 : 0),
        t === 12 || t === 0 || t === 24 ? Y - 4 : Y + 7,
        `${String(t).padStart(2, '0')}`,
        'cos-num',
      );
  });
  for (let t = 0; t <= 24; t++) marks += line(X(t), Y - 0.9, X(t), Y + 0.9, 'cos-tick');
  const peakY = path(peak + 0.5);
  const above = peakY < Y;
  const tag =
    (h[peak] ?? 0) > 0
      ? text(Math.max(14, Math.min(106, X(peak + 0.5))), above ? peakY - 10 : peakY + 13, `${peak}:00`, 'cos-peak')
      : '';
  return svg(
    '0 0 120 112',
    `<path class="cos-tick night" d="${night}"/>${line(3, Y, 117, Y, 'cos-ln bold')}${marks}<path class="cos-ln dash" d="${arc}"/><g data-rove>${stars}</g>${tag}`,
    '',
    ` role="group" aria-label="${esc(x.t('slide.clock'))}"`,
  );
}

/** A moon waxing with the night owl: its lit part is that share, and the sun behind it shows the rest. */
export function phase(pct: number): string {
  const c = 60;
  const r = 33;
  const p = Math.max(0.03, Math.min(1, pct / 100));
  // The terminator: an ellipse whose half width goes from +r (new) to -r (full).
  const w = r * (1 - 2 * p);
  const lit = `M${c} ${c - r}A${r} ${r} 0 0 1 ${c} ${c + r}A${f(Math.abs(w))} ${r} 0 0 ${w > 0 ? 0 : 1} ${c} ${c - r}Z`;
  const suns = Math.max(8, Math.round((1 - p) * 40));
  let rays = '';
  for (let i = 0; i < 72; i++) {
    const long = Math.floor(((i + 1) * suns) / 72) > Math.floor((i * suns) / 72);
    const [ax, ay] = polar(c, c, r + 4, i * 5);
    const [bx, by] = polar(c, c, long ? r + (i % 2 ? 11 : 18) : r + 6, i * 5);
    rays += line(ax, ay, bx, by, long ? 'cos-ln hi' : 'cos-ln faint');
  }
  let hatch = '';
  for (let k = -r; k <= r; k += 2.6) {
    const half = Math.sqrt(Math.max(0, r * r - k * k));
    hatch += `M${f(c - half)} ${f(c + k)}H${f(c + half)}`;
  }
  const craters = [
    [68, 42, 5],
    [74, 66, 3.4],
    [58, 76, 4.4],
    [62, 56, 2.2],
    [49, 45, 3],
    [79, 52, 2],
    [44, 68, 2.4],
  ]
    .map(
      ([a, b, s]) =>
        circle(a!, b!, s!, 'cos-crater') +
        `<path class="cos-crater shade" d="M${f(a! - s!)} ${f(b!)}A${f(s!)} ${f(s!)} 0 0 0 ${f(a!)} ${f(b! + s!)}"/>`,
    )
    .join('');
  return svg(
    '0 0 120 120',
    `<g class="cos-turn" style="--d:120s">${rays}</g>${circle(c, c, r, 'cos-knock')}<path class="cos-tick" d="${hatch}"/><g class="cos-wax"><path class="cos-moon" d="${lit}"/>${craters}</g>${circle(c, c, r, 'cos-ln bold')}`,
    'cos-phase',
  );
}
