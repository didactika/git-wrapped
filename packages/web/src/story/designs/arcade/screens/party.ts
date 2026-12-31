/** The party and the trading post. */
import { esc } from '../../../shared/util';
import { A, V, B, collaborators, viewFor } from '../../../screens/parts';
import type { Ctx } from '../../../shared/ctx';
import { sprite } from '../art/pixel';
import { COIN, FIRE, HEART, HERO, MATE, PARCEL } from '../art';
import { breakable, tag, say, note, share1, big } from './common';

/**
 * The party around the player on rings of friendship: the closer somebody is, the nearer they stand and the more hearts they
 * have. Everybody is the same figure with their initials on it.
 */
export function net(x: Ctx): string {
  const people = collaborators(x);
  // Directions from the player, in an order that keeps the closest apart: upright on a phone, sideways on a wide stage.
  const upright = [-90, 90, -30, 150, 30, 210];
  const sideways = [180, 0, -120, 60, -60, 120];
  const unit = (deg: number) =>
    [Math.cos((deg * Math.PI) / 180).toFixed(3), Math.sin((deg * Math.PI) / 180).toFixed(3)] as const;
  const members = people
    .map((p, i) => {
      const [ux, uy] = unit(upright[i]!);
      const [wx, wy] = unit(sideways[i]!);
      const hearts = Math.max(1, Math.ceil(p.closeness * 3));
      const initials =
        p.login
          .replace(/[^\p{L}\p{N}]+/gu, ' ')
          .trim()
          .split(' ')
          .slice(0, 2)
          .map((w) => [...w][0] ?? '')
          .join('')
          .toUpperCase() || '?';
      const inner = `<span class="ar-body">${sprite(MATE, `ar-mate suit${i + 1}`)}<span class="ar-ini" aria-hidden="true">${esc(initials)}</span></span><span class="ar-who" title="${esc(p.login)}">${esc(p.login)}</span><span class="ar-bond" aria-hidden="true">${sprite(HEART).repeat(hearts)}</span>`;
      const name = esc(`${p.login} · ${x.t('u.interactions', { n: p.count })}`);
      const place = `--f:${((1 - p.closeness) / 0.88).toFixed(3)};--ux:${ux};--uy:${uy};--wx:${wx};--wy:${wy};--i:${i}`;
      return viewFor(x, `person:${p.login}`)
        ? `<button type="button" class="ar-member" style="${place}" data-d="person:${esc(p.login)}" aria-label="${name}">${inner}</button>`
        : `<div class="ar-member" style="${place}">${inner}</div>`;
    })
    .join('');
  const closest = people
    .slice(0, 2)
    .map((p) => `<b class="ar-hl">${breakable(p.login)}</b>`)
    .join(` ${esc(x.t('u.and'))} `);
  return (
    A(`${tag(x.t('s.net.k'), FIRE.slice(0, 9))}${say(esc(x.t('s.net.say')), 0)}`) +
    V(
      `<div class="ar-camp" role="group" aria-label="${esc(x.t('s.net.alt'))}">` +
        `<i class="ar-ring r0" aria-hidden="true"></i><i class="ar-ring r1" aria-hidden="true"></i>` +
        `<i class="ar-ring r2" aria-hidden="true"></i><div class="ar-me">${sprite(HERO, 'bob')}` +
        `<span class="ar-who">${esc(x.t('s.net.me'))}</span></div><div data-rove>${members}</div></div>`,
    ) +
    B(closest ? note(`${esc(x.t('s.net.closest'))} ${closest}`, 8) : '')
  );
}

/** The delivery round: the player carries parcels one way and a mate brings others back, as many as the reviews of each. */
export function reviews(x: Ctx): string {
  const g = x.s['collab.reviewsGiven'] ?? 0;
  const r = x.s['collab.reviewsReceived'] ?? 0;
  const gave = g >= r;
  const max = Math.max(1, g, r);
  const first = x.s['collab.avgFirstReviewHours'];
  const lane = (cls: string, v: number, name: string, who: readonly string[]) => {
    const parcels = Array.from(
      { length: share1(v, max, 8) },
      (_, i) => `<i style="--i:${i}">${sprite(PARCEL)}</i>`,
    ).join('');
    const inner = `<span class="ar-tally">${big(x.n(v), 'ar-midpx')}<span class="ar-lbl">${esc(name)}</span></span><span class="ar-belt" aria-hidden="true">${sprite(who, 'ar-porter')}<span class="ar-parcels">${parcels}</span><span class="ar-arrow"></span></span>`;
    return viewFor(x, 'reviews')
      ? `<button type="button" class="ar-lane ${cls}" data-d="reviews">${inner}</button>`
      : `<div class="ar-lane ${cls}">${inner}</div>`;
  };
  return (
    A(
      `${tag(x.t('s.reviews.k'), COIN)}${say(esc(g === r ? x.t('ar.reviews.even') : `${x.t(gave ? 's.reviews.more1' : 's.reviews.less1')} ${x.t(gave ? 's.reviews.more2' : 's.reviews.less2')}`), 0)}`,
    ) +
    V(
      `<div class="ar-round" data-rove>${lane('give', g, x.t('s.reviews.given'), HERO)}${lane('get', r, x.t('s.reviews.received'), MATE)}</div>`,
    ) +
    B(
      first !== null
        ? note(
            `${esc(x.t('s.reviews.first'))} <b class="ar-hl">${esc(x.t('u.hours', { v: x.d(first as number) }))}</b>`,
            8,
          )
        : '',
    )
  );
}
