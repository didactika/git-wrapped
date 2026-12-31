/** The band: desk, speakers and two sides. */
import type { Stats } from '@git-wrapped/core';
import { esc } from '../../../shared/util';
import { A, V, B, collaborators, dayLabel } from '../../../screens/parts';
import type { Ctx } from '../../../shared/ctx';
import { piece, breakable, tag, say, note, figure } from './common';

/**
 * The mixing desk: your channel and, beside it, one for each person. The more is shared, the higher their fader and the nearer
 * their channel.
 */
export function net(x: Ctx): string {
  const people = collaborators(x);
  const channels = people
    .map(
      (p, i) =>
        `<i class="vn-gap" style="--f:${(1 - p.closeness).toFixed(3)}" aria-hidden="true"></i>${piece(
          x,
          `person:${p.login}`,
          'vn-ch',
          `--c:${p.closeness.toFixed(3)};--i:${i}`,
          `${p.login} · ${x.t('u.interactions', { n: p.count })}`,
          `<span class="vn-count" aria-hidden="true">${x.n(p.count)}</span><span class="vn-slot" aria-hidden="true"><span class="vn-travel"><i class="vn-level"></i><i class="vn-cap"></i></span></span><span class="vn-strip-name" title="${esc(p.login)}"><span>${esc(p.login)}</span></span>`,
        )}`,
    )
    .join('');
  const me = `<div class="vn-ch me"><span class="vn-knob" aria-hidden="true"></span><span class="vn-knob" aria-hidden="true"></span><span class="vn-lampme" aria-hidden="true"></span><span class="vn-strip-name"><span>${esc(x.t('s.net.me'))}</span></span></div>`;
  const closest = people
    .slice(0, 2)
    .map((p) => `<b class="vn-hi">${breakable(p.login)}</b>`)
    .join(` ${esc(x.t('u.and'))} `);
  return (
    A(`${tag(x.t('vn.net.k'))}${say(esc(x.t('s.net.say')), 0)}`) +
    V(`<div class="vn-desk" role="group" aria-label="${esc(x.t('s.net.alt'))}" data-rove>${me}${channels}</div>`) +
    B(closest ? note(`${esc(x.t('s.net.closest'))} ${closest}. ${esc(x.t('vn.net.how'))}`, 8) : '')
  );
}

/** Two speakers, left and right: what was given and what was received, each cone as large as its number. */
export function reviews(x: Ctx): string {
  const g = x.s['collab.reviewsGiven'] ?? 0;
  const r = x.s['collab.reviewsReceived'] ?? 0;
  const max = Math.max(1, g, r);
  const first = x.s['collab.avgFirstReviewHours'];
  // The cabinet: a tweeter and the cone that follows the number; the tower of a tall phone has a second, passive one below.
  const cabinet = (kind: 'std' | 'tower') =>
    `<svg class="vn-cab ${kind}" viewBox="0 0 100 ${kind === 'std' ? 130 : 230}" aria-hidden="true">` +
    `<rect class="wood" x="2" y="2" width="96" height="${kind === 'std' ? 126 : 226}" rx="8"/>` +
    `<rect class="cloth" x="10" y="10" width="80" height="${kind === 'std' ? 110 : 210}" rx="4"/>` +
    `<circle class="tweet" cx="50" cy="28" r="9"/><g transform="translate(50 80)"><g class="vn-cone">` +
    `<circle class="rim" r="36"/><circle class="cone" r="28"/><circle class="dome" r="11"/></g></g>${kind === 'std' ? '' : '<g transform="translate(50 170)"><circle class="rim" r="36"/><circle class="cone" r="28"/><circle class="dome" r="11"/></g>'}</svg>`;
  const box = (cls: string, v: number, name: string) =>
    piece(
      x,
      'reviews',
      `vn-speaker ${cls}`,
      `--k:${Math.sqrt(v / max).toFixed(3)}`,
      `${x.n(v)} ${name}`,
      `${figure(x.n(v), 'vn-mid')}<span class="vn-lbl">${esc(name)}</span>${cabinet('std')}${cabinet('tower')}`,
    );
  const head = g === r ? 'vn.reviews.even' : g > r ? 'vn.reviews.gave' : 'vn.reviews.got';
  return (
    A(`${tag(x.t('vn.reviews.k'))}${say(esc(x.t(head)), 0)}`) +
    V(
      `<div class="vn-stereo">${box('left', g, x.t('s.reviews.given'))}${box('right', r, x.t('s.reviews.received'))}</div>`,
    ) +
    B(
      first !== null
        ? note(
            `${esc(x.t('s.reviews.first'))} <b class="vn-hi">${esc(x.t('u.hours', { v: x.d(first as number) }))}</b>`,
            8,
          )
        : '',
    )
  );
}

/** Side A and side B: each half of the period on the label of one side. */
export function growth(x: Ctx): string {
  const g = x.s.growth as NonNullable<Stats['growth']>;
  const change = (a: number, b: number, unit: string): string => {
    const delta = a ? Math.round(((b - a) / a) * 100) : 0;
    // From nothing there is no percentage: the difference itself is shown.
    return a === b || (a && !delta)
      ? x.t('jx.same')
      : `${b > a ? '▲' : '▼'} ${a ? `${x.n(Math.abs(delta))} %` : `${x.d(b)}${unit}`}`;
  };
  const halves = [g.until ? 's.growth.p1' : 's.growth.h1', g.until ? 's.growth.p2' : 's.growth.h2'];
  const face = (side: string, i: number, v: number) =>
    `<div class="vn-face s${i}"><span class="vn-facek">${esc(x.t('vn.side', { s: side }))}</span>${figure(x.n(v), 'vn-mid')}<span class="vn-faceh">${esc(x.t(halves[i]!))}</span></div>`;
  const discs = `${face('A', 0, g.first.commits)}${face('B', 1, g.second.commits)}<p class="vn-between"><span>${esc(x.t('s.growth.commits'))}</span><b>${esc(change(g.first.commits, g.second.commits, ''))}</b></p>`;
  const row = (id: string, name: string, a: number | null, b: number | null, unit: string) =>
    a === null || b === null
      ? ''
      : piece(
          x,
          `growth:${id}`,
          'vn-row',
          '',
          `${name}: ${x.d(a)}${unit} → ${x.d(b)}${unit}`,
          `<span class="vn-va">${x.d(a)}${esc(unit)}</span><span class="vn-vn"><span>${esc(name)}</span><b>${esc(change(a, b, unit))}</b></span><span class="vn-vb">${x.d(b)}${esc(unit)}</span>`,
        );
  return (
    A(`${tag(x.t('vn.growth.k'))}${say(esc(x.t('vn.growth.say')), 0)}`) +
    V(
      `<div class="vn-single" data-rove>${piece(x, 'growth:commits', 'vn-faces', '', `${x.t('s.growth.commits')}: ${x.n(g.first.commits)} → ${x.n(g.second.commits)}`, discs)}` +
        `${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h')}` +
        `${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '')}</div>`,
    ) +
    B(g.until ? note(esc(x.t('s.growth.running', { date: dayLabel(x.locale, g.until) })), 8) : '')
  );
}
