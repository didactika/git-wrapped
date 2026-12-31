/** The company. */
import type { DesignModule } from '../../designs.types';
import { esc } from '../../../shared/util';
import { A, V, B, collaborators, more, viewFor } from '../../../screens/parts';
import { circle, f, fig, head, legend, line, note, polar, roman, svg, text } from '../art/kit';
import { spot } from '../art/common';
import { num } from './common';

export const companyScreens: Pick<DesignModule['screens'], 'net' | 'reviews'> = {
  net: (x) => {
    const people = collaborators(x);
    const cx = 60;
    const cy = 60;
    let radius = 12;
    let rings = '';
    let planets = '';
    people.forEach((p, i) => {
      // The nearer the closer, and never two orbits on top of each other.
      radius = Math.max(radius + (i ? 6.6 : 2), 17 + (1 - p.closeness) * 40);
      const rx = Math.min(radius, 56);
      const ry = rx;
      const a = ((-62 + i * 137.5) * Math.PI) / 180;
      const px = cx + rx * Math.cos(a);
      const py = cy + ry * Math.sin(a);
      const size = 3.6 + p.closeness * 2.6;
      rings += `<ellipse class="cos-ln cos-rise" style="--i:${i};stroke-width:${f(0.3 + p.closeness * 0.9)}" cx="${cx}" cy="${cy}" rx="${f(rx)}" ry="${f(ry)}"/>`;
      const body =
        circle(px, py, Math.max(size, 5), 'cos-hit') +
        circle(px, py, size, 'cos-knock') +
        circle(px, py, size, 'cos-ln bold') +
        text(px, py + 1.75, roman(i + 1), 'cos-rom');
      planets += `<g class="cos-pop" style="--i:${i + 2};transform-origin:${f(px)}px ${f(py)}px">${spot(x, `person:${p.login}`, `${p.login} · ${x.t('u.interactions', { n: p.count })}`, body)}</g>`;
    });
    let sun = circle(cx, cy, 7.4, 'cos-sun');
    for (let i = 0; i < 24; i++) {
      const [ax, ay] = polar(cx, cy, 8.4, i * 15);
      const [bx, by] = polar(cx, cy, i % 2 ? 10 : 11.6, i * 15);
      sun += line(ax, ay, bx, by, 'cos-ln hi');
    }
    sun += text(cx, cy + 1.6, x.t('s.net.me'), 'cos-me');
    const drawing = svg(
      '0 0 120 120',
      `${rings}${sun}<g data-rove>${planets}</g>`,
      '',
      ` role="group" aria-label="${esc(x.t('s.net.alt'))}"`,
    );
    return (
      A(head(x, 'net', esc(x.t(people.length ? 'cos.net.say' : 'cos.net.alone')))) +
      V(fig(drawing)) +
      B(
        `<div class="cos-side">${legend(
          people.map((p, i) => ({
            mark: roman(i + 1),
            name: p.login,
            value: x.n(p.count),
            ...(viewFor(x, `person:${p.login}`) ? { key: `person:${p.login}` } : {}),
          })),
          people.length < 2 || people.some((p) => p.login.length > 12) ? '' : 'two',
        )}${people.length ? note(esc(x.t('cos.net.note')), 9, 'small') : ''}</div>`,
      )
    );
  },
  reviews: (x) => {
    const g = x.s['collab.reviewsGiven'] ?? 0;
    const r = x.s['collab.reviewsReceived'] ?? 0;
    const max = Math.max(1, g, r);
    const R = (v: number) => 6 + Math.sqrt(v / max) * 13;
    // The barycentre sits nearer the heavier of the two.
    const m1 = g + max * 0.18;
    const m2 = r + max * 0.18;
    const D = 60;
    const d1 = (D * m2) / (m1 + m2);
    const d2 = D - d1;
    const bx = 60 - (d2 - d1) / 2;
    const cy = 40;
    const x1 = bx - d1;
    const x2 = bx + d2;
    const body = (px: number, v: number, cls: string) => {
      const size = R(v);
      let rays = '';
      for (let i = 0; i < 16; i++) {
        const [ax, ay] = polar(px, cy, size + 1.6, i * 22.5);
        const [ex, ey] = polar(px, cy, size + (i % 2 ? 4 : 6.4), i * 22.5);
        rays += line(ax, ay, ex, ey, `cos-ln ${cls === 'a' ? 'hi' : ''}`);
      }
      return `<g class="cos-pop" style="transform-origin:${f(px)}px ${cy}px;--i:${cls === 'a' ? 1 : 3}">${spot(x, 'reviews', `${x.n(v)} · ${x.t(cls === 'a' ? 's.reviews.given' : 's.reviews.received')}`, circle(px, cy, size + 6.4, 'cos-hit') + rays + (cls === 'a' ? circle(px, cy, size, 'cos-sun') + circle(px, cy, size, 'cos-ln bold') : circle(px, cy, size, 'cos-knock') + circle(px, cy, size, 'cos-ln bold') + circle(px, cy, size * 0.66, 'cos-ln') + circle(px, cy, size * 0.3, 'cos-dot')))}</g>`;
    };
    const orbits = `<ellipse class="cos-ln dash" cx="${f(bx)}" cy="${cy}" rx="${f(d1)}" ry="${f(d1 * 0.62)}"/><ellipse class="cos-ln dash" cx="${f(bx)}" cy="${cy}" rx="${f(d2)}" ry="${f(d2 * 0.62)}"/>`;
    const centre =
      line(bx - 3, cy, bx + 3, cy, 'cos-ln bold') +
      line(bx, cy - 3, bx, cy + 3, 'cos-ln bold') +
      circle(bx, cy, 1.6, 'cos-ln');
    const side = (v: number, key: string, mark: string) =>
      `<div><p class="v">${num(x, v)}</p><p class="n">${mark}<span>${esc(x.t(key))}</span></p></div>`;
    const hours = x.s['collab.avgFirstReviewHours'];
    return (
      A(head(x, 'reviews', esc(x.t(g === r ? 'cos.reviews.even' : g > r ? 'cos.reviews.more' : 'cos.reviews.less')))) +
      V(
        fig(
          svg(
            '0 0 120 80',
            `${orbits}${line(x1, cy, x2, cy, 'cos-ln faint')}${centre}${body(x1, g, 'a')}${body(x2, r, 'b')}`,
            '',
            ' role="group" aria-label="' + esc(x.t('slide.reviews')) + '"',
          ),
        ) +
          `<div class="cos-pans">${side(g, 's.reviews.given', svg('-6 -6 12 12', circle(0, 0, 4.6, 'cos-dot hi')))}${side(r, 's.reviews.received', svg('-6 -6 12 12', circle(0, 0, 4.2, 'cos-ln bold') + circle(0, 0, 1.6, 'cos-dot')))}</div>`,
      ) +
      B(
        `<div class="cos-side">${hours !== null && hours !== undefined ? note(`<i>${esc(x.t('cos.reviews.first'))}</i> <b>${esc(x.t('u.hours', { v: x.d(hours) }))}</b>`, 6, 'cos-mark') : ''}${more(x, 'reviews', 7)}</div>`,
      )
    );
  },
};
