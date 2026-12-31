/**
 * What every design shares: the pieces bound to data, with their interactions and accessibility. A piece with no data is empty,
 * so what a design composes closes up.
 */
import type { LockedBadge, EarnedBadge, Stats } from '@git-wrapped/core';
import { streakDots } from '../layout/layout';
import { esc, icon } from '../shared/util';
import { addDays, dayLabel, label, monthName, periodMonths, type Ctx } from '../shared/ctx';
import { traitValues, viewFor } from '../detail/views';
import { LANG_COLORS } from '../detail/model';
import { imageOf, medal } from '../../features/badges/medal';
import type { Medal } from '../../features/badges/medal.types';
import { figureSvg } from '../shared/figures';

export { addDays, dayLabel, label, monthName, periodMonths, streakDots, viewFor };

export const hl = (s: string) => `<span class="hl">${s}</span>`;
/** `data-d` attribute if that detail view exists: with no datum the interaction is not offered. */
export const dd = (x: Ctx, key: string): string => (viewFor(x, key) ? ` data-d="${esc(key)}"` : '');
/** "See more" button at the end of a screen. */
export const more = (x: Ctx, key: string, i: number, inline = false): string =>
  viewFor(x, key)
    ? `<button type="button" class="dtl${inline ? '' : ' fi'}" data-more style="--i:${i}" data-d="${esc(key)}"><span>${esc(x.t('d.more'))}</span></button>`
    : '';

export function calendarHtml(x: Ctx): string {
  const { s, b, locale } = x;
  const days = s['calendar.days'];
  const max = Math.max(1, ...Object.values(days));
  const bz = s['calendar.busiest'];
  let d = 0;
  return periodMonths(b)
    .map((ym) => {
      const [y, m] = ym.split('-').map(Number) as [number, number];
      const first = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
      const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
      let cells = '<i class="q"></i>'.repeat(first);
      for (let k = 1; k <= n; k++) {
        const key = `${ym}-${String(k).padStart(2, '0')}`;
        const c = days[key] ?? 0;
        const l = c === 0 ? 0 : Math.min(4, Math.ceil((c / max) * 4));
        const cue = bz?.date === key ? ' cue' : '';
        cells +=
          c > 0
            ? `<button type="button" class="c l${l}${cue}" style="--d:${d++}" data-d="day:${key}" aria-label="${esc(`${dayLabel(locale, key)} · ${x.t('u.commits', { n: c })}`)}"></button>`
            : `<i style="--d:${d++}"></i>`;
      }
      const inMonth = Object.entries(days)
        .filter(([k, v]) => k.startsWith(ym) && v > 0)
        .reduce((t, [, v]) => t + v, 0);
      const head =
        inMonth > 0
          ? `<button type="button" class="mn" data-d="month:${ym}" aria-label="${esc(`${monthName(locale, ym)} · ${x.t('u.commits', { n: inMonth })}`)}">${esc(monthName(locale, ym))}</button>`
          : `<small>${esc(monthName(locale, ym))}</small>`;
      return `<div class="mo">${head}<div>${cells}</div></div>`;
    })
    .join('');
}

export function clockHtml(x: Ctx): string {
  const { s } = x;
  const h = s['rhythm.hours'];
  const max = Math.max(1, ...h);
  const peak = s['rhythm.peakHour'];
  let out = '';
  h.forEach((v, i) => {
    const st = `style="--i:${i};--h:${((v / max) * 25).toFixed(1)}cqw"`;
    out +=
      v > 0
        ? `<button type="button" class="b${i === peak ? ' pk cue' : ''}" ${st} data-d="hour:${i}" aria-label="${esc(`${String(i).padStart(2, '0')}:00 · ${x.t('u.commits', { n: v })}`)}"></button>`
        : `<i class="b" ${st}></i>`;
  });
  [
    ['00', 50, 2],
    ['06', 98, 50],
    ['12', 50, 98],
    ['18', 2, 50],
  ].forEach(([l, lx, ly]) => {
    out += `<span class="h" style="left:${lx}%;top:${ly}%">${l}</span>`;
  });
  return out + `<div class="mid"><div><small>${esc(x.t('s.clock.peak'))}</small>${peak}:00</div></div>`;
}

