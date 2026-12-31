/** Interchange: platform and stops. */
import type { DesignModule } from '../../designs.types';
import { esc } from '../../../shared/util';
import { A, B, V, collaborators, dd } from '../../../screens/parts';
import { t, note } from '../art/common';
import { kick, head } from './common';
import { netMap } from '../art/interchange';

/** A train of `n` cars heading right (or left), as long as its figure. */
const train = (n: number, cls: string): string =>
  `<span class="tr-train ${cls}" aria-hidden="true">${'<i class="car"></i>'.repeat(n)}${n ? '<i class="loco"></i>' : ''}</span>`;

export const interchangeScreens: Pick<DesignModule['screens'], 'reviews' | 'net'> = {
  reviews: (x) => {
    const given = x.s['collab.reviewsGiven'] ?? 0;
    const got = x.s['collab.reviewsReceived'] ?? 0;
    const max = Math.max(1, given, got);
    const cars = (v: number) => (v ? Math.max(1, Math.round((v / max) * 6)) : 0);
    const side = (key: string, v: number, cls: string, i: number) =>
      `<div class="tr-dir ${cls} tr-in" style="--i:${i}"${dd(x, 'reviews')}><b data-count="${v}">${x.n(v)}</b><span>${t(x, key)}</span></div>`;
    const hours = x.s['collab.avgFirstReviewHours'];
    return (
      A(
        `${kick(x, 'tr.reviews.k')}${head(t(x, given === got ? 'tr.reviews.even' : given > got ? 'tr.reviews.more' : 'tr.reviews.less'))}`,
      ) +
      V(
        `<div class="tr-fit"><div class="tr-platform" data-rove>` +
          `<div class="way out">${train(cars(given), 'go')}</div>${side('tr.reviews.given', given, 'out', 2)}` +
          `<div class="island" aria-hidden="true"></div>${side('tr.reviews.received', got, 'in', 3)}` +
          `<div class="way in">${train(cars(got), 'back')}</div></div></div>`,
      ) +
      B(
        hours !== null
          ? `<div class="tr-next tr-in" style="--i:7"><span>${t(x, 'tr.reviews.wait')}</span><b>${esc(x.t('u.hours', { v: x.d(hours) }))}</b></div>`
          : '',
      )
    );
  },
  net: (x) => {
    const n = collaborators(x).sort((a, b) => b.closeness - a.closeness);
    return (
      A(`${kick(x, 'tr.net.k')}${head(t(x, 's.net.say'))}`) +
      V(netMap(x)) +
      B(note(`${t(x, 'tr.net.foot')}${n[0] ? ` <span class="tr-hi">${esc(n[0].login)}</span>` : ''}`, 8))
    );
  },
};
