/** The back: picks, turntable, poster and mixtape. */
import { esc } from '../../../shared/util';
import {
  A,
  V,
  B,
  traits,
  lockedBadges,
  badgeName,
  addDays,
  label,
  archetypeArt,
  badgeArt,
} from '../../../screens/parts';
import type { EarnedBadge, LockedBadge } from '@git-wrapped/core';
import type { Ctx } from '../../../shared/ctx';
import { arc, pick, polar, reel } from '../art/drawings';
import { tag, say, note, dayName, hi } from './common';

/** The collection of picks: one for each badge, the ones still to earn in grey. */
export function badges(x: Ctx): string {
  const earned = x.b.profile.badges;
  const locked = lockedBadges(x);
  const all = earned.length + locked.length;
  const size = all <= 8 ? 's' : all <= 18 ? 'm' : all <= 28 ? 'l' : 'xl';
  const cell = (e: EarnedBadge | LockedBadge, name: string, lock: boolean, i: number) => {
    const m = badgeArt(x, e, name, lock);
    // A shape of its own takes the place of the pick.
    return `<button type="button" class="vn-bd${lock ? ' lock' : ''} c${i % 5}" style="--i:${i}" data-d="badge:${esc(e.id)}" title="${esc(name)}"><span class="vn-plectrum${m.cls}"${m.attr}>${m.cls.includes(' mdl') ? '' : pick}${m.inner}</span><span class="vn-bdn">${esc(name)}</span></button>`;
  };
  const cells = [
    ...earned.map((e, i) => cell(e, label(x, 'badge.' + e.id, e.id), false, i)),
    ...locked.map((e, i) => cell(e, badgeName(x, e), true, earned.length + i)),
  ].join('');
  return (
    A(
      `${tag(x.t('vn.badges.k'))}${say(esc(x.t(earned.length > 1 ? 'vn.badges.say' : earned.length ? 'vn.badges.one' : 'vn.badges.none', { n: earned.length })), 0)}`,
    ) +
    V(`<div class="vn-picks" data-size="${size}" data-rove>${cells}</div>`) +
    B(note(esc(locked.length ? x.t('s.badges.grey') : x.t('s.badges.all')), 9))
  );
}

/** The record of the year on the turntable: one groove in a spiral, a stretch of it for each day, and the needle on the busiest. */
export function print(x: Ctx): string {
  const days: string[] = [];
  for (let d = x.b.period.start.slice(0, 10); d <= x.b.period.end.slice(0, 10) && days.length < 366; d = addDays(d, 1))
    days.push(d);
  const map = x.s['calendar.days'];
  const max = Math.max(1, ...Object.values(map));
  const bz = x.s['calendar.busiest']?.date;
  const TURNS = 5;
  const OUT = 92;
  const IN = 42;
  const n = Math.max(1, days.length);
  const step = (TURNS * 360) / n;
  const at = (k: number): [number, number] => [OUT - ((OUT - IN) * k) / n, k * step];
  let quiet = '';
  let marks = '';
  let needle: [number, number] = polar(100, 100, (OUT + IN) / 2, 60);
  days.forEach((day, i) => {
    const [r, a] = at(i);
    const d = arc(100, 100, r, a, a + Math.max(1, step - 0.9));
    const v = map[day] ?? 0;
    if (day === bz) needle = polar(100, 100, r, a + step / 2);
    if (v === 0) {
      quiet += d;
      return;
    }
    marks += `<path class="vn-day${day === bz ? ' top' : ''}" d="${d}" stroke-width="${(1.6 + 4.6 * Math.sqrt(v / max)).toFixed(1)}" data-d="day:${day}" aria-label="${dayName(x, day, v)}"/>`;
  });
  const [nx, ny] = needle;
  const pivot: [number, number] = [202, 18];
  const elbow: [number, number] = [(pivot[0] + nx) / 2 + 14, (pivot[1] + ny) / 2 + 6];
  const table =
    `<svg class="vn-table" viewBox="0 0 224 208" role="group" aria-label="${esc(x.t('s.print.alt'))}" data-rove>` +
    `<rect class="plinth" x="-6" y="-6" width="236" height="220" rx="14"/><circle class="platter" cx="100" cy="102" r="100"/>` +
    `<g transform="translate(0 2)"><circle class="wax" cx="100" cy="100" r="97"/><g class="vn-record">` +
    `<path class="quiet" d="${quiet}"/>${marks}</g><circle class="label" cx="100" cy="100" r="34"/>` +
    `<path class="half" d="M66 100a34 34 0 0 0 68 0z"/><text x="100" y="90" text-anchor="middle">${esc(x.b.period.label)}</text><circle class="hole" cx="100" cy="100" r="3.5"/></g><g class="vn-arm" aria-hidden="true">` +
    `<path class="rod" d="M${pivot[0]} ${pivot[1]}Q${elbow[0].toFixed(1)} ${elbow[1].toFixed(1)} ${nx.toFixed(1)} ${(ny + 2).toFixed(1)}"/>` +
    `<circle class="base" cx="${pivot[0]}" cy="${pivot[1]}" r="14"/><circle class="pivot" cx="${pivot[0]}" cy="${pivot[1]}" r="6"/>` +
    `<circle class="stylus" cx="${nx.toFixed(1)}" cy="${(ny + 2).toFixed(1)}" r="5"/></g><g aria-hidden="true"><circle class="dial" cx="206" cy="190" r="10"/><path class="mark" d="M206 190l5-6"/></g></svg>`;
  return (
    A(`${tag(x.t('vn.print.k'))}${say(esc(x.t('vn.print.say')), 0)}`) +
    V(table) +
    B(note(esc(x.t(bz ? 'vn.print.foot' : 'vn.print.footQuiet'))))
  );
}

