/** The cover. */
import type { DesignModule } from '../../designs.types';
import type { Stats } from '@git-wrapped/core';
import { esc } from '../../../shared/util';
import { A, V, B, dd, dayLabel } from '../../../screens/parts';
import { tapVars } from '../../../screens';
import { figure, headline, upright, kicker, fact } from './common';

export const coverScreens: Pick<DesignModule['screens'], 'open' | 'biggest'> = {
  open: (x) => {
    const year = x.b.period.label;
    const lines = /^\d{4}$/.test(year) ? [year.slice(0, 2), year.slice(2)] : [year];
    return (
      A(`<p class="po-k">${esc(x.t('s.open.k', { name: x.name }))}</p>`) +
      V(
        `<span class="po-disc" aria-hidden="true"></span><span class="po-bar" aria-hidden="true"></span><div class="po-year">${lines.map((l, i) => `<span class="po-yl" style="--i:${i}">${figure(l, '', 'xMinYMid')}</span>`).join('')}</div>`,
      ) +
      B(
        `${headline(esc(x.t('po.open.title1')), esc(x.t('po.open.title2')))}<p class="po-foot" data-more><span class="on-tap">${esc(x.t('s.open.foot', tapVars(x)))}</span><span class="on-side">${esc(x.t('s.open.footSide'))}</span></p>`,
      )
    );
  },
  biggest: (x) => {
    const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
    return (
      V(`<div class="po-tower">${upright(`+${x.n(g.additions)}`)}</div>`) +
      A(`${kicker(x.t('po.biggest.k'))}${headline(esc(x.t('po.biggest.l1')), esc(x.t('po.biggest.l2')))}`) +
      B(
        `<button type="button" class="po-msg"${dd(x, 'commit:biggest')}><span class="po-msg-t">${esc(g.message)}</span><span class="po-msg-r" title="${esc(g.repo)}">${esc(g.repo)}</span></button>` +
          `<div class="po-facts">${fact(`+${x.n(g.additions)}`, esc(x.t('s.lines.added')))}${fact(`−${x.n(g.deletions)}`, esc(x.t('s.lines.deleted')))}${fact(x.n(g.files), esc(x.t('u.filesTouched')))}${fact(esc(dayLabel(x.locale, g.date)), esc(g.sha.slice(0, 8)))}</div>`,
      )
    );
  },
};
