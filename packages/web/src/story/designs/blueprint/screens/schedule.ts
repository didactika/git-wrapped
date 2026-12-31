/** The work programme. */
import type { DesignModule } from '../../designs.types';
import { esc, rv } from '../../../shared/util';
import {
  A,
  V,
  B,
  more,
  chronoKind,
  addDays,
  dayLabel,
  monthName,
  periodMonths,
  streakDots,
} from '../../../screens/parts';
import { fx, sheet, title } from '../art/draw';
import { commits } from '../art/common';
import { sunPath } from '../art/schedule';

export const scheduleScreens: Pick<DesignModule['screens'], 'calendar' | 'streak' | 'clock' | 'chrono'> = {
  calendar: (x) => {
    const days = x.s['calendar.days'];
    const max = Math.max(1, ...Object.values(days));
    const bz = x.s['calendar.busiest'];
    let d = 0;
    const rows = periodMonths(x.b)
      .map((ym) => {
        const [y, m] = ym.split('-').map(Number) as [number, number];
        const len = new Date(Date.UTC(y, m, 0)).getUTCDate();
        let cells = '';
        for (let k = 1; k <= 31; k++) {
          if (k > len) {
            cells += '<i class="q"></i>';
            continue;
          }
          const key = `${ym}-${String(k).padStart(2, '0')}`;
          const c = days[key] ?? 0;
          cells +=
            c > 0
              ? `<button type="button" class="c l${Math.min(4, Math.ceil((c / max) * 4))}${bz?.date === key ? ' top' : ''}" data-d="day:${key}" aria-label="${esc(`${dayLabel(x.locale, key)} · ${commits(x, c)}`)}"></button>`
              : '<i></i>';
        }
        const inMonth = Object.entries(days).reduce((t, [k, v]) => (k.startsWith(ym) ? t + v : t), 0);
        const name = esc(monthName(x.locale, ym).replace('.', ''));
        const head =
          inMonth > 0
            ? `<button type="button" class="mn" data-d="month:${ym}" aria-label="${esc(`${monthName(x.locale, ym)} · ${commits(x, inMonth)}`)}">${name}</button>`
            : `<span class="mn">${name}</span>`;
        return `<div class="mr" style="--i:${d++}">${head}<div class="days">${cells}</div></div>`;
      })
      .join('');
    return (
      A(`${sheet(x.t('bp.calendar.k'))}${title(x.t('bp.calendar.l1'), x.t('bp.calendar.l2'))}`) +
      V(
        `<div class="bp-gantt" data-rove><div class="mr scale" aria-hidden="true"><span class="mn"></span><div class="days">${[1, 8, 15, 22, 29].map((k) => `<span style="grid-column:${k}/span 3">${k}</span>`).join('')}</div></div>${rows}</div>`,
      ) +
      B(
        `<p class="bp-notes fi" style="--i:12"><span>${esc(x.t('s.calendar.days', { n: x.s['volume.activeDays'] }))}</span>${bz ? `<span class="rev">${esc(x.t('s.calendar.busiest'))} ${esc(dayLabel(x.locale, bz.date))} · ${esc(commits(x, bz.commits))}</span>` : ''}</p>`,
      )
    );
  },
  streak: (x) => {
    const n = x.s['streak.longest'];
    const { first, before } = streakDots(n);
    const st0 = x.s['streak.start'];
    const per = 6;
    let courses = '';
    for (let i = first, c = 0; i <= n; c++) {
      // Running bond: every other course starts half a brick in.
      const take = c % 2 ? per - 1 : per;
      let row = '';
      for (let k = 0; k < take && i <= n; k++, i++) {
        const day = st0 ? addDays(st0, i - 1) : '';
        const v = day ? (x.s['calendar.days'][day] ?? 0) : 0;
        const cls = i === n ? ' hot' : '';
        row +=
          v > 0
            ? `<button type="button" class="brick${cls}" style="--i:${i - first}" data-d="day:${day}" aria-label="${esc(`${dayLabel(x.locale, day)} · ${commits(x, v)}`)}">${i}</button>`
            : `<i class="brick${cls}" style="--i:${i - first}">${i}</i>`;
      }
      courses += `<div class="course${c % 2 ? ' odd' : ''}">${row}</div>`;
    }
    const range =
      x.s['streak.start'] && x.s['streak.end']
        ? `${dayLabel(x.locale, x.s['streak.start'])} – ${dayLabel(x.locale, x.s['streak.end'])}`
        : '';
    return (
      A(
        `${sheet(x.t('bp.streak.k'))}<div class="bp-count"><b class="huge" data-count="${n}">${n}</b><span class="say bp-h">${rv(esc(x.t(n === 1 ? 's.streak.day1' : 's.streak.days')), 1)}</span></div>`,
      ) +
      V(
        `<div class="bp-wall">${before ? `<p class="before fi">${esc(x.t('s.streak.before', { n: before }))}</p>` : ''}<div class="courses" data-rove>${courses}</div><div class="footing" aria-hidden="true"></div></div>`,
      ) +
      B(
        `<p class="bp-notes fi" style="--i:8"><span>${esc(x.t('bp.streak.wall'))}</span>${range ? `<span>${esc(range)}</span>` : ''}</p>${more(x, 'streak', 9)}`,
      )
    );
  },
  clock: (x) => {
    const h = x.s['rhythm.hours'];
    const max = Math.max(1, ...h);
    const peak = x.s['rhythm.peakHour'];
    const steps = h
      .map((v, i) => {
        const st = `style="--h:${fx((v / max) * 92)}%;--i:${i}"`;
        const flag =
          i === peak ? `<span class="flag${i > 17 ? ' left' : ''}">${String(i).padStart(2, '0')}:00</span>` : '';
        return v > 0
          ? `<button type="button" class="st${i === peak ? ' pk' : ''}" ${st} data-d="hour:${i}" aria-label="${esc(`${String(i).padStart(2, '0')}:00 · ${commits(x, v)}`)}"><span>${flag}</span></button>`
          : `<i class="st nil" ${st}><span></span></i>`;
      })
      .join('');
    // The ground runs through the stations, one for each hour, from one edge of the sheet to the other.
    const points = [h[0]!, ...h, h[23]!].map(
      (v, i) => [Math.max(0, Math.min(240, i * 10 - 5)), 100 - (v / max) * 92] as const,
    );
    const line = points.map(([px, py], i) => `${i ? 'L' : 'M'}${fx(px)} ${fx(py)}`).join('');
    const soil = points.map(([px, py]) => `${fx(px / 2.4)}% ${fx(py)}%`).join(',');
    return (
      A(`${sheet(x.t('bp.clock.k'))}${title(x.t('bp.clock.l1'), x.t('bp.clock.l2', { h: `${peak}:00` }))}`) +
      V(
        `<div class="bp-terrain"><div class="profile" data-rove><span class="soil" style="--p:polygon(${soil},100% 100%,0 100%)" aria-hidden="true"></span><svg class="crest" viewBox="0 0 240 100" preserveAspectRatio="none" aria-hidden="true">` +
          `<path d="${line}"/></svg>${steps}</div><div class="stations" aria-hidden="true">${[0, 6, 12, 18].map((v) => `<span>${String(v).padStart(2, '0')}</span>`).join('')}<span>24</span></div></div>`,
      ) +
      B(
        `<p class="bp-notes fi" style="--i:8"><span>${esc(x.t('s.clock.night', { v: x.d(x.s['rhythm.nightPct']) }))}</span></p>`,
      )
    );
  },
  chrono: (x) => {
    const kind = chronoKind(x.s);
    const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
    const angle = Math.max(-80, Math.min(80, Math.round(score * 2.4)));
    const pct = Math.round(((angle + 90) / 180) * 100);
    return (
      A(`${sheet(x.t('bp.chrono.k'))}${title(x.t('bp.chrono.l1'), x.t('bp.chrono.' + kind))}`) +
      V(
        `<div class="bp-sunpath">${sunPath(x, angle)}<p class="ro" data-ro="${pct}">${esc(pct >= 50 ? x.t('s.chrono.owlPct', { v: pct }) : x.t('s.chrono.larkPct', { v: 100 - pct }))}</p></div>`,
      ) +
      B(
        `<div class="bp-marks fi" style="--i:6"><p><b>${esc(x.s['rhythm.earliest'] ?? '–')}</b><span>${esc(x.t('s.chrono.earliest'))}</span></p><p><b>${esc(x.s['rhythm.latest'] ?? '–')}</b><span>${esc(x.t('s.chrono.latest'))}</span></p></div>`,
      )
    );
  },
};
