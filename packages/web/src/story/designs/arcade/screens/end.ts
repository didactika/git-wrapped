/** The end: level up, trophies, island, character and table of the best. */
import type { Stats } from '@git-wrapped/core';
import { figureName } from '../../../shared/figures';
import { imageOf } from '../../../../features/badges/medal';
import { esc, hashStr } from '../../../shared/util';
import { A, V, B, traits, lockedBadges, badgeName, addDays, dayLabel, label, badgeArt } from '../../../screens/parts';
import type { EarnedBadge, LockedBadge } from '@git-wrapped/core';
import type { Ctx } from '../../../shared/ctx';
import { px, sprite, cells } from '../art/pixel';
import { at, ground, scene, seeded, BUSH, COIN, CROWN, FLAG, HERO, ITEMS, LOCK, STAR, TREE, TROPHY } from '../art';
import { tag, say, note, dayName, big, meter } from './common';

/** Level up: the two halves of the year, stat by stat. */
export function growth(x: Ctx): string {
  const g = x.s.growth as NonNullable<Stats['growth']>;
  const row = (id: string, name: string, a: number | null, b: number | null, unit: string, lower = false) => {
    if (a === null || b === null) return '';
    const delta = a ? Math.round(((b - a) / a) * 100) : 0;
    const good = lower ? b <= a : b >= a;
    const same = a === b || (!!a && !delta);
    // From nothing there is no percentage: the difference itself is shown.
    const change = same
      ? x.t('jx.same')
      : `${b > a ? '+' : '−'}${a ? `${x.n(Math.abs(delta))} %` : `${x.d(b)}${unit}`}`;
    const half = (key: string, v: number, cls: string) =>
      `<span class="ar-half ${cls}"><span class="ar-stv">${px(x.d(v), { cls: 'ar-statpx' })}${unit ? `<em>${esc(unit.trim())}</em>` : ''}</span><span>${esc(x.t(key))}</span></span>`;
    return (
      `<li><button type="button" class="ar-stat" data-d="growth:${id}"><span class="ar-stath">` +
      `<span>${esc(name)}</span><b class="${same ? 'same' : `${b > a ? 'rise' : 'fall'}${good ? '' : ' worse'}`}">${esc(change)}</b></span><span class="ar-evo">${half(g.until ? 's.growth.p1' : 's.growth.h1', a, 'was')}` +
      `<span class="ar-arrow" aria-hidden="true"></span>${half(g.until ? 's.growth.p2' : 's.growth.h2', b, 'is')}</span></button></li>`
    );
  };
  return (
    A(`${tag(x.t('s.growth.k'), STAR)}${say(esc(`${x.t('s.growth.l1')} ${x.t('s.growth.l2')}`), 0)}`) +
    V(
      `<ul class="ar-stats" data-rove>${row('commits', x.t('s.growth.commits'), g.first.commits, g.second.commits, '')}` +
        `${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h', true)}` +
        `${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '')}</ul>`,
    ) +
    B(g.until ? note(esc(x.t('s.growth.running', { date: dayLabel(x.locale, g.until) })), 8) : '')
  );
}

/** The trophy shelf: every badge in its slot, the ones still to win in grey. */
export function badges(x: Ctx): string {
  const earned = x.b.profile.badges;
  const locked = lockedBadges(x);
  const all = earned.length + locked.length;
  const size = all <= 8 ? 's' : all <= 15 ? 'm' : all <= 24 ? 'l' : 'xl';
  const cell = (e: EarnedBadge | LockedBadge, name: string, lock: boolean, i: number) => {
    const m = badgeArt(x, e, name, lock);
    return `<button type="button" class="ar-bd${lock ? ' lock' : ''} k${i % 4}" style="--i:${i}" data-d="badge:${esc(e.id)}" title="${esc(name)}"><span class="ar-medal${m.cls}"${m.attr}>${m.inner}${lock ? sprite(LOCK, 'ar-lock') : ''}</span><span class="ar-bdn">${esc(name)}</span></button>`;
  };
  const slots = [
    ...earned.map((e, i) => cell(e, label(x, 'badge.' + e.id, e.id), false, i)),
    ...locked.map((e, i) => cell(e, badgeName(x, e), true, earned.length + i)),
  ].join('');
  return (
    A(
      `${tag(x.t('s.badges.k'), TROPHY.slice(0, 9))}${say(esc(earned.length ? `${x.t('s.badges.l1')} ${x.t('s.badges.l2', { n: earned.length })}` : x.t('ar.badges.none')), 0)}`,
    ) +
    V(`<div class="ar-shelf" data-size="${size}" data-rove>${slots}</div>`) +
    B(note(esc(locked.length ? x.t('s.badges.grey') : x.t('s.badges.all')), 9))
  );
}

