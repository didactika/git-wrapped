/** Signed. */
import type { DesignModule } from '../../designs.types';
import type { Stats } from '@git-wrapped/core';
import { esc } from '../../../shared/util';
import {
  A,
  V,
  B,
  traits,
  badgeCells,
  badgeSize,
  dayLabel,
  label,
  periodMonths,
  archetypeArt,
} from '../../../screens/parts';
import type { Ctx } from '../../../shared/ctx';
import { f2, kicker, headline, block, figure } from './common';

const archetypeName = (x: Ctx): string => {
  const a = x.b.profile.archetype;
  return a ? label(x, 'archetype.' + a.id, a.id) : '';
};

export const signedScreens: Pick<DesignModule['screens'], 'growth' | 'print' | 'badges' | 'archetype' | 'share'> = {
  growth: (x) => {
    const g = x.s.growth as NonNullable<Stats['growth']>;
    const row = (id: string, name: string, a: number | null, b: number | null, unit: string, lowerBetter = false) => {
      if (a === null || b === null) return '';
      const max = Math.max(a, b, 1);
      const delta = a ? Math.round(((b - a) / a) * 100) : 0;
      const same = a === b || (!!a && !delta);
      const change = same
        ? x.t('jx.same')
        : `${b > a ? '+' : '−'}${a ? `${x.n(Math.abs(delta))} %` : `${x.d(b)}${unit}`}`;
      const y = (v: number) => f2(100 - Math.max(6, (v / max) * 100));
      const up = !same && (lowerBetter ? b < a : b > a);
      return (
        `<li><button type="button" class="po-grow${up ? ' po-better' : ''}" data-d="growth:${id}" aria-label="${esc(`${name} · ${x.n(a)}${unit} → ${x.n(b)}${unit} · ${change}`)}">` +
        `<span class="po-gh"><span>${esc(name)}</span><b>${esc(change)}</b></span><span class="po-gv po-ga"><b>${x.n(a)}${esc(unit)}</b><small>${esc(x.t(g.until ? 's.growth.p1' : 's.growth.h1'))}</small></span>` +
        `<svg class="po-wedge" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 ${y(a)}L100 ${y(b)}V100H0Z"/></svg>` +
        `<span class="po-gv po-gb"><b>${x.n(b)}${esc(unit)}</b><small>${esc(x.t(g.until ? 's.growth.p2' : 's.growth.h2'))}</small></span></button></li>`
      );
    };
    return (
      A(`${kicker(x.t('s.growth.k'))}${headline(esc(x.t('po.growth.l1')), esc(x.t('po.growth.l2')))}`) +
      V(
        `<ul class="po-growth" data-rove>${row('commits', x.t('s.growth.commits'), g.first.commits, g.second.commits, '')}` +
          `${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h', true)}` +
          `${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '')}</ul>`,
      ) +
      B(g.until ? `<p class="po-foot">${esc(x.t('s.growth.running', { date: dayLabel(x.locale, g.until) }))}</p>` : '')
    );
  },
  print: (x) => {
    const days = x.s['calendar.days'];
    const months = periodMonths(x.b);
    const max = Math.max(1, ...Object.values(days));
    const pitch = 78 / Math.max(1, months.length);
    let rings = '';
    months.forEach((ym, m) => {
      const r = 20 + m * pitch;
      rings += `<circle class="po-guide" r="${f2(r)}"/>`;
      for (let day = 1; day <= 31; day++) {
        const key = `${ym}-${String(day).padStart(2, '0')}`;
        const c = days[key] ?? 0;
        if (c <= 0) continue;
        const weight = Math.sqrt(c / max);
        rings += `<path class="po-b po-t${weight > 0.72 ? 3 : weight > 0.45 ? 2 : 1}" style="--i:${m}" d="${block(r, r + pitch * (0.3 + 0.62 * weight), (day - 1) / 31, (day - 0.12) / 31)}" role="button" aria-label="${esc(`${dayLabel(x.locale, key)} · ${x.t('u.commits', { n: c })}`)}" data-d="day:${key}"/>`;
      }
    });
    return (
      A(`${kicker(x.t('s.print.k'))}${headline(esc(x.t('po.print.l1')), esc(x.t('po.print.l2')))}`) +
      V(
        `<svg class="po-rings" viewBox="-100 -100 200 200" role="group" aria-label="${esc(x.t('po.print.alt'))}" data-rove>${rings}</svg>`,
      ) +
      B(`<p class="po-foot">${esc(x.t('po.print.foot'))}</p>`)
    );
  },
  badges: (x) => {
    const { earned, locked, cells } = badgeCells(x);
    return (
      A(`${kicker(x.t('s.badges.k'))}${headline(esc(x.t('po.badges.l1')), esc(x.t('po.badges.l2')))}`) +
      V(`<div class="po-stamps" data-rove data-size="${badgeSize(cells.length)}">${cells.join('')}</div>`) +
      B(
        `<p class="po-foot"><b>${esc(x.t(earned === 1 ? 'po.badges.count.one' : 'po.badges.count.many', { n: earned }))}.</b> <span>${esc(locked ? x.t('s.badges.grey') : x.t('s.badges.all'))}</span></p>`,
      )
    );
  },
  archetype: (x) => {
    const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>;
    const name = archetypeName(x);
    const mod = x.b.profile.modifier;
    const rows = traits(x.s)
      .map(([id, v], i) => {
        const units = Array.from(
          { length: 10 },
          (_, k) => `<i${k < Math.round(v / 10) ? ' class="on-u"' : ''}></i>`,
        ).join('');
        return `<button type="button" class="po-trait" style="--i:${i}" data-d="trait:${id}"><span>${esc(x.t('trait.' + id))}</span><span class="po-units" aria-hidden="true">${units}</span><b>${v}</b></button>`;
      })
      .join('');
    return (
      A(
        `${kicker(x.t('po.archetype.k'))}<h4 class="po-h po-arch h2">${esc(name)}</h4>${mod ? `<p class="po-mod">${esc(label(x, 'modifier.' + mod, mod))}</p>` : ''}`,
      ) +
      V(
        `<div class="po-seal"><button type="button" class="fig po-emblem" aria-label="${esc(name)}">${archetypeArt(x, name)}</button></div>`,
      ) +
      B(`<div class="po-traits" data-rove>${rows}</div>`)
    );
  },
  share: (x) => {
    const name = archetypeName(x);
    const mod = x.b.profile.modifier;
    const full = name + (name && mod ? ' ' + label(x, 'modifier.' + mod, mod) : '');
    return (
      A(`<p class="po-k">${esc(`${x.name} · ${x.b.period.label}`)}</p>${headline(esc(x.t('po.share.l1')))}`) +
      V(
        `<div class="po-wall"><div class="po-w po-w1" style="--i:0">${figure(x.n(x.s['volume.commits']))}<span>${esc(x.t('s.share.commits'))}</span></div>` +
          `<div class="po-w po-w2" style="--i:1">${figure(x.n(x.s['volume.activeDays']))}<span>${esc(x.t('s.share.days'))}</span></div>` +
          `<div class="po-w po-w3" style="--i:2" aria-hidden="true"><i></i></div>` +
          (full
            ? `<div class="po-w po-w4" style="--i:3"><b>${esc(full)}</b><span>${esc(x.t('s.share.arch'))}</span></div>`
            : '') +
          '</div>',
      )
    );
  },
};
