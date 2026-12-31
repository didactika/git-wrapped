/** The others. */
import type { DesignModule } from '../../designs.types';
import { esc } from '../../../shared/util';
import { A, V, B, dd, collaborators, viewFor } from '../../../screens/parts';
import { clamp, kicker, headline, f2, figure } from './common';

const initials = (login: string): string =>
  login
    .replace(/[^\p{L}\p{N}]/gu, '')
    .slice(0, 2)
    .toUpperCase() || '?';

export const othersScreens: Pick<DesignModule['screens'], 'reviews' | 'net'> = {
  reviews: (x) => {
    const g = x.s['collab.reviewsGiven'] ?? 0;
    const r = x.s['collab.reviewsReceived'] ?? 0;
    const share = g + r > 0 ? clamp(g / (g + r), 0.34, 0.66) : 0.5;
    const left = share * 100 + 13;
    const right = share * 100 - 13;
    const open = viewFor(x, 'reviews');
    const half = (cls: string, body: string) =>
      open
        ? `<button type="button" class="po-half ${cls}" data-d="reviews">${body}</button>`
        : `<div class="po-half ${cls}">${body}</div>`;
    const first = x.s['collab.avgFirstReviewHours'];
    return (
      A(`${kicker(x.t('s.reviews.k'))}${headline(esc(x.t('po.reviews.l1')), esc(x.t('po.reviews.l2')))}`) +
      V(
        `<div class="po-split"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="po-given" d="M0 0H100V${f2(right)}L0 ${f2(left)}Z"/><path class="po-got" d="M0 ${f2(left)}L100 ${f2(right)}V100H0Z"/></svg>` +
          half('po-h1', `${figure(x.n(g))}<span>${esc(x.t('s.reviews.given'))}</span>`) +
          `${half('po-h2', `${figure(x.n(r), '', 'xMaxYMid')}<span>${esc(x.t('s.reviews.received'))}</span>`)}</div>`,
      ) +
      B(
        first !== null
          ? `<p class="po-net"><span>${esc(x.t('s.reviews.first'))}</span> <b>${esc(x.t('u.hours', { v: x.d(first as number) }))}</b></p>`
          : '',
      )
    );
  },
  net: (x) => {
    const people = collaborators(x);
    const total = people.length || 1;
    let discs = '';
    const marks: string[] = [];
    people.forEach((p, i) => {
      const a = (-90 + (total < 3 ? 40 : 0) + (i * 360) / total) * (Math.PI / 180);
      const r = 8 + 8 * p.closeness;
      const far = 38 - 18 * p.closeness;
      const at = (d: number) => [f2(50 + d * Math.cos(a)), f2(50 + d * Math.sin(a))] as const;
      const [cx, cy] = at(far);
      const [tx, ty] = at(Math.max(far + r * 0.38, 27));
      discs += `<g class="po-peer po-c${i}" style="--i:${i}" role="button" aria-label="${esc(`${p.login} · ${x.t('u.interactions', { n: p.count })}`)}"${dd(x, 'person:' + p.login)}><circle cx="${cx}" cy="${cy}" r="${f2(r)}"/></g>`;
      marks.push(`<text x="${tx}" y="${ty}">${esc(initials(p.login))}</text>`);
    });
    const list = people
      .map(
        (p, i) =>
          `<li><button type="button" class="po-who po-c${i}" data-d="person:${esc(p.login)}" aria-label="${esc(`${p.login} · ${x.t('u.interactions', { n: p.count })}`)}">` +
          `<i aria-hidden="true">${esc(initials(p.login))}</i><span title="${esc(p.login)}">${esc(p.login)}</span><b>${x.n(p.count)}</b></button></li>`,
      )
      .join('');
    return (
      A(`${kicker(x.t('s.net.k'))}${headline(esc(x.t('po.net.l1')), esc(x.t('po.net.l2')))}`) +
      V(
        `<svg class="po-discs" viewBox="5 5 90 90" role="img" aria-label="${esc(x.t('s.net.alt'))}"><circle class="po-me" cx="50" cy="50" r="21"/>${discs}<g class="po-marks">${marks.join('')}<text class="po-you" x="50" y="50">${esc(x.t('s.net.me'))}</text></g></svg>`,
      ) +
      B(`<ol class="po-people" data-rove>${list}</ol>`)
    );
  },
};