/** The island of the year: the days laid in a spiral from the middle, each one raised by what was done in it. */
export function print(x: Ctx): string {
  const days: string[] = [];
  for (let d = x.b.period.start.slice(0, 10); d <= x.b.period.end.slice(0, 10) && days.length < 366; d = addDays(d, 1))
    days.push(d);
  const map = x.s['calendar.days'];
  const max = Math.max(1, ...Object.values(map));
  const bz = x.s['calendar.busiest']?.date;
  // The places nearest the middle, one for each day, with a ragged coast that is always the same for the same person.
  const r = seeded(hashStr(x.b.person.id));
  const reach = Math.ceil(Math.sqrt(days.length / Math.PI)) + 3;
  const places: { x: number; y: number; far: number }[] = [];
  for (let py = -reach; py <= reach; py++)
    for (let qx = -reach; qx <= reach; qx++) places.push({ x: qx, y: py, far: Math.hypot(qx, py) + r() * 1.7 });
  places.sort((p, q) => p.far - q.far);
  const isle = places.slice(0, days.length);
  const edge = Math.max(...isle.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y)))) + 2;
  const taken = new Set(isle.map((p) => `${p.x},${p.y}`));
  const cell = (v: number) => (v + edge) * 4;
  let shore = '';
  let flat = '';
  let land = '';
  let flag = '';
  let sea = '';
  for (let py = -edge; py <= edge; py++)
    for (let qx = -edge; qx <= edge; qx++) {
      if (taken.has(`${qx},${py}`)) continue;
      const near = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([i, j]) => taken.has(`${qx + i!},${py + j!}`));
      if (near) shore += `M${cell(qx)} ${cell(py)}h4v4h-4z`;
      else if (r() < 0.09 && Math.hypot(qx, py) < edge) sea += `M${cell(qx) + 1} ${cell(py) + 2}h2v1h-2z`;
    }
  isle.forEach((p, i) => {
    const day = days[i]!;
    const v = map[day] ?? 0;
    const ox = cell(p.x);
    const oy = cell(p.y);
    if (v === 0) {
      flat += `M${ox} ${oy}h4v4h-4z`;
      return;
    }
    const k = v / max;
    const tile =
      k > 0.55
        ? ['mkkm', 'kyyk', 'kwwk', 'gddg']
        : k > 0.3
          ? ['mggm', 'gggg', 'mggm', 'mdmm']
          : k > 0.14
            ? ['mmmm', 'mmgm', 'mgmm', 'mmmm']
            : ['mmmm', 'mmmm', 'mmmm', 'mmmm'];
    // The place is set outside what is pressed, so a press effect acts on the tile where it is.
    land += `<g transform="translate(${ox} ${oy})"><g data-d="day:${day}" aria-label="${dayName(x, day, v)}">${cells(tile)}</g></g>`;
    if (day === bz) flag = at(FLAG, ox + 1, oy - 8, 'bob');
  });
  const w = edge * 8 + 4;
  const island =
    `<svg class="ar-island" viewBox="0 0 ${w} ${w}" shape-rendering="crispEdges" role="group" aria-label="${esc(x.t('s.print.alt'))}" data-rove>` +
    `<path class="c-u faint" d="${sea}"/><path class="c-y" d="${shore}"/><path class="ar-flat" d="${flat}"/>${land}` +
    `<g class="ar-flag">${flag}</g></svg>`;
  return (
    A(`${tag(x.t('s.print.k'), FLAG)}${say(esc(x.t('s.print.l1')), 0)}`) + V(island) + B(note(esc(x.t('s.print.foot'))))
  );
}

