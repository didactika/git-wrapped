/** The assembly. */
import type { DesignModule } from '../../designs.types';
import type { Stats } from '@git-wrapped/core';
import { esc, rv } from '../../../shared/util';
import { A, V, B, dd, dayLabel, viewFor } from '../../../screens/parts';
import { fx, sheet, title } from '../art/draw';
import { assembly, beam, vessel } from '../art/assembly';

export const assemblyScreens: Pick<DesignModule['screens'], 'net' | 'reviews' | 'pipes' | 'growth'> = {
  net: (x) =>
    A(`${sheet(x.t('bp.net.k'))}${title(x.t('bp.net.l1'), x.t('bp.net.l2'))}`) +
    V(assembly(x)) +
    B(`<p class="bp-foot fi" style="--i:9">${esc(x.t('bp.net.bolts'))}</p>`),
  reviews: (x) => {
    const g = x.s['collab.reviewsGiven'] ?? 0;
    const r = x.s['collab.reviewsReceived'] ?? 0;
    const gave = g >= r;
    const open = dd(x, 'reviews');
    const tag = open ? 'button' : 'div';
    const attrs = open ? ` type="button"${open}` : '';
    const load = (v: number, key: string) =>
      `<${tag}${attrs} class="ld"><b data-count="${v}">${x.n(v)}</b><span>${esc(x.t(key))}</span></${tag}>`;
    return (
      A(
        `${sheet(x.t('bp.reviews.k'))}${title(x.t(gave ? 's.reviews.more1' : 's.reviews.less1'), x.t(gave ? 's.reviews.more2' : 's.reviews.less2'))}`,
      ) +
      V(
        `<div class="bp-statics"><div class="loads" data-rove>${load(g, 's.reviews.given')}${load(r, 's.reviews.received')}</div>${beam(x, g, r)}</div>`,
      ) +
      B(
        x.s['collab.avgFirstReviewHours'] !== null
          ? `<p class="bp-notes fi" style="--i:8"><span>${esc(x.t('s.reviews.first'))} ${esc(x.t('u.hours', { v: x.d(x.s['collab.avgFirstReviewHours'] as number) }))}</span></p>`
          : '',
      )
    );
  },
  pipes: (x) => {
    const pct = x.s['delivery.successPct'] as number;
    const total = x.s['delivery.pipelines'] as number;
    const fixed = x.s['delivery.fixed'];
    const text = esc(x.t('s.pipes.total', { n: total }));
    return (
      A(
        `${sheet(x.t('bp.pipes.k'))}<p class="bp-reading"><b class="huge" data-count="${Math.round(pct)}" data-suf=" %">${Math.round(pct)} %</b></p><h4 class="say bp-h sm">${rv(esc(x.t('s.pipes.say')), 1)}</h4>`,
      ) +
      V(vessel(Math.max(0, Math.min(100, pct)))) +
      B(
        `<p class="bp-notes fi" style="--i:8">${viewFor(x, 'pipes') ? `<button type="button" class="dtl" data-d="pipes"><span>${text}</span></button>` : `<span>${text}</span>`}${fixed ? `<span>${esc(x.t('s.pipes.fixed', { n: fixed }))}</span>` : ''}</p>`,
      )
    );
  },
  growth: (x) => {
    const g = x.s.growth as NonNullable<Stats['growth']>;
    const half = (key: string) => esc(x.t(g.until ? `s.growth.p${key}` : `s.growth.h${key}`));
    const row = (id: string, name: string, a: number | null, b: number | null, unit: string, i: number) => {
      if (a === null || b === null) return '';
      const max = Math.max(a, b, 1);
      const delta = a ? Math.round(((b - a) / a) * 100) : 0;
      const same = a === b || (!!a && !delta);
      const change = same
        ? x.t('jx.same')
        : `${b > a ? '+' : '−'}${a ? `${x.n(Math.abs(delta))} %` : `${x.d(b)}${unit}`}`;
      return (
        `<li style="--i:${i}"><button type="button" class="rev-row" data-d="growth:${id}" aria-label="${esc(`${name} · ${change}`)}">` +
        `<span class="name">${esc(name)}</span><span class="delta">${same ? '' : `<i class="${b > a ? 'rise' : 'fall'}" aria-hidden="true"></i>`}${esc(change)}</span><span class="bar was"><em>A · ${half('1')}</em><span class="t">` +
        `<i style="--w:${fx((a / max) * 100)}%"></i></span><b>${x.n(a)}${esc(unit)}</b></span>` +
        `<span class="bar now"><em>B · ${half('2')}</em><span class="t"><i style="--w:${fx((b / max) * 100)}%"></i></span><b>${x.n(b)}${esc(unit)}</b></span></button></li>`
      );
    };
    return (
      A(`${sheet(x.t('bp.growth.k'))}${title(x.t('bp.growth.l1'), x.t('bp.growth.l2'))}`) +
      V(
        `<ul class="bp-revs" data-rove>${row('commits', x.t('s.growth.commits'), g.first.commits, g.second.commits, '', 0)}` +
          `${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h', 1)}` +
          `${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '', 2)}</ul>`,
      ) +
      B(
        g.until
          ? `<p class="bp-foot fi" style="--i:8">${esc(x.t('s.growth.running', { date: dayLabel(x.locale, g.until) }))}</p>`
          : '',
      )
    );
  },
};
