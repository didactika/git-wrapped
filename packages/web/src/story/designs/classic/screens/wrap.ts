/** The wrap-up. */
import type { DesignModule } from '../../designs.types';
import type { Stats } from '@git-wrapped/core';
import { esc, rv } from '../../../shared/util';
import { A, V, B, hl, traits, badgeCells, badgeSize, dayLabel, label, archetypeArt } from '../../../screens/parts';

export const wrapScreens: Pick<DesignModule['screens'], 'growth' | 'archetype' | 'badges' | 'print' | 'share'> = {
  growth: (x) => {
    const g = x.s.growth as NonNullable<Stats['growth']>;
    const row = (id: string, label: string, a: number | null, b: number | null, unit: string, lowerBetter = false) => {
      if (a === null || b === null) return '';
      const max = Math.max(a, b, 1);
      const delta = a ? Math.round(((b - a) / a) * 100) : 0;
      const good = lowerBetter ? delta <= 0 : delta >= 0;
      return (
        `<li><button type="button" class="grb" data-d="growth:${id}" aria-label="${esc(label)}">` +
        `<span class="gh"><span class="gp">${esc(label)}</span>` +
        `<b style="${good ? '' : 'color:var(--bad)'}">${delta === 0 ? esc(x.t('jx.same')) : `${delta > 0 ? '+' : '−'}${x.n(Math.abs(delta))} %`}</b></span>` +
        `<span class="r"><span>${esc(x.t(g.until ? 's.growth.p1' : 's.growth.h1'))}</span>` +
        `<span class="t"><i style="--w:${Math.round((a / max) * 100)}%;--c:color-mix(in srgb,var(--fgc) 45%,transparent);--i:0"></i></span>` +
        `<span>${x.n(a)}${esc(unit)}</span></span><span class="r"><span>${esc(x.t(g.until ? 's.growth.p2' : 's.growth.h2'))}</span>` +
        `<span class="t"><i style="--w:${Math.round((b / max) * 100)}%;--c:var(--hi);--i:1"></i></span>` +
        `<span>${x.n(b)}${esc(unit)}</span></span></button></li>`
      );
    };
    return (
      A(
        `<p class="k fi">${esc(x.t('s.growth.k'))}</p><p class="say">${rv(esc(x.t('s.growth.l1')), 0)}${rv(esc(x.t('s.growth.l2')), 1)}</p>`,
      ) +
      V(
        `<ul class="gr" data-rove>${row('commits', x.t('s.growth.commits'), g.first.commits, g.second.commits, '')}` +
          `${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h', true)}` +
          `${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '')}</ul>`,
      ) +
      B(
        g.until
          ? `<p class="foot fi" style="--i:8">${esc(x.t('s.growth.running', { date: dayLabel(x.locale, g.until) }))}</p>`
          : '',
      )
    );
  },
  archetype: (x) => {
    const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>;
    return (
      A(
        `<p class="k fi">${esc(x.t('s.archetype.k'))}</p><p class="say">${rv(esc(x.t('s.archetype.you')), 0)}</p>` +
          `<p class="arch">${rv(esc(label(x, 'archetype.' + a.id, a.id)), 1)}</p>${x.b.profile.modifier ? `<p class="say" style="margin-top:1cqw;color:var(--hi)">${rv(esc(label(x, 'modifier.' + x.b.profile.modifier, x.b.profile.modifier)), 2)}</p>` : ''}`,
      ) +
      V(
        `<button type="button" class="fig" aria-label="${esc(label(x, 'archetype.' + a.id, a.id))}">${archetypeArt(x, label(x, 'archetype.' + a.id, a.id))}</button><div class="traits" data-rove>${traits(
          x.s,
        )
          .map(
            (tr, i) =>
              `<button type="button" class="trait" data-d="trait:${tr[0]}"><span>${esc(x.t('trait.' + tr[0]))}</span><b>${tr[1]}</b><span class="t"><i style="--w:${tr[1]}%;--i:${i}"></i></span></button>`,
          )
          .join('')}</div>`,
      )
    );
  },
  badges: (x) => {
    const { earned, locked, cells } = badgeCells(x);
    return (
      A(
        `<p class="k fi">${esc(x.t('s.badges.k'))}</p><p class="say">${rv(esc(x.t('s.badges.l1')), 0)}${rv(esc(x.t('s.badges.l2', { n: earned })), 1)}</p>`,
      ) +
      V(`<div class="badges" data-rove data-size="${badgeSize(cells.length)}">${cells.join('')}</div>`) +
      B(`<p class="foot fi" style="--i:9">${esc(locked ? x.t('s.badges.grey') : x.t('s.badges.all'))}</p>`)
    );
  },
  print: (x) =>
    A(
      `<p class="k fi">${esc(x.t('s.print.k'))}</p><p class="say">${rv(esc(x.t('s.print.l1', { n: x.n(x.s['volume.commits']) })), 0)}${rv(esc(x.t('s.print.l2')), 1)}</p>`,
    ) +
    V(`<canvas class="print" data-drag aria-label="${esc(x.t('s.print.alt'))}"></canvas>`) +
    B(`<p class="foot fi" style="--i:7">${esc(x.t('s.print.foot'))}</p>`),
  share: (x) => {
    const a = x.b.profile.archetype;
    const name = a
      ? label(x, 'archetype.' + a.id, a.id) +
        (x.b.profile.modifier ? ' ' + label(x, 'modifier.' + x.b.profile.modifier, x.b.profile.modifier) : '')
      : '';
    return (
      `<canvas class="conf" aria-hidden="true"></canvas>` +
      A(
        `<p class="k fi">${esc(x.t('s.share.k'))}</p><p class="h2">${rv(esc(x.t('s.share.l1')), 0)}${rv(hl(esc(x.t('s.share.l2'))), 1)}</p>`,
      ) +
      V(
        `<div class="cards"><div class="sc sc1"><small>${esc(x.t('s.share.commits'))}</small>` +
          `<b>${x.n(x.s['volume.commits'])}</b></div><div class="sc sc2">` +
          `<small>${esc(x.t('s.share.days'))}</small><b>${x.n(x.s['volume.activeDays'])}</b></div>${name ? `<div class="sc sc3">` + `<small>${esc(x.t('s.share.arch'))}</small>` + `<b>${esc(name)}</b></div>` : ''}</div>`,
      )
    );
  },
};
