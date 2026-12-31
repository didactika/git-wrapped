/** Firmament: sphere, wheel, orbit and constellation. */
import type { DesignModule } from '../../designs.types';
import { esc } from '../../../shared/util';
import { A, V, B, dayLabel, more } from '../../../screens/parts';
import { tapVars } from '../../../screens';
import { circle, fig, head, legend, note, star, svg } from '../art/kit';
import { armillary, wheel, orbit, constellation } from '../art/firmament';
import { num } from './common';

export const firmamentScreens: Pick<DesignModule['screens'], 'open' | 'calendar' | 'commits' | 'streak'> = {
  open: (x) =>
    A(
      `<header class="cos-title cos-in" style="--i:0"><p class="cos-k"><span>${esc(x.t('cos.open.k'))}</span></p><p class="cos-say say">${esc(x.t('cos.open.say'))}</p><p class="cos-year huge">${esc(x.b.period.label)}</p></header>`,
    ) +
    V(fig(armillary(x))) +
    B(
      `<div class="cos-by"><p class="cos-in" style="--i:5"><i>${esc(x.t('cos.open.by'))}</i><b>${esc(x.name)}</b></p><p class="cos-foot cos-in" style="--i:7" data-more>` +
        `<span class="on-tap">${esc(x.t('cos.open.foot', tapVars(x)))}</span><span class="on-side">${esc(x.t('cos.open.footSide'))}</span></p></div>`,
    ),
  calendar: (x) => {
    const bz = x.s['calendar.busiest'];
    const key = `<p class="cos-key cos-in" style="--i:5">${[1.6, 2.6, 3.8].map((r, i) => `<span>${svg('-6 -6 12 12', i === 2 ? star(0, 0, 5.6, 'cos-dot', 4, 0.36) : circle(0, 0, r, 'cos-dot'))}</span>`).join('')}<span class="t">${esc(x.t('cos.calendar.key'))}</span></p>`;
    return (
      A(head(x, 'calendar', esc(x.t('cos.calendar.say')))) +
      V(fig(wheel(x))) +
      B(
        key +
          (bz
            ? note(
                `<i>${esc(x.t('cos.calendar.busiest'))}</i> <b class="cos-nw">${esc(`${dayLabel(x.locale, bz.date)} · ${x.t('u.commits', { n: bz.commits })}`)}</b>`,
                7,
                'cos-mark',
              )
            : ''),
      )
    );
  },
  commits: (x) => {
    const { html, best } = orbit(x);
    const n = x.s['volume.commits'];
    return (
      A(
        head(
          x,
          'commits',
          esc(x.t('cos.commits.say')),
          `<p class="cos-big huge" data-replay>${num(x, n)}</p><p class="cos-unit">${esc(x.t(n === 1 ? 'cos.commits.unit1' : 'cos.commits.unit'))}</p>`,
        ),
      ) +
      V(fig(html)) +
      B(
        `<div class="cos-side">${legend([
          ...(x.s['volume.perDay'] > 0
            ? [{ mark: 'I', name: x.t('cos.commits.perDay'), value: x.d(x.s['volume.perDay']) }]
            : []),
          {
            mark: x.s['volume.perDay'] > 0 ? 'II' : 'I',
            name: x.t('cos.commits.repos'),
            value: x.n(x.s['volume.repos']),
          },
          ...(best
            ? [{ mark: x.s['volume.perDay'] > 0 ? 'III' : 'II', name: x.t('cos.commits.best'), value: esc(best) }]
            : []),
        ])}${more(x, 'commits', 7)}</div>`,
      )
    );
  },
  streak: (x) => {
    const n = x.s['streak.longest'];
    const { html, before } = constellation(x);
    const range =
      x.s['streak.start'] && x.s['streak.end']
        ? `${dayLabel(x.locale, x.s['streak.start'])} – ${dayLabel(x.locale, x.s['streak.end'])}`
        : '';
    return (
      A(
        head(
          x,
          'streak',
          esc(x.t('cos.streak.say')),
          `<p class="cos-big huge">${num(x, n)}</p><p class="cos-unit">${esc(x.t(n === 1 ? 's.streak.day1' : 's.streak.days'))}</p>`,
        ),
      ) +
      V(fig(html)) +
      B(
        (before ? note(esc(x.t('s.streak.before', { n: before })), 5) : '') +
          (range ? note(`<b>${esc(range)}</b>`, 6) : '') +
          more(x, 'streak', 7),
      )
    );
  },
};