export const chronoKind = (s: Stats): 'owl' | 'lark' | 'day' =>
  s['rhythm.nightPct'] >= 25 ? 'owl' : s['rhythm.dawnPct'] >= 18 ? 'lark' : 'day';

export function waffle(x: Ctx): { cells: string; legend: string } {
  const langs = x.s['code.languages'].slice(0, 5);
  const rest = Math.max(0, 100 - langs.reduce((t, l) => t + l.pct, 0));
  const parts = [
    ...langs.map((l) => ({ name: l.name, pct: l.pct, key: `lang:${l.name}` })),
    ...(rest >= 1 ? [{ name: x.t('s.languages.other'), pct: Math.round(rest * 10) / 10, key: 'langs:other' }] : []),
  ];
  const colors = [...LANG_COLORS.map((c) => `var(--${c})`), 'color-mix(in srgb,var(--fgc) 35%,transparent)'];
  let cells = '';
  let i = 0;
  let acc = 0;
  const attrs = parts.map((p) => dd(x, p.key));
  parts.forEach((p, k) => {
    acc += p.pct;
    const upto = Math.round(acc);
    while (i < upto && i < 100) {
      cells += `<i data-lg="${k}" style="--c:${colors[k]};--i:${i}"${attrs[k] ? attrs[k] + ' aria-hidden="true"' : ''}></i>`;
      i++;
    }
  });
  while (i < 100) {
    cells += `<i style="--c:color-mix(in srgb,var(--fgc) 20%,transparent);--i:${i}"></i>`;
    i++;
  }
  return {
    cells,
    legend: parts
      .map((p, k) => {
        const a = attrs[k] as string;
        return a
          ? `<button type="button" class="lg" data-lg="${k}" style="--c:${colors[k]}"${a}><span class="ln">${esc(p.name)} · ${x.d(p.pct)}&#160;%</span></button>`
          : `<span data-lg="${k}" style="--c:${colors[k]}"><span class="ln">${esc(p.name)} · ${x.d(p.pct)}&#160;%</span></span>`;
      })
      .join(''),
  };
}

/** Number of visible characters of an HTML fragment (only to measure; not used as sanitising). */
export const visibleLength = (html: string): number => {
  let n = 0;
  let inTag = false;
  for (const ch of html) {
    if (ch === '<') inTag = true;
    else if (ch === '>') inTag = false;
    else if (!inTag) n++;
  }
  return n;
};
export const tl = (txt: string, i: number, cls = '') =>
  `<span class="tl ${cls}" style="--n:${visibleLength(txt)};--i:${i}">${txt}</span>`;

export const traits = (s: Stats): [string, number][] => traitValues(s).map(([id, v]) => [id, v]);

/** How near the last of the people shown is; the first is 1. */
const FARTHEST = 0.12;

/**
 * The people somebody works with, each with how close they are: from 1, the first, down to `FARTHEST`, the last, spread by
 * both their share and their rank, so it is seen who is nearer and no two are at one distance. A design places and sizes them by it.
 */
export function collaborators(x: Ctx): { login: string; count: number; closeness: number }[] {
  const nodes = [...(x.s['collab.network'] ?? [])].sort((a, b) => b.count - a.count).slice(0, 6);
  const top = nodes[0]?.count ?? 0;
  const low = nodes.at(-1)?.count ?? 0;
  return nodes.map((n, i) => {
    const rank = nodes.length > 1 ? 1 - i / (nodes.length - 1) : 1;
    const share = top > low ? (n.count - low) / (top - low) : rank;
    return { login: n.login, count: n.count, closeness: FARTHEST + (1 - FARTHEST) * ((share + rank) / 2) };
  });
}

