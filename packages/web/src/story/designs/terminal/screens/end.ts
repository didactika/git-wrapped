/** The end of the session. */
import type { DesignModule } from '../../designs.types';
import type { Stats } from '@git-wrapped/core';
import { esc } from '../../../shared/util';
import {
  badgeName,
  dayLabel,
  label,
  lockedBadges,
  monthName,
  periodMonths,
  traits,
  archetypeArt,
  badgeArt,
} from '../../../screens/parts';
import type { EarnedBadge, LockedBadge } from '@git-wrapped/core';
import { blocks } from '../art/glyphs';
import { screen, head, mark, cmd } from './common';

export const endScreens: Pick<DesignModule['screens'], 'growth' | 'badges' | 'print' | 'archetype' | 'share'> = {
  growth: (x) => {
    const g = x.s.growth as NonNullable<Stats['growth']>;
    const p1 = x.t(g.until ? 's.growth.p1' : 's.growth.h1');
    const p2 = x.t(g.until ? 's.growth.p2' : 's.growth.h2');
    const row = (
      id: string,
      name: string,
      a: number | null,
      b: number | null,
      unit: string,
      i: number,
      lowerBetter = false,
    ) => {
      if (a === null || b === null) return '';
      const max = Math.max(a, b, 1);
      const delta = a ? Math.round(((b - a) / a) * 100) : 0;
      const good = lowerBetter ? b <= a : b >= a;
      const same = a === b || (!!a && !delta);
      const change = same
        ? `= ${x.t('jx.same')}`
        : `${b > a ? '▲ +' : '▼ −'}${a ? `${x.n(Math.abs(delta))} %` : `${x.d(b)}${unit}`}`;
      const col = (part: string, v: number, k: number) =>
        `<span class="tm-half g${k}"><span class="tm-col2"><i style="--h:${Math.max(6, Math.round((v / max) * 100))};--i:${i * 2 + k}"></i></span><b>${x.d(v)}${esc(unit)}</b><small>${esc(part)}</small></span>`;
      return (
        `<li class="tm-in" style="--i:${i + 2}"><button type="button" data-d="growth:${id}" aria-label="${esc(`${name}: ${x.d(a)}${unit} → ${x.d(b)}${unit}`)}">` +
        `<span class="tm-name">${esc(name)}</span>${col(p1, a, 1)}${col(p2, b, 2)}<span class="tm-delta ${good ? 'up' : 'down'}">${esc(change)}</span></button></li>`
      );
    };
    return screen(
      'growth',
      head(x, 'diff first_half second_half', `${esc(x.t('s.growth.l1'))} ${mark(esc(x.t('s.growth.l2')))}`) +
        `<ul class="tm-cmp" data-rove>${row('commits', x.t('s.growth.commits'), g.first.commits, g.second.commits, '', 0)}` +
        `${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h', 1, true)}` +
        `${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '', 2)}</ul>` +
        (g.until
          ? `<p class="tm-foot tm-in" style="--i:8">${esc(x.t('s.growth.running', { date: dayLabel(x.locale, g.until) }))}</p>`
          : ''),
    );
  },
  badges: (x) => {
    const earned = x.b.profile.badges;
    const locked = lockedBadges(x);
    const tile = (e: EarnedBadge | LockedBadge, name: string, i: number, lock: boolean) => {
      const m = badgeArt(x, e, name, lock);
      return `<button type="button" class="tm-bd${lock ? ' lock' : ''}" style="--i:${i}" data-d="badge:${esc(e.id)}">${m.cls ? `<span class="tm-mark${m.cls}"${m.attr}>${m.inner}</span>` : m.inner}<span>${esc(name)}</span></button>`;
    };
    const total = earned.length + locked.length;
    const size = total <= 9 ? 's' : total <= 18 ? 'm' : total <= 28 ? 'l' : 'xl';
    const title = earned.length
      ? `${esc(x.t('s.badges.l1'))} ${mark(esc(x.t('s.badges.l2', { n: earned.length })))}`
      : esc(x.t('tm.badges.none'));
    return screen(
      'badges',
      head(x, 'ls -a ~/badges', title) +
        `<div class="tm-shelf" data-size="${size}" data-rove>${earned.map((e, i) => tile(e, label(x, 'badge.' + e.id, e.id), i, false)).join('')}${locked.map((e, i) => tile(e, badgeName(x, e), earned.length + i, true)).join('')}</div>` +
        `<p class="tm-foot tm-in" style="--i:9">${esc(locked.length ? x.t('s.badges.grey') : x.t('s.badges.all'))}</p>`,
    );
  },
  print: (x) => {
    const total = x.s['volume.commits'];
    const each = Math.max(1, Math.ceil(x.s['volume.monthly'].reduce((t, m) => t + m.commits, 0) / 1400));
    const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits]));
    const runs = periodMonths(x.b)
      .map((ym) => ({ ym, v: by.get(ym) ?? 0, cells: Math.ceil((by.get(ym) ?? 0) / each) }))
      .filter((r) => r.cells > 0);
    const cells = runs.reduce((t, r) => t + r.cells, 0);
    // Every commit of the year, in order, filling the sheet like a dump of memory; the tone changes with the month.
    const dump = (ratio: number, cls: string) => {
      const cols = Math.max(12, Math.ceil(Math.sqrt(cells * ratio)));
      const lines = Math.max(Math.ceil(cells / cols), Math.ceil(cols / ratio));
      let at = 0;
      const groups = runs
        .map((r, k) => {
          let squares = '';
          for (let i = 0; i < r.cells; i++, at++)
            squares += `<rect x="${at % cols}" y="${Math.floor(at / cols)}" width=".8" height=".8"/>`;
          return `<g class="m${k % 2}" style="--i:${k}" data-d="month:${r.ym}" aria-label="${esc(`${monthName(x.locale, r.ym)} · ${x.t('u.commits', { n: r.v })}`)}">${squares}</g>`;
        })
        .join('');
      return `<div class="${cls}" data-rove><svg viewBox="0 0 ${cols - 0.2} ${lines - 0.2}" preserveAspectRatio="xMidYMid meet" role="group" aria-label="${esc(x.t('tm.print.alt'))}">${groups}</svg></div>`;
    };
    const ends = runs.length
      ? `<p class="tm-span" aria-hidden="true"><span>▸ ${esc(monthName(x.locale, (runs[0] as { ym: string }).ym))}</span><span>${esc(monthName(x.locale, (runs[runs.length - 1] as { ym: string }).ym))} ◂</span></p>`
      : '';
    return screen(
      'print',
      head(x, 'lpr year.log', `${mark(esc(x.t('u.commits', { n: total })))} ${esc(x.t('tm.print.h'))}`) +
        `<div class="tm-sheet">${dump(0.95, 'tm-dump n')}${dump(2.6, 'tm-dump w')}</div>${ends}` +
        `<p class="tm-foot tm-in" style="--i:8">${esc(each === 1 ? x.t('tm.print.foot1') : x.t('tm.print.footN', { k: x.n(each) }))}</p>`,
    );
  },
  archetype: (x) => {
    const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>;
    const name = label(x, 'archetype.' + a.id, a.id);
    const mod = x.b.profile.modifier ? label(x, 'modifier.' + x.b.profile.modifier, x.b.profile.modifier) : '';
    const longest = Math.max(...name.split(/\s+/).map((w) => w.length));
    return screen(
      'arch',
      `<header class="tm-head">${cmd(x, 'whoami')}<p class="tm-you tm-in" style="--i:2">${esc(x.t('s.archetype.you'))}</p><h4 class="tm-whoname tm-in" style="--i:4;--len:${longest}">${esc(name)}</h4>${mod ? `<p class="tm-mod tm-in" style="--i:6">${esc(mod)}</p>` : ''}</header>` +
        `<div class="tm-portrait"><button type="button" class="fig" aria-label="${esc(name)}">${archetypeArt(x, name)}</button></div>` +
        `<div class="tm-traits" data-rove>${traits(x.s)
          .map(
            ([id, v], i) =>
              `<button type="button" class="tm-trait" data-d="trait:${esc(id)}"><span>${esc(x.t('trait.' + id))}</span><span class="tm-track"><i style="--w:${v};--i:${i}"></i></span><b>${v}</b></button>`,
          )
          .join('')}</div>`,
    );
  },
  share: (x) => {
    const a = x.b.profile.archetype;
    const name = a
      ? label(x, 'archetype.' + a.id, a.id) +
        (x.b.profile.modifier ? ' ' + label(x, 'modifier.' + x.b.profile.modifier, x.b.profile.modifier) : '')
      : '';
    const fact = (k: string, v: string, i: number) =>
      `<div class="tm-in" style="--i:${i}"><dt>${esc(k)}</dt><dd>${v}</dd></div>`;
    return screen(
      'share',
      head(x, 'exit', `${esc(x.t('s.share.l1'))} ${esc(x.t('s.share.l2'))}`) +
        `<div class="tm-card"><p class="tm-who">${esc(x.name)}</p>` +
        `<div class="tm-yr">${blocks(x.b.period.label)}</div><dl>${fact(x.t('s.share.commits'), x.n(x.s['volume.commits']), 3)}${fact(x.t('s.share.days'), x.n(x.s['volume.activeDays']), 4)}${name ? fact(x.t('s.share.arch'), esc(name), 5) : ''}</dl></div>` +
        `<p class="tm-foot tm-in" style="--i:8">${esc(x.t('tm.share.done'))}<i class="tm-cur"></i></p>`,
    );
  },
};