/** The poster of the concert: the archetype is the act that plays. */
export function archetype(x: Ctx): string {
  const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>;
  const name = label(x, 'archetype.' + a.id, a.id);
  const mod = x.b.profile.modifier;
  const long = Math.max(...name.split(/\s+/).map((w) => [...w].length));
  return (
    A(
      `${tag(x.t('vn.arch.k'))}<p class="vn-pre fi" style="--i:1">${esc(x.t('s.archetype.you'))}</p><h4 class="vn-arch fi" style="--len:${Math.max(7, long)};--i:2">${esc(name)}</h4>${mod ? `<p class="vn-mod fi" style="--i:3">${esc(label(x, 'modifier.' + mod, mod))}</p>` : ''}`,
    ) +
    V(
      `<div class="vn-poster"><button type="button" class="fig vn-arc" aria-label="${esc(name)}">${archetypeArt(x, name)}</button><div class="vn-tones" data-rove>${traits(
        x.s,
      )
        .map(
          ([id, v]) =>
            `<button type="button" class="vn-tone" style="--k:${(Math.max(0, Math.min(100, v)) / 100).toFixed(2)}" data-d="trait:${id}"><span>${esc(x.t('trait.' + id))}</span><b>${v}</b><i aria-hidden="true"><i></i></i></button>`,
        )
        .join('')}</div></div>`,
    )
  );
}

/** The cassette to take away, with the year written on its label. */
export function share(x: Ctx): string {
  const a = x.b.profile.archetype;
  const mod = x.b.profile.modifier;
  const name = a ? `${label(x, 'archetype.' + a.id, a.id)}${mod ? ` ${label(x, 'modifier.' + mod, mod)}` : ''}` : '';
  const row = (k: string, v: string, cls = '') => `<p class="vn-credit ${cls}"><span>${esc(k)}</span><b>${v}</b></p>`;
  return (
    A(
      `${tag(x.t('vn.share.k'))}<h4 class="vn-title fi" style="--i:1"><span>${esc(x.t('vn.share.l1'))}</span> ${hi(esc(x.t('vn.share.l2')))}</h4>`,
    ) +
    V(
      `<div class="vn-mix"><div class="vn-mixlabel"><p class="vn-mixname" title="${esc(x.name)}">${esc(x.name)}</p><p class="vn-mixyear">Wrapped ${esc(x.b.period.label)}</p></div><div class="vn-mixwin" aria-hidden="true">${reel(0.9)}` +
        `<i></i>${reel(0.2)}</div><div class="vn-mixfoot" aria-hidden="true"><i></i><i></i>` +
        `<i></i><i></i></div></div><div class="vn-credits">${row(x.t('s.share.commits'), x.n(x.s['volume.commits']))}${row(x.t('s.share.days'), x.n(x.s['volume.activeDays']))}${name ? row(x.t('s.share.arch'), esc(name), 'long') : ''}</div>`,
    )
  );
}
