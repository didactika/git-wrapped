/** The sprout: climbing plant, trunk, stems and roots. */
import type { DesignModule } from '../../designs.types';
import type { Stats } from '@git-wrapped/core';
import { esc, rv } from '../../../shared/util';
import { A, V, B, more, dayLabel } from '../../../screens/parts';
import { corner, head, card, plural } from './common';
import { yearPlant, trunkCut, stems, shootAndRoot } from '../art/sprout';

export const sproutScreens: Pick<DesignModule['screens'], 'open' | 'growth' | 'commits' | 'lines'> = {
  open: (x) =>
    corner(x.b.person.id + 'o1', 'fern', 'bl') +
    corner(x.b.person.id + 'o2', 'lance', 'tr') +
    A(head(x, 'bo.open.k', x.t('bo.open.l1'), x.t('bo.open.l2'))) +
    V(yearPlant(x)) +
    B(
      `${card([
        [x.t('bo.open.by'), esc(x.name), 'wide'],
        [x.t('bo.open.period'), esc(x.b.period.label)],
        [x.t('bo.open.key'), esc(x.t('bo.open.keyV'))],
      ])}<p class="foot bo-note fi" data-more style="--i:8">${esc(x.t('s.open.foot', { Tap: x.t(x.touch ? 'ui.tapCap' : 'ui.clickCap') }))}</p>`,
    ),
  growth: (x) => {
    const g = x.s.growth as NonNullable<Stats['growth']>;
    const half = (k: string) => x.t(g.until ? `s.growth.p${k}` : `s.growth.h${k}`);
    const row = (id: string, name: string, a: number | null, b: number | null, unit: string, i: number) => {
      if (a === null || b === null) return '';
      const delta = a ? Math.round(((b - a) / a) * 100) : 0;
      const same = a === b || (!!a && !delta);
      const change = same
        ? x.t('jx.same')
        : `${b > a ? '+' : '−'}${a ? `${x.n(Math.abs(delta))} %` : `${x.d(b)}${unit}`}`;
      return (
        `<li class="fi" style="--i:${i + 3}"><button type="button" data-d="growth:${id}" aria-label="${esc(`${name} · ${half('1')}: ${x.d(a)}${unit} · ${half('2')}: ${x.d(b)}${unit} · ${change}`)}">` +
        `<span class="name">${esc(name)}</span><span class="v1">${x.d(a)}${unit}</span><i aria-hidden="true">→</i>` +
        `<span class="v2">${x.d(b)}${unit}</span><span class="delta">${esc(change)}</span></button></li>`
      );
    };
    return (
      A(head(x, 'bo.growth.k', x.t('bo.growth.l1'), x.t('bo.growth.l2'))) +
      V(trunkCut(x, g)) +
      B(
        `<p class="bo-key fi" style="--i:2"><span class="in">` +
          `<i aria-hidden="true"></i>${esc(x.t('bo.growth.in'))}: ${esc(half('1'))}</span>` +
          `<span class="out"><i aria-hidden="true"></i>${esc(x.t('bo.growth.out'))}: ${esc(half('2'))}</span></p>` +
          `<ul class="bo-slips" data-rove>${row('commits', x.t('s.growth.commits'), g.first.commits, g.second.commits, '', 0)}` +
          `${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h', 1)}` +
          `${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '', 2)}</ul>${g.until ? `<p class="bo-note fi" style="--i:8">${esc(x.t('s.growth.running', { date: dayLabel(x.locale, g.until) }))}</p>` : ''}`,
      )
    );
  },
  commits: (x) => {
    const n = x.s['volume.commits'];
    return (
      A(
        `<p class="bo-k fi"><span>${esc(x.t('bo.commits.k'))}</span></p><div class="bo-count" data-replay><b class="huge" data-count="${n}">${x.n(n)}</b><h4 class="say bo-h">${rv(esc(x.t(plural(n, 'bo.commits.unit'))), 0)}${rv(`<em>${esc(x.t(plural(n, 'bo.commits.say')))}</em>`, 1)}</h4></div>`,
      ) +
      V(`<div class="bo-row" data-rove>${stems(x)}</div>`) +
      B(
        `<p class="bo-notes fi" style="--i:8">${x.s['volume.perDay'] > 0 ? `<span>${esc(x.t('s.commits.perDay', { v: x.d(x.s['volume.perDay']) }))}</span>` : ''}<span>${esc(x.t('s.commits.repos', { n: x.s['volume.repos'] }))}</span></p>${more(x, 'commits', 9)}`,
      )
    );
  },
  lines: (x) => {
    const a = x.s['volume.additions'];
    const d = x.s['volume.deletions'];
    const net = x.s['volume.net'];
    return (
      A(
        `${head(x, 'bo.lines.k', x.t('bo.lines.l1'), x.t('bo.lines.l2'))}<p class="bo-fig add fi" style="--i:2"><b class="huge" data-count="${a}" data-pre="+">+${x.n(a)}</b><span>${esc(x.t('s.lines.added'))}</span></p>`,
      ) +
      V(shootAndRoot(x)) +
      B(
        `<p class="bo-fig del fi" style="--i:4"><b class="huge" data-count="${d}" data-pre="−">−${x.n(d)}</b><span>${esc(x.t('s.lines.deleted'))}</span></p><p class="bo-net fi" style="--i:5">` +
          `<span>${esc(x.t('bo.lines.net'))}</span> <b>${net >= 0 ? '+' : '−'}${x.n(Math.abs(net))}</b></p>${more(x, 'lines', 7)}`,
      )
    );
  },
};
