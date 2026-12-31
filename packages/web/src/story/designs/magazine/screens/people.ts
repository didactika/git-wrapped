/** The people. */
import type { DesignModule } from '../../designs.types';
import { esc } from '../../../shared/util';
import { A, V, B, dd, collaborators } from '../../../screens/parts';
import { bust, envelope, postmark } from '../art/drawings';
import { kicker, headline, em, note } from './common';

/** Where each person sits in the group portrait, the closest first: front row beside you, then the second, then the back. */
const SEATS: [number, number, number][] = [
  [50, 168, 1.46],
  [152, 168, 1.46],
  [38, 112, 1.08],
  [163, 112, 1.08],
  [72, 80, 0.84],
  [130, 80, 0.84],
];

const initials = (name: string): string =>
  name
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(' ')
    .slice(0, 2)
    .map((w) => [...w][0] ?? '')
    .join('')
    .toUpperCase() || '?';

export const net: DesignModule['screens']['net'] = (x) => {
  const people = collaborators(x);
  const figure = (p: { login: string; count: number; closeness: number }, i: number) => {
    const [cx, y, base] = SEATS[i] as [number, number, number];
    const s = base * (0.84 + 0.2 * p.closeness);
    return (
      `<g transform="translate(${cx} ${y}) scale(${s.toFixed(2)})"><g class="mz-sit" style="--i:${i}" aria-hidden="true"${dd(x, 'person:' + p.login)}>${bust(initials(p.login), 'w-mint', Math.max(9, 13 / s))}` +
      `<circle class="num" cx="${i % 2 ? 11 : -11}" cy="-8" r="${Math.max(6, 7.4 / s).toFixed(1)}"/>` +
      `<text x="${i % 2 ? 11 : -11}" y="-8" font-size="${Math.max(8, 11 / s).toFixed(1)}">${i + 1}</text></g></g>`
    );
  };
  const back = people.map(figure).reverse().join('');
  const plate = `<svg class="mz-art mz-group" viewBox="0 0 200 172" role="img" aria-label="${esc(x.t('s.net.alt'))}">
    <path class="thin" d="M8 60h184M8 92h184"/>${back}<g transform="translate(101 170) scale(1.62)"><g class="mz-sit">${bust(initials(x.name), 'w-blue', 9)}</g></g><path class="bold" d="M2 170h196"/></svg>`;
  const caption = people
    .map(
      (p, i) =>
        `<li><button type="button" data-d="person:${esc(p.login)}" aria-label="${esc(`${p.login} · ${x.t('u.interactions', { n: p.count })}`)}"><sup>${i + 1}</sup><span class="ln" title="${esc(p.login)}">${esc(p.login)}</span><em>${x.n(p.count)}</em></button></li>`,
    )
    .join('');
  return (
    A(`${kicker(x, 'mz.net.k')}${headline([esc(x.t('mz.net.l1')), em(esc(x.t('mz.net.l2')))])}`) +
    V(plate) +
    B(
      `<p class="mz-caption fi" style="--i:5">${esc(x.t('mz.net.fig'))}</p><ol class="mz-who fi" style="--i:6" data-rove>${caption}</ol>`,
    )
  );
};

export const reviews: DesignModule['screens']['reviews'] = (x) => {
  const g = x.s['collab.reviewsGiven'] ?? 0;
  const r = x.s['collab.reviewsReceived'] ?? 0;
  const unit = Math.max(1, Math.ceil(Math.max(g, r) / 10));
  const pile = (v: number, wash: string, side: string, key: string) => {
    const n = v > 0 ? Math.ceil(v / unit) : 0;
    return `<div class="mz-tray ${side}"${dd(x, 'reviews')}><p><b data-count="${v}">${x.n(v)}</b><span>${esc(x.t(key))}</span></p><div class="mz-pile">${Array.from({ length: n }, (_, i) => `<span style="--i:${i}">${envelope(wash)}</span>`).join('')}</div></div>`;
  };
  const first = x.s['collab.avgFirstReviewHours'];
  return (
    A(
      `${kicker(x, 'mz.reviews.k')}${headline([esc(x.t(g >= r ? 's.reviews.more1' : 's.reviews.less1')), em(esc(x.t(g >= r ? 's.reviews.more2' : 's.reviews.less2')))])}`,
    ) +
    V(
      `<div class="mz-trays" data-rove>${pile(g, 'w-orange', 'given', 's.reviews.given')}${pile(r, 'w-mint', 'got', 's.reviews.received')}</div>`,
    ) +
    B(
      `${unit > 1 ? note(esc(x.t('mz.reviews.unit', { n: unit })), 5) : ''}${first !== null && first !== undefined ? `<div class="mz-mark fi" style="--i:6">${postmark()}<p>${esc(x.t('s.reviews.first'))} <b>${esc(x.t('u.hours', { v: x.d(first) }))}</b></p></div>` : ''}`,
    )
  );
};
