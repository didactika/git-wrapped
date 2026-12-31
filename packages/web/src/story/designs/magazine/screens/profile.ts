/** The profile and the back cover. */
import type { Stats } from '@git-wrapped/core';
import type { DesignModule } from '../../designs.types';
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
  monthName,
  viewFor,
  archetypeArt,
} from '../../../screens/parts';
import { fleuron, hatchCircle } from '../art/drawings';
import { kicker, headline, em, note, months, soft } from './common';

/** Then and now as one double-sided chart: the first half grows to the left of the fold, the second to the right. */
export const growth: DesignModule['screens']['growth'] = (x) => {
  const g = x.s.growth as NonNullable<Stats['growth']>;
  const heads = [x.t(g.until ? 's.growth.p1' : 's.growth.h1'), x.t(g.until ? 's.growth.p2' : 's.growth.h2')];
  const row = (id: string, name: string, a: number | null, b: number | null, unit: string, i: number) => {
    if (a === null || b === null) return '';
    const max = Math.max(a, b, 1);
    const w = (v: number) => (v > 0 ? Math.max(1, (v / max) * 49) : 0);
    const delta = a ? Math.round(((b - a) / a) * 100) : b ? 100 : 0;
    const change =
      delta === 0 ? x.t('jx.same') : a ? `${delta > 0 ? '+' : '−'}${x.n(Math.abs(delta))} %` : x.t('mz.growth.new');
    return (
      `<li class="fi" style="--i:${3 + i}"><button type="button" data-d="growth:${id}" aria-label="${esc(`${name}: ${x.d(a)}${unit} → ${x.d(b)}${unit}`)}"><span class="nm">${esc(name)}</span><em>${esc(change)}</em>
      <b class="mz-a">${x.d(a)}${esc(unit)}</b><svg class="mz-art" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">` +
      `<rect class="old" x="${(50 - w(a)).toFixed(1)}" y="1" width="${w(a).toFixed(1)}" height="8"/>` +
      `<rect class="new" x="50" y="1" width="${w(b).toFixed(1)}" height="8"/><path class="fold" d="M50-1v12"/></svg><b class="mz-b">${x.d(b)}${esc(unit)}</b></button></li>`
    );
  };
  return (
    A(`${kicker(x, 'mz.growth.k')}${headline([esc(x.t('s.growth.l1')), em(esc(x.t('s.growth.l2')))])}`) +
    V(
      `<div class="mz-before-after"><p class="mz-halves fi" style="--i:2">` +
        `<span>${esc(heads[0] as string)}</span><span>${esc(heads[1] as string)}</span></p>` +
        `<ul class="mz-slopes" data-rove>${row('commits', x.t('s.growth.commits'), g.first.commits, g.second.commits, '', 0)}` +
        `${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h', 1)}` +
        `${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '', 2)}</ul></div>`,
    ) +
    B(g.until ? note(esc(x.t('s.growth.running', { date: dayLabel(x.locale, g.until) })), 7) : '')
  );
};

export const badges: DesignModule['screens']['badges'] = (x) => {
  const { earned, locked, cells } = badgeCells(x);
  return (
    A(
      `${kicker(x, 'mz.badges.k')}${headline([`${esc(x.t('s.badges.l1'))} ${em(esc(x.t('s.badges.l2', { n: earned })))}`])}`,
    ) +
    V(
      `<div class="badges mz-stamps" data-rove data-size="${badgeSize(cells.length)}" data-cols="${Math.min(8, Math.max(6, Math.ceil(cells.length / 3)))}">${cells.join('')}</div>`,
    ) +
    B(note(esc(x.t(locked ? 's.badges.grey' : 's.badges.all')), 8))
  );
};

