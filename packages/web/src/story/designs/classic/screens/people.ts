/** The people. */
import type { DesignModule } from '../../designs.types';
import { esc, rv } from '../../../shared/util';
import { A, V, B, hl, dd, netHtml } from '../../../screens/parts';

export const peopleScreens: Pick<DesignModule['screens'], 'net' | 'reviews'> = {
  net: (x) => {
    const n = x.s['collab.network'] ?? [];
    const names = n
      .slice(0, 2)
      .map((v) => hl(esc(v.login)))
      .join(` ${esc(x.t('u.and'))} `);
    return (
      A(`<p class="k fi">${esc(x.t('s.net.k'))}</p><p class="say">${rv(esc(x.t('s.net.say')), 0)}</p>`) +
      V(netHtml(x)) +
      B(`<p class="foot fi" style="--i:8">${esc(x.t('s.net.closest'))} ${names}</p>`)
    );
  },
  reviews: (x) => {
    const g = x.s['collab.reviewsGiven'] ?? 0;
    const r = x.s['collab.reviewsReceived'] ?? 0;
    const more = g >= r;
    return (
      A(
        `<p class="k fi">${esc(x.t('s.reviews.k'))}</p><p class="say">${rv(esc(x.t(more ? 's.reviews.more1' : 's.reviews.less1')), 0)}${rv(esc(x.t(more ? 's.reviews.more2' : 's.reviews.less2')), 1)}</p>`,
      ) +
      V(
        `<div class="venn" data-rove><div class="c c1" style="--i:0"${dd(x, 'reviews')}>` +
          `<div><b data-count="${g}">${x.n(g)}</b><span>${esc(x.t('s.reviews.given'))}</span></div></div><div class="c c2" style="--i:1"${dd(x, 'reviews')}><div><b data-count="${r}">${x.n(r)}</b><span>${esc(x.t('s.reviews.received'))}</span></div></div></div>`,
      ) +
      B(
        x.s['collab.avgFirstReviewHours'] !== null
          ? `<p class="foot fi" style="--i:8">${esc(x.t('s.reviews.first'))} ${hl(esc(x.t('u.hours', { v: x.d(x.s['collab.avgFirstReviewHours'] as number) })))}</p>`
          : '',
      )
    );
  },
};
