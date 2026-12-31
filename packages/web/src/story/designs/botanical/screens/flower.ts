/** In flower: meadow, climber, frond and leaning flower. */
import type { DesignModule } from '../../designs.types';
import { esc, rv } from '../../../shared/util';
import { A, V, B, more, chronoKind, dayLabel, periodMonths, streakDots } from '../../../screens/parts';
import { head, both } from './common';
import { flowerHead, shoot, frond, leaning, rootsUnder } from '../art/flower';
import { commits } from '../art/common';

export const flowerScreens: Pick<DesignModule['screens'], 'calendar' | 'streak' | 'clock' | 'chrono'> = {
  calendar: (x) => {
    const days = x.s['calendar.days'];
    const max = Math.max(1, ...Object.values(days));
    const bz = x.s['calendar.busiest'];
    return (
      A(head(x, 'bo.calendar.k', x.t('bo.calendar.l1'), x.t('bo.calendar.l2'))) +
      V(
        `<div class="bo-meadow" data-rove>${periodMonths(x.b)
          .map((ym) => flowerHead(x, ym, max))
          .join('')}</div>`,
      ) +
      B(
        `<p class="bo-notes fi" style="--i:8"><span>${esc(x.t('s.calendar.days', { n: x.s['volume.activeDays'] }))}</span>${bz ? `<span class="ringed">${esc(x.t('s.calendar.busiest'))} ${esc(dayLabel(x.locale, bz.date))} · ${esc(commits(x, bz.commits))}</span>` : ''}</p>`,
      )
    );
  },
  streak: (x) => {
    const n = x.s['streak.longest'];
    const { before } = streakDots(n);
    const range =
      x.s['streak.start'] && x.s['streak.end']
        ? `${dayLabel(x.locale, x.s['streak.start'])} – ${dayLabel(x.locale, x.s['streak.end'])}`
        : '';
    return (
      A(
        `<p class="bo-k fi"><span>${esc(x.t('bo.streak.k'))}</span></p><div class="bo-count"><b class="huge" data-count="${n}">${x.n(n)}</b><h4 class="say bo-h">${rv(`<em>${esc(x.t(n === 1 ? 's.streak.day1' : 's.streak.days'))}</em>`, 1)}</h4></div>`,
      ) +
      V(
        `<div class="bo-climb" data-rove>${before ? `<p class="bo-note before fi">${esc(x.t('s.streak.before', { n: before }))}</p>` : ''}${both(shoot(x, false), shoot(x, true))}</div>`,
      ) +
      B(
        `<p class="bo-notes fi" style="--i:8"><span>${esc(x.t('bo.streak.one'))}</span>${range ? `<span>${esc(range)}</span>` : ''}</p>${more(x, 'streak', 9)}`,
      )
    );
  },
  clock: (x) => {
    const peak = x.s['rhythm.peakHour'];
    return (
      A(head(x, 'bo.clock.k', x.t('bo.clock.l1'), x.t('bo.clock.l2', { h: `${peak}:00` }))) +
      V(`<div class="bo-fronds" data-rove>${both(frond(x, false), frond(x, true))}</div>`) +
      B(
        `<p class="bo-notes fi" style="--i:8"><span>${esc(x.t('s.clock.night', { v: x.d(x.s['rhythm.nightPct']) }))}</span></p>`,
      )
    );
  },
  chrono: (x) => {
    const kind = chronoKind(x.s);
    const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
    const angle = Math.max(-80, Math.min(80, Math.round(score * 2.4)));
    const pct = Math.round(((angle + 90) / 180) * 100);
    return (
      A(head(x, 'bo.chrono.k', x.t('bo.chrono.l1'), x.t('bo.chrono.' + kind))) +
      V(
        `<div class="bo-lean">${leaning(x, angle)}${rootsUnder(x)}<p class="bo-ends" aria-hidden="true">` +
          `<span>${esc(x.t('s.chrono.endLark'))}</span><span>${esc(x.t('s.chrono.endOwl'))}</span></p><p class="ro" data-ro="${pct}">${esc(pct >= 50 ? x.t('s.chrono.owlPct', { v: pct }) : x.t('s.chrono.larkPct', { v: 100 - pct }))}</p></div>`,
      ) +
      B(
        `<div class="bo-hours fi" style="--i:6"><p><b>${esc(x.s['rhythm.earliest'] ?? '–')}</b><span>${esc(x.t('s.chrono.earliest'))}</span></p><p><b>${esc(x.s['rhythm.latest'] ?? '–')}</b><span>${esc(x.t('s.chrono.latest'))}</span></p></div>`,
      )
    );
  },
};
