/** Service: season pass, timetable, cab and long line. */
import type { DesignModule } from '../../designs.types';
import { esc } from '../../../shared/util';
import {
  A,
  B,
  V,
  chronoKind,
  dayLabel,
  dd,
  monthName,
  more,
  periodMonths,
  streakDots,
  viewFor,
} from '../../../screens/parts';
import { pct, t, note, pl } from '../art/common';
import { kick, head } from './common';
import { crossing } from '../art/service';

export const serviceScreens: Pick<DesignModule['screens'], 'calendar' | 'clock' | 'chrono' | 'streak'> = {
  calendar: (x) => {
    const days = x.s['calendar.days'];
    const bz = x.s['calendar.busiest'];
    const max = Math.max(1, ...Object.values(days));
    // One line for each month, with a stop for each day that had commits: the busier the month, the longer its line.
    const months = periodMonths(x.b)
      .map((ym, i) => {
        const run = Object.entries(days)
          .filter(([k, c]) => k.startsWith(ym) && c > 0)
          .sort(([a], [b]) => a.localeCompare(b));
        const name = monthName(x.locale, ym).replace('.', '');
        const stops = run
          .map(
            ([key, c]) =>
              `<button type="button" class="h l${Math.min(4, Math.ceil((c / max) * 4))}${bz?.date === key ? ' best' : ''}" data-d="day:${key}" aria-label="${esc(`${dayLabel(x.locale, key)} · ${x.t('u.commits', { n: c })}`)}"></button>`,
          )
          .join('');
        const tag = viewFor(x, `month:${ym}`)
          ? `<button type="button" class="mn" data-d="month:${ym}" aria-label="${esc(monthName(x.locale, ym))}">${esc(name)}</button>`
          : `<span class="mn">${esc(name)}</span>`;
        return `<div class="m c${(i % 6) + 1}">${tag}<span class="way"><span class="run tr-wipe" style="--i:${i};width:${pct((run.length / 31) * 100)}">${stops}</span></span><em>${x.n(run.length)}</em></div>`;
      })
      .join('');
    return (
      A(`${kick(x, 'tr.calendar.k')}${head(t(x, 'tr.calendar.say'))}`) +
      V(`<div class="tr-months" data-rove>${months}</div>`) +
      B(
        note(
          `${t(x, 's.calendar.days', { n: x.s['volume.activeDays'] })}${bz ? `<br>${t(x, 's.calendar.busiest')} <span class="tr-hi">${esc(`${dayLabel(x.locale, bz.date)} · ${x.t('u.commits', { n: bz.commits })}`)}</span>` : ''}`,
          9,
        ),
      )
    );
  },
  clock: (x) => {
    const h = x.s['rhythm.hours'];
    const max = Math.max(1, ...h);
    const peak = x.s['rhythm.peakHour'];
    const row = (i: number) => {
      const v = h[i] ?? 0;
      const marks = v ? Math.max(1, Math.round((v / max) * 10)) : 0;
      const hh = String(i).padStart(2, '0');
      const body = `<span class="hr">${hh}</span><span class="tm" aria-hidden="true">${'<i></i>'.repeat(marks)}</span>`;
      return v > 0
        ? `<button type="button" class="tr-slot tr-in${i === peak ? ' pk' : ''}" style="--i:${i % 12}" data-d="hour:${i}" aria-label="${esc(`${hh}:00 · ${x.t('u.commits', { n: v })}`)}">${body}</button>`
        : `<div class="tr-slot tr-in" style="--i:${i % 12}">${body}</div>`;
    };
    return (
      A(
        `${kick(x, 'tr.clock.k')}${head(t(x, 'tr.clock.say'))}<p class="tr-time tr-pop" style="--i:2">${String(peak).padStart(2, '0')}:00</p>`,
      ) +
      V(
        `<div class="tr-fit"><div class="tr-times" data-rove><div>${Array.from({ length: 12 }, (_, i) => row(i)).join('')}</div><div>${Array.from({ length: 12 }, (_, i) => row(i + 12)).join('')}</div></div></div>`,
      ) +
      B(note(t(x, 's.clock.night', { v: x.d(x.s['rhythm.nightPct']) }), 8))
    );
  },
  chrono: (x) => {
    const kind = chronoKind(x.s);
    const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
    const angle = Math.max(-80, Math.min(80, Math.round(score * 2.4)));
    const p = Math.round(((angle + 90) / 180) * 100);
    const stops = Array.from({ length: 9 }, (_, i) => `<i class="st" style="top:${pct((i + 1) * 10)}"></i>`).join('');
    const end = (cls: string, name: string, key: string, time: string | null, i: number) => {
      const open = time ? dd(x, `hour:${Number(time.slice(0, 2))}`) : '';
      const tag = open ? 'button' : 'div';
      return `<${tag}${open ? ` type="button" aria-label="${esc(`${x.t(name)} · ${x.t(key)}: ${time}`)}"` : ''}${open} class="tr-end ${cls} tr-in" style="--i:${i}"><strong>${t(x, name)}</strong><b>${esc(time ?? '–')}</b><span>${t(x, key)}</span></${tag}>`;
    };
    const read = p >= 50 ? x.t('s.chrono.owlPct', { v: p }) : x.t('s.chrono.larkPct', { v: 100 - p });
    return (
      A(
        `${kick(x, 'tr.chrono.k')}${head(`${t(x, 'tr.chrono.say')} <span class="tr-hi">${t(x, `tr.chrono.${kind}`)}</span>`)}`,
      ) +
      V(
        `<div class="tr-termini"><div class="tr-run" aria-hidden="true"><i class="tr-steel"></i>${stops}<span class="mover" style="--p:${p}"><span class="car"><i></i><i></i></span></span></div>${end('dawn', 's.chrono.endLark', 'tr.chrono.first', x.s['rhythm.earliest'], 4)}` +
          `<p class="tr-here tr-pop" style="--i:6">${esc(read)}</p>${end('night', 's.chrono.endOwl', 'tr.chrono.last', x.s['rhythm.latest'], 5)}</div>`,
      )
    );
  },
  streak: (x) => {
    const n = x.s['streak.longest'];
    const { before } = streakDots(n);
    const s = x.s['streak.start'];
    const e = x.s['streak.end'];
    return (
      A(
        `${kick(x, 'tr.streak.k')}<p class="tr-count tr-pop" style="--i:1">${x.n(n)}</p>${head(t(x, n === 1 ? 'tr.streak.say1' : 'tr.streak.say'), 2)}`,
      ) +
      V(`${before ? note(esc(pl(x, 'tr.streak.before', before)), 3) : ''}${crossing(x)}`) +
      B(
        `${s && e ? `<div class="tr-route tr-in" style="--i:7"><span><small>${t(x, 'tr.from')}</small><b>${esc(dayLabel(x.locale, s))}</b></span><i aria-hidden="true"></i><span><small>${t(x, 'tr.to')}</small><b>${esc(dayLabel(x.locale, e))}</b></span></div>` : ''}${more(x, 'streak', 8)}`,
      )
    );
  },
};