/** The network: the closer somebody is, the nearer to the centre and the bigger. */
export function netHtml(x: Ctx): string {
  const nodes = collaborators(x);
  const total = nodes.length || 1;
  let lines = '';
  let dots = '';
  nodes.forEach((n, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / total;
    const far = 44 - 25 * n.closeness;
    const px = (50 + far * Math.cos(a)).toFixed(1);
    const py = (50 + far * Math.sin(a)).toFixed(1);
    const ini = esc(
      n.login
        .replace(/[^a-z0-9]/gi, '')
        .slice(0, 2)
        .toUpperCase() || '?',
    );
    lines += `<line class="e" pathLength="1" x1="50" y1="50" x2="${px}" y2="${py}" stroke-width="${(0.3 + n.closeness * 2.5).toFixed(2)}" style="--i:${i}"/>`;
    dots += `<g class="nd" style="--i:${i}" role="button" aria-label="${esc(`${n.login} · ${x.t('u.interactions', { n: n.count })}`)}"${dd(x, 'person:' + n.login)}><circle cx="${px}" cy="${py}" r="${(3.6 + 4.6 * n.closeness).toFixed(1)}"/><text x="${px}" y="${py}">${ini}</text></g>`;
  });
  const me = `<circle class="pulse" cx="50" cy="50" r="9"/><circle class="me" cx="50" cy="50" r="9"/><text x="50" y="50">${esc(x.t('s.net.me'))}</text>`;
  return `<svg class="net" viewBox="0 0 100 100" role="group" aria-label="${esc(x.t('s.net.alt'))}">${lines}${dots}${me}</svg>`;
}

export const A = (h: string): string => `<div class="pane pa">${h}</div>`;
export const V = (h: string): string => `<div class="pane pv">${h}</div>`;
export const B = (h: string): string => (h ? `<div class="pane pb">${h}</div>` : '');

/** How tight the badges are drawn, so all of them fit on one screen. */
export const badgeSize = (n: number): 's' | 'm' | 'l' | 'xl' => (n <= 6 ? 's' : n <= 12 ? 'm' : n <= 24 ? 'l' : 'xl');

/** The badges not earned, as the bundle tells them; a bundle built before it did has none. */
export const lockedBadges = (x: Ctx): LockedBadge[] => x.b.profile.locked ?? [];
/** A secret badge is never named: not even from its identifier. */
export const badgeName = (x: Ctx, b: { id: string; secret?: boolean }): string =>
  b.secret ? x.t('d.badge.secret') : label(x, 'badge.' + b.id, b.id);

/** The mark of a badge: what the design draws, or the look the rule chose. A secret one shows a key. */
export const badgeArt = (
  x: Ctx,
  e: EarnedBadge | (LockedBadge & { secret?: boolean }),
  name: string,
  locked: boolean,
): Medal => medal(x.b.profile.images, 'secret' in e && e.secret ? { icon: 'key' } : e, { locked, alt: name });

/** The figure of the archetype, or the image the rule gave it. */
export const archetypeArt = (x: Ctx, name: string): string => {
  const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>;
  const src = imageOf(x.b.profile.images, a.image);
  return src ? `<img class="emblem emblem-img" src="${esc(src)}" alt="${esc(name)}">` : figureSvg(a.id, a.emblem);
};

/** Every badge that exists: the earned ones in colour, the others in grey; pressing one says why. Every design draws them all. */
export function badgeCells(x: Ctx): { earned: number; locked: number; cells: string[] } {
  const earned = x.b.profile.badges;
  const locked = lockedBadges(x);
  const colors = ['var(--blue)', 'var(--pink)', 'var(--mint)', 'var(--orange)', 'var(--violet)', 'var(--white)'];
  const cell = (e: EarnedBadge | LockedBadge, name: string, lock: boolean, i: number) => {
    const m = badgeArt(x, e, name, lock);
    return `<button type="button" class="bd${lock ? ' lock' : ''}" style="--i:${i}${lock ? '' : `;--c:${colors[i % 6]}`}" title="${esc(name)}" data-d="badge:${esc(e.id)}"><span class="hx${m.cls}"${m.attr}>${m.inner}</span><span>${esc(name)}</span></button>`;
  };
  return {
    earned: earned.length,
    locked: locked.length,
    cells: [
      ...earned.map((e, i) => cell(e, label(x, 'badge.' + e.id, e.id), false, i)),
      ...locked.map((e, i) => cell(e, badgeName(x, e), true, earned.length + i)),
    ],
  };
}