/** The year as a lithograph: a ridge for every month, and in it a crest for every day with work. */
export const print: DesignModule['screens']['print'] = (x) => {
  const all = months(x);
  const peak = Math.max(1, ...all.flatMap((m) => m.days.map((d) => d.n)));
  const bz = x.s['calendar.busiest'];
  const gap = 19;
  const top = 30;
  // A long period opens as a double page: half of the months on each.
  const half = all.length > 6 ? Math.ceil(all.length / 2) : all.length;
  let mark = '';
  const ridges = all.map((m, i) => {
    const base = top + (i % half) * gap;
    const pts: [number, number][] = m.days.map((d, k) => [
      30 + (k * 166) / 30,
      base - (d.n ? 2 + Math.sqrt(d.n / peak) * 24 : 0),
    ]);
    let d = `M26 ${base}L${(pts[0] as number[])[0]!.toFixed(1)} ${(pts[0] as number[])[1]!.toFixed(1)}`;
    for (let k = 1; k < pts.length; k++) {
      const [px, py] = pts[k - 1] as [number, number];
      const [qx, qy] = pts[k] as [number, number];
      const mx = (px + qx) / 2;
      d += `C${mx.toFixed(1)} ${py.toFixed(1)} ${mx.toFixed(1)} ${qy.toFixed(1)} ${qx.toFixed(1)} ${qy.toFixed(1)}`;
    }
    d += `L200 ${base}`;
    const at = bz ? m.days.findIndex((day) => day.key === bz.date) : -1;
    if (at >= 0) {
      const [mx, my] = pts[at] as [number, number];
      mark = `<circle class="w-blue" cx="${mx.toFixed(1)}" cy="${(my - 2.6).toFixed(1)}" r="2.4"/>`;
    }
    const attrs =
      m.total > 0 && viewFor(x, `month:${m.ym}`)
        ? ` role="button" aria-label="${esc(`${monthName(x.locale, m.ym)} · ${x.t('u.commits', { n: m.total })}`)}" data-d="month:${m.ym}"`
        : '';
    return `<g class="mz-ridge${at >= 0 ? ' best' : ''}" style="--i:${i}"${attrs}><path class="paper" d="${d}V${base + 6}H26Z"/><path class="line" d="${d}"/><text x="0" y="${base}">${esc(monthName(x.locale, m.ym).replace('.', '').toUpperCase())}</text></g>`;
  });
  const page = (from: number): string =>
    `<svg class="mz-art mz-ridges" viewBox="0 0 200 ${top + gap * (half - 1) + 8}">${ridges.slice(from, from + half).join('')}${all.slice(from, from + half).some((m) => m.days.some((d) => d.key === bz?.date)) ? mark : ''}</svg>`;
  return (
    A(`${kicker(x, 'mz.print.k')}${headline([esc(x.t('mz.print.l1')), em(esc(x.t('mz.print.l2')))])}`) +
    V(
      `<figure class="mz-plate" data-rove role="group" aria-label="${esc(x.t('s.print.alt'))}">${page(0)}${all.length > half ? page(half) : ''}</figure>`,
    ) +
    B(
      note(
        `${esc(x.t('s.print.foot'))}${bz ? ` <span class="mz-key"><i></i>${esc(x.t('s.calendar.busiest'))} ${esc(dayLabel(x.locale, bz.date))}</span>` : ''}`,
        6,
      ),
    )
  );
};

export const archetype: DesignModule['screens']['archetype'] = (x) => {
  const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>;
  const name = label(x, 'archetype.' + a.id, a.id);
  const mod = x.b.profile.modifier ? label(x, 'modifier.' + x.b.profile.modifier, x.b.profile.modifier) : '';
  const frame =
    `<svg class="mz-art mz-frame" viewBox="0 0 160 190" aria-hidden="true">` +
    `<ellipse class="w-mint" cx="80" cy="95" rx="70" ry="85"/><ellipse class="line" cx="80" cy="95" rx="70" ry="85"/>` +
    `<ellipse class="thin" cx="80" cy="95" rx="76" ry="91"/>${hatchCircle(80, 122, 52, 4, 0.55)}` +
    `<path class="w-blue" d="M80 0l5 4-5 4-5-4zM80 182l5 4-5 4-5-4z"/></svg>`;
  return (
    A(
      `${kicker(x, 'mz.archetype.k')}<p class="mz-lead fi">${esc(x.t('s.archetype.you'))}</p><p class="arch">${esc(name)}</p>${mod ? `<p class="mz-mod fi" style="--i:2">${esc(mod)}</p>` : ''}`,
    ) +
    V(
      `<div class="mz-portrait">${frame}<button type="button" class="fig" aria-label="${esc(name)}">${archetypeArt(x, name)}</button></div>`,
    ) +
    B(
      `<ul class="mz-traits" data-rove>${traits(x.s)
        .map(
          (tr, i) =>
            `<li class="fi" style="--i:${4 + i}"><button type="button" data-d="trait:${tr[0]}" aria-label="${esc(`${x.t('trait.' + tr[0])}: ${tr[1]}`)}">` +
            `<span class="nm">${esc(x.t('trait.' + tr[0]))}</span><span class="dots" aria-hidden="true">${Array.from({ length: 10 }, (_, k) => `<i${k < Math.round(tr[1] / 10) ? ' class="on"' : ''}></i>`).join('')}</span><b>${tr[1]}</b></button></li>`,
        )
        .join('')}</ul>`,
    )
  );
};

export const share: DesignModule['screens']['share'] = (x) => {
  const a = x.b.profile.archetype;
  const name = a
    ? label(x, 'archetype.' + a.id, a.id) +
      (x.b.profile.modifier ? ' ' + label(x, 'modifier.' + x.b.profile.modifier, x.b.profile.modifier) : '')
    : '';
  const entry = (k: string, v: string, i: number) =>
    `<div class="fi" style="--i:${i}"><dt>${esc(x.t(k))}</dt><dd>${v}</dd></div>`;
  return (
    A(`${kicker(x, 'mz.share.k')}${headline([esc(x.t('s.share.l1')), em(esc(x.t('s.share.l2')))])}`) +
    V(
      `<div class="mz-colophon">${fleuron()}<dl>${entry('s.share.commits', x.n(x.s['volume.commits']), 3)}${entry('s.share.days', x.n(x.s['volume.activeDays']), 4)}${name ? entry('s.share.arch', `<em>${esc(name)}</em>`, 5) : ''}</dl>${fleuron()}</div>`,
    ) +
    B(
      `<div class="mz-sign fi" style="--i:6"><p class="mz-end">${esc(x.t('mz.share.end'))}</p><p><b title="${esc(x.name)}">${soft(x.name)}</b><span>${esc(x.t('mz.open.name'))} · ${esc(x.b.period.label)}</span></p></div>`,
    )
  );
};
