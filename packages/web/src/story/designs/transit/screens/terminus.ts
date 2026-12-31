/** Terminus: tickets, the year as a line, stations, sign and card. */
import type { DesignModule } from '../../designs.types';
import type { Stats } from '@git-wrapped/core';
import { esc, hashStr, rng } from '../../../shared/util';
import {
  A,
  B,
  V,
  badgeName,
  badgeSize,
  dayLabel,
  label,
  lockedBadges,
  traits,
  archetypeArt,
  badgeArt,
} from '../../../screens/parts';
import type { EarnedBadge, LockedBadge } from '@git-wrapped/core';
import { t, pct, note, pl } from '../art/common';
import { kick, head, len } from './common';
import { spiral } from '../art/terminus';

export const terminusScreens: Pick<DesignModule['screens'], 'growth' | 'print' | 'badges' | 'archetype' | 'share'> = {
  growth: (x) => {
    const g = x.s.growth as NonNullable<Stats['growth']>;
    const k1 = g.until ? 's.growth.p1' : 's.growth.h1';
    const k2 = g.until ? 's.growth.p2' : 's.growth.h2';
    const row = (
      id: string,
      name: string,
      a: number | null,
      b: number | null,
      unit: string,
      lower: boolean,
      i: number,
    ) => {
      if (a === null || b === null) return '';
      const max = Math.max(a, b, 1);
      const delta = a ? Math.round(((b - a) / a) * 100) : 0;
      const good = lower ? b <= a : b >= a;
      const same = a === b || (!!a && !delta);
      const change = same
        ? x.t('jx.same')
        : `${b > a ? '+' : '−'}${a ? `${x.n(Math.abs(delta))} %` : `${x.d(b)}${unit}`}`;
      const half = (key: string, v: number, cls: string) =>
        `<span class="half ${cls}"><small>${t(x, key)}</small><b>${x.n(v)}${esc(unit)}</b><i style="width:${pct(Math.max(4, (v / max) * 100))}"></i></span>`;
      return (
        `<button type="button" class="tr-return tr-in" style="--i:${i}" data-d="growth:${id}" aria-label="${esc(name)}">` +
        `<span class="hd"><span>${esc(name)}</span><b class="${good ? 'up' : 'down'}">${esc(change)}</b></span><span class="halves">${half(k1, a, 'one')}${half(k2, b, 'two')}</span></button>`
      );
    };
    return (
      A(`${kick(x, 'tr.growth.k')}${head(t(x, 'tr.growth.say'))}`) +
      V(
        `<div class="tr-fit"><div class="tr-returns" data-rove>${row('commits', x.t('s.growth.commits'), g.first.commits, g.second.commits, '', false, 2)}` +
          `${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h', true, 3)}` +
          `${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '', false, 4)}</div></div>`,
      ) +
      B(g.until ? note(t(x, 's.growth.running', { date: dayLabel(x.locale, g.until) }), 8, 'tr-small') : '')
    );
  },
  print: (x) =>
    A(`${kick(x, 'tr.print.k')}${head(t(x, 'tr.print.say'))}`) + V(spiral(x)) + B(note(t(x, 'tr.print.foot'), 7)),
  badges: (x) => {
    const earned = x.b.profile.badges;
    const locked = lockedBadges(x);
    const n = earned.length + locked.length;
    const mark = (e: EarnedBadge | LockedBadge, name: string, lock: boolean) => {
      const m = badgeArt(x, e, name, lock);
      return `<span class="o${m.cls}"${m.attr}>${m.inner}</span>`;
    };
    const cells = [
      ...earned.map(
        (e, i) =>
          `<button type="button" class="tr-bg c${(i % 5) + 1} tr-pop" style="--i:${i}" data-d="badge:${esc(e.id)}">${mark(e, label(x, 'badge.' + e.id, e.id), false)}<span class="nm">${esc(label(x, 'badge.' + e.id, e.id))}</span></button>`,
      ),
      ...locked.map(
        (e, i) =>
          `<button type="button" class="tr-bg lock tr-pop" style="--i:${earned.length + i}" data-d="badge:${esc(e.id)}">${mark(e, badgeName(x, e), true)}<span class="nm">${esc(badgeName(x, e))}</span></button>`,
      ),
    ];
    return (
      A(`${kick(x, 'tr.badges.k')}${head(esc(pl(x, 'tr.badges.say', earned.length)))}`) +
      V(
        `<div class="tr-fit"><div class="tr-stations" data-size="${badgeSize(n)}"${n < 3 ? ` style="--cols:${n}"` : ''} data-rove>${cells.join('')}</div></div>`,
      ) +
      B(note(t(x, locked.length ? 'tr.badges.grey' : 's.badges.all'), 8, 'tr-small'))
    );
  },
  archetype: (x) => {
    const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>;
    const name = label(x, 'archetype.' + a.id, a.id);
    const mod = x.b.profile.modifier ? label(x, 'modifier.' + x.b.profile.modifier, x.b.profile.modifier) : '';
    const lines = traits(x.s)
      .map(
        ([id, v], i) =>
          `<button type="button" class="tr-trait c${i + 1} tr-in" style="--i:${i + 3}" data-d="trait:${esc(id)}">` +
          `<span>${t(x, 'trait.' + id)}</span><b>${v}</b><span class="rl" aria-hidden="true">` +
          `<i class="tr-wipe" style="--i:${i};width:${pct(v)}"></i>${Array.from({ length: 11 }, (_, k) => `<s${k * 10 <= v ? ' class="f"' : ''}></s>`).join('')}</span></button>`,
      )
      .join('');
    const longest = Math.max(...name.split(' ').map((w) => w.length));
    return (
      A(
        `${kick(x, 'tr.archetype.k')}<p class="tr-you tr-in" style="--i:1">${t(x, 'tr.archetype.you')}</p><p class="tr-arch ${longest > 13 ? 'xl' : longest > 9 ? 'l' : ''} tr-in" style="--i:2">${esc(name)}</p>${mod ? `<p class="tr-via tr-in" style="--i:3">${esc(mod)}</p>` : ''}`,
      ) +
      V(
        `<div class="tr-fit"><div class="tr-wayfind"><button type="button" class="fig tr-picto" aria-label="${esc(name)}">${archetypeArt(x, name)}</button><div class="tr-traits" data-rove>${lines}</div></div></div>`,
      )
    );
  },
  share: (x) => {
    const a = x.b.profile.archetype;
    const name = a
      ? label(x, 'archetype.' + a.id, a.id) +
        (x.b.profile.modifier ? ' ' + label(x, 'modifier.' + x.b.profile.modifier, x.b.profile.modifier) : '')
      : '';
    // The bars of the ticket are the months of the year: as wide as each was busy.
    const vals = x.s['volume.monthly'].map((m) => m.commits);
    const max = Math.max(1, ...vals);
    const r = rng(hashStr(x.b.person.id));
    const code = vals
      .map(
        (v) =>
          `<i style="flex-grow:${(1 + (v / max) * 4).toFixed(2)}"></i><s style="flex-grow:${(0.6 + r() * 0.8).toFixed(2)}"></s>`,
      )
      .join('');
    const commits = x.n(x.s['volume.commits']);
    const days = x.n(x.s['volume.activeDays']);
    return (
      A(`${kick(x, 'tr.share.k')}${head(t(x, 'tr.share.say'))}`) +
      V(
        `<div class="tr-fit"><div class="tr-travel tr-pop" style="--i:2"><p class="t1">` +
          `<b>${t(x, 'tr.share.card')}</b><span>${esc(x.b.period.label)}</span></p>` +
          `<p class="holder" title="${esc(x.name)}">${esc(x.name)}</p><div class="nums">` +
          `<div><b class="${len(commits)}">${commits}</b><span>${t(x, 's.share.commits')}</span></div>` +
          `<div><b class="${len(days)}">${days}</b><span>${t(x, 's.share.days')}</span></div></div>${name ? `<p class="kind">` + `<small>${t(x, 's.share.arch')}</small>` + `<b>${esc(name)}</b></p>` : ''}` +
          `<div class="bars" aria-hidden="true">${code}</div></div></div>`,
      )
    );
  },
};
