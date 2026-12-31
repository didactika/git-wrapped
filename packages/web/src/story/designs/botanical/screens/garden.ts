/** The garden: neighbours, pollen and seed tray. */
import type { DesignModule } from '../../designs.types';
import { esc, rv } from '../../../shared/util';
import { A, V, B, dd, more } from '../../../screens/parts';
import { head, both } from './common';
import { gardenTall, gardenWide, reaching, tray } from '../art/garden';

export const gardenScreens: Pick<DesignModule['screens'], 'net' | 'reviews' | 'pipes'> = {
  net: (x) =>
    A(head(x, 'bo.net.k', x.t('bo.net.l1'), x.t('bo.net.l2'))) +
    V(`<div class="bo-gardens" data-rove>${both(gardenTall(x), gardenWide(x))}</div>`) +
    B(`<p class="bo-note fi" style="--i:9">${esc(x.t('bo.net.note'))}</p>`),
  reviews: (x) => {
    const g = x.s['collab.reviewsGiven'] ?? 0;
    const r = x.s['collab.reviewsReceived'] ?? 0;
    const kind = !g && !r ? 'none' : g > r ? 'more' : g < r ? 'less' : 'even';
    const open = dd(x, 'reviews');
    const tagName = open ? 'button' : 'div';
    const attrs = open ? ` type="button"${open}` : '';
    const cell = (v: number, key: string, cls: string) =>
      `<${tagName}${attrs} class="side ${cls}"><b class="huge" data-count="${v}">${x.n(v)}</b><span>${esc(x.t(key))}</span></${tagName}>`;
    const max = Math.max(1, g, r);
    return (
      A(head(x, 'bo.reviews.k', x.t(`bo.reviews.${kind}1`), x.t(`bo.reviews.${kind}2`))) +
      V(
        `<div class="bo-cross" data-rove><div class="arm give">${reaching(x, g, max, true)}${cell(g, 's.reviews.given', 'give')}</div><div class="arm take">${cell(r, 's.reviews.received', 'take')}${reaching(x, r, max, false)}</div></div>`,
      ) +
      B(
        x.s['collab.avgFirstReviewHours'] !== null
          ? `<p class="bo-notes fi" style="--i:8"><span>${esc(x.t('s.reviews.first'))} ${esc(x.t('u.hours', { v: x.d(x.s['collab.avgFirstReviewHours'] as number) }))}</span></p>`
          : '',
      )
    );
  },
  pipes: (x) => {
    const pct = x.s['delivery.successPct'] as number;
    const total = x.s['delivery.pipelines'] as number;
    const fixed = x.s['delivery.fixed'];
    const text = esc(x.t('s.pipes.total', { n: total }));
    const bounded = Math.max(0, Math.min(100, pct));
    const open = dd(x, 'pipes');
    const tagName = open ? 'button' : 'div';
    return (
      A(
        `<p class="bo-k fi"><span>${esc(x.t('bo.pipes.k'))}</span></p><div class="bo-count"><b class="huge" data-count="${Math.round(pct)}" data-suf=" %">${Math.round(pct)} %</b><h4 class="say bo-h">${rv(`<em>${esc(x.t('bo.pipes.say'))}</em>`, 1)}</h4></div>`,
      ) +
      V(
        `<${tagName}${open ? ` type="button" aria-label="${text}"${open}` : ''} class="bo-bed">${both(tray(x, bounded, 10), tray(x, bounded, 20))}</${tagName}>`,
      ) +
      B(
        `<p class="bo-notes fi" style="--i:8"><span>${text}</span>${fixed ? `<span>${esc(x.t('s.pipes.fixed', { n: fixed }))}</span>` : ''}</p>${more(x, 'pipes', 9)}`,
      )
    );
  },
};
