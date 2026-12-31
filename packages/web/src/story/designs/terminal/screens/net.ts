/** The net. */
import type { DesignModule } from '../../designs.types';
import { esc } from '../../../shared/util';
import { collaborators, viewFor } from '../../../screens/parts';
import { blocks } from '../art/glyphs';
import { mark, fitted, screen, head } from './common';

export const netScreens: Pick<DesignModule['screens'], 'reviews' | 'pipes' | 'net'> = {
  reviews: (x) => {
    const g = x.s['collab.reviewsGiven'] ?? 0;
    const r = x.s['collab.reviewsReceived'] ?? 0;
    const share = g + r ? Math.round((g / (g + r)) * 100) : 50;
    const title =
      g === r
        ? esc(x.t('tm.reviews.even'))
        : g > r
          ? `${esc(x.t('s.reviews.more1'))} ${mark(esc(x.t('s.reviews.more2')))}`
          : `${esc(x.t('s.reviews.less1'))} ${mark(esc(x.t('s.reviews.less2')))}`;
    const side = (cls: string, arrow: string, v: number, name: string, i: number) =>
      `<button type="button" class="tm-side ${cls} tm-in" style="--i:${i}" data-d="reviews" aria-label="${esc(`${x.n(v)} ${name}`)}"><span class="tm-arrow" aria-hidden="true">${arrow}</span><b style="${fitted(x.n(v), 30)}" data-count="${v}">${x.n(v)}</b><span>${esc(name)}</span></button>`;
    const first = x.s['collab.avgFirstReviewHours'];
    return screen(
      'reviews',
      head(x, 'git review --summary', title) +
        `<div class="tm-sides" data-rove>${side('out', '──▶', g, x.t('s.reviews.given'), 3)}${side('in', '◀──', r, x.t('s.reviews.received'), 4)}</div>` +
        `<div class="tm-tug tm-in" style="--i:5" aria-hidden="true"><i style="--w:${Math.max(3, Math.min(97, share))}"></i><span></span></div>` +
        (first !== null
          ? `<p class="tm-foot tm-in" style="--i:8">${esc(x.t('s.reviews.first'))} ${mark(esc(x.t('u.hours', { v: x.d(first) })))}</p>`
          : ''),
    );
  },
  pipes: (x) => {
    const pct = Math.round(x.s['delivery.successPct'] as number);
    const n = x.s['delivery.pipelines'] as number;
    const CELLS = 60;
    const bad = pct >= 100 ? 0 : Math.max(1, Math.round(((100 - pct) / 100) * CELLS));
    const failed = new Set(Array.from({ length: bad }, (_, k) => Math.floor(((k + 0.6) * CELLS) / bad)));
    const run = Array.from(
      { length: CELLS },
      (_, i) => `<i class="${failed.has(i) ? 'f' : 'p'}" style="--i:${i}">${failed.has(i) ? '✗' : '✓'}</i>`,
    ).join('');
    const total = x.t('s.pipes.total', { n });
    return screen(
      'pipes',
      head(x, 'ci status --year', esc(x.t('tm.pipes.h'))) +
        `<div class="tm-pct">${blocks(`${pct}%`)}<p class="tm-unit">${esc(x.t('s.pipes.say'))}</p></div>` +
        `<div class="tm-panel tm-run"><p class="tm-tab" aria-hidden="true">${esc(x.t('tm.pipes.tab'))}</p><div aria-hidden="true">${run}</div></div>` +
        `<div class="tm-facts tm-in" style="--i:8">${viewFor(x, 'pipes') ? `<button type="button" class="tm-more" data-d="pipes">[ ${esc(total)} ]</button>` : `<p>${esc(total)}</p>`}${x.s['delivery.fixed'] ? `<p>${esc(x.t('s.pipes.fixed', { n: x.s['delivery.fixed'] as number }))}</p>` : ''}</div>`,
    );
  },
  net: (x) => {
    const people = collaborators(x);
    const rows = people
      .map((p, i) => {
        const far = 1 - p.closeness;
        const signal = Math.max(1, Math.min(4, Math.round(p.closeness * 4)));
        return (
          `<li style="--i:${i};--far:${far.toFixed(3)};--near:${p.closeness.toFixed(3)}">` +
          `<span class="tm-wire" aria-hidden="true"><span><i></i></span></span><button type="button" class="tm-proc" data-d="person:${esc(p.login)}" aria-label="${esc(`${p.login} · ${x.t('u.interactions', { n: p.count })}`)}">` +
          `<span class="tm-sig s${signal}" aria-hidden="true"><i></i><i></i><i></i><i></i></span>` +
          `<b title="${esc(p.login)}">${esc(p.login)}</b><span>${esc(x.t('u.interactions', { n: p.count }))}</span></button></li>`
        );
      })
      .join('');
    return screen(
      'net',
      head(x, 'pstree --by-ping', esc(x.t('s.net.say'))) +
        `<div class="tm-procs"><p class="tm-me">${esc(x.t('s.net.me'))}<small>${esc(x.name)}</small></p><ul data-rove>${rows}</ul></div>` +
        `<p class="tm-foot tm-in" style="--i:8">${esc(x.t('tm.net.foot'))}</p>`,
    );
  },
};