/** The character: the hero with what the archetype carries. */
export function archetype(x: Ctx): string {
  const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>;
  const name = label(x, 'archetype.' + a.id, a.id);
  const mod = x.b.profile.modifier;
  const picture = imageOf(x.b.profile.images, a.image);
  // The hero carries the image of the rule, if it has one, or the item of its figure.
  const carried = picture
    ? `<img class="ar-item ar-picture" src="${esc(picture)}" alt="${esc(name)}">`
    : sprite(ITEMS[figureName(a.id, a.emblem)]!, 'ar-item');
  return (
    A(
      `${tag(x.t('s.archetype.k'), CROWN)}${say(esc(x.t('s.archetype.you')), 0)}<p class="ar-name">${big(name, 'ar-archpx')}</p>${mod ? `<p class="ar-mod fi" style="--i:3">${esc(label(x, 'modifier.' + mod, mod))}</p>` : ''}`,
    ) +
    V(
      `<button type="button" class="fig ar-card" aria-label="${esc(name)}">${sprite(HERO, 'ar-char bob')}${carried}<span class="ar-pedestal" aria-hidden="true"></span></button><div class="ar-traits" data-rove>${traits(
        x.s,
      )
        .map(
          ([id, v]) =>
            `<button type="button" class="ar-trait" data-d="trait:${id}"><span>${esc(x.t('trait.' + id))}</span><b>${v}</b>${meter(Math.round(v / 10), 'is')}</button>`,
        )
        .join('')}</div>`,
    )
  );
}

/** The end of the game: the trophy and the table of the best. */
export function share(x: Ctx): string {
  const a = x.b.profile.archetype;
  const mod = x.b.profile.modifier;
  const name = a ? `${label(x, 'archetype.' + a.id, a.id)}${mod ? ` ${label(x, 'modifier.' + mod, mod)}` : ''}` : '';
  const party = scene({
    cls: 'ar-party',
    cols: 72,
    rows: 36,
    body:
      ground(72, 30, 6) +
      at(BUSH, 3, 25) +
      at(TREE, 60, 19) +
      at(HERO, 23, 14, 'bob') +
      at(TROPHY, 37, 18) +
      at(STAR, 16, 8, 'bob late') +
      at(STAR, 52, 6, 'bob') +
      at(COIN, 30, 3, 'bob late') +
      at(COIN, 45, 12, 'bob'),
  });
  let conf = '';
  const r = seeded(91);
  for (let i = 0; i < 28; i++)
    conf += `<i class="c${i % 4}" style="left:${Math.round(r() * 96 + 2)}%;--d:${(r() * 2.4).toFixed(2)}s;--h:${Math.round(r() * 70 + 10)}%"></i>`;
  const rowOf = (k: string, v: string, cls = '') =>
    `<div class="ar-line ${cls}"><span>${esc(k)}</span><b>${v}</b></div>`;
  return (
    `<div class="ar-confetti" aria-hidden="true">${conf}</div>` +
    A(
      `${tag(x.t('s.share.k'), TROPHY.slice(0, 9))}<h4 class="ar-title">${big([x.t('s.share.l1'), x.t('s.share.l2')], 'ar-endpx')}</h4>`,
    ) +
    V(
      `${party}<div class="ar-board">${rowOf(x.t('s.share.commits'), x.n(x.s['volume.commits']))}${rowOf(x.t('s.share.days'), x.n(x.s['volume.activeDays']))}${name ? rowOf(x.t('s.share.arch'), esc(name), 'long') : ''}</div>`,
    )
  );
}
