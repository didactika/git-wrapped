/** The groove: waveform, reels, equaliser and meter. */
import { esc } from '../../../shared/util';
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
import type { Ctx } from '../../../shared/ctx';
import { arc, polar, reel } from '../art/drawings';
import { dayName, tag, say, note, figure, chip, hi } from './common';

const commitsOn = (x: Ctx, day: string): number => x.s['calendar.days'][day] ?? 0;

/** The year as a sound wave: a bar for each day, as tall as what was done in it. */
export function calendar(x: Ctx): string {
  const days = x.s['calendar.days'];
  const max = Math.max(1, ...Object.values(days));
  const bz = x.s['calendar.busiest'];
  const months = periodMonths(x.b)
    .map((ym, m) => {
      const [y, mm] = ym.split('-').map(Number) as [number, number];
      const last = new Date(Date.UTC(y, mm, 0)).getUTCDate();
      let total = 0;
      let bars = '';
      for (let k = 1; k <= last; k++) {
        const key = `${ym}-${String(k).padStart(2, '0')}`;
        const c = days[key] ?? 0;
        total += c;
        bars +=
          c > 0
            ? `<button type="button" class="vn-bar${bz?.date === key ? ' top' : ''}" style="--h:${(0.14 + 0.86 * Math.sqrt(c / max)).toFixed(3)}" data-d="day:${key}" aria-label="${dayName(x, key, c)}"></button>`
            : '<i class="vn-bar none"></i>';
      }
      const name = esc(monthName(x.locale, ym));
      const head =
        total > 0
          ? `<button type="button" class="vn-mn" data-d="month:${ym}" aria-label="${esc(`${monthName(x.locale, ym)} · ${x.t('u.commits', { n: total })}`)}">${name}</button>`
          : `<span class="vn-mn">${name}</span>`;
      return `<div class="vn-month" style="--i:${m}"><div class="vn-wave">${bars}</div>${head}</div>`;
    })
    .join('');
  return (
    A(`${tag(x.t('vn.cal.k'))}${say(esc(x.t('s.calendar.say')))}`) +
    V(`<div class="vn-waves" data-rove>${months}</div>`) +
    B(
      note(
        `${esc(x.t('s.calendar.days', { n: x.s['volume.activeDays'] }))}${bz ? `<br>${esc(x.t('s.calendar.busiest'))} <b class="vn-hi">${esc(dayLabel(x.locale, bz.date))} · ${esc(x.t('u.commits', { n: bz.commits }))}</b>` : ''}`,
        8,
      ),
    )
  );
}

/** Open reels: the tape between them has a mark for each day of the run. */
export function streak(x: Ctx): string {
  const n = x.s['streak.longest'];
  const { first, before } = streakDots(n);
  const start = x.s['streak.start'];
  let cells = '';
  for (let i = first; i <= n; i++) {
    const day = start ? addDays(start, i - 1) : '';
    const v = day ? commitsOn(x, day) : 0;
    const cls = `vn-frame${i === n ? ' now' : ''}`;
    const inner = `<span>${x.n(i)}</span>`;
    cells +=
      v > 0
        ? `<button type="button" class="${cls}" style="--i:${i - first}" data-d="day:${day}" aria-label="${dayName(x, day, v)}">${inner}</button>`
        : `<i class="${cls}" style="--i:${i - first}">${inner}</i>`;
  }
  const range =
    start && x.s['streak.end'] ? `${dayLabel(x.locale, start)} – ${dayLabel(x.locale, x.s['streak.end'])}` : '';
  return (
    A(
      `${tag(x.t('vn.streak.k'))}<div class="vn-score fi" style="--i:1">${figure(x.n(n))}<p class="vn-unit">${esc(x.t(n === 1 ? 's.streak.day1' : 's.streak.days'))}</p></div>`,
    ) +
    V(
      `<div class="vn-deck"><div class="vn-reels" aria-hidden="true">${reel(0.25)}<span></span>${reel(0.85)}<svg class="vn-path" viewBox="0 0 100 40" preserveAspectRatio="none"><path d="M10 31L32 37H68L87 35"/></svg><i class="vn-head"></i></div><div class="vn-strip" data-rove>${cells}</div></div>`,
    ) +
    B(
      `${before ? note(esc(x.t('s.streak.before', { n: before })), 6) : ''}${range ? note(chip(range), 7) : ''}${more(x, 'streak', 8)}`,
    )
  );
}

/** A spectrum of the day: a column of lamps for each hour, in two banks of twelve. */
export function clock(x: Ctx): string {
  const h = x.s['rhythm.hours'];
  const max = Math.max(1, ...h);
  const peak = x.s['rhythm.peakHour'];
  const STEPS = 9;
  const column = (v: number, i: number) => {
    const lit = v > 0 ? Math.max(1, Math.round((v / max) * STEPS)) : 0;
    const inner = `<span class="vn-lamps" aria-hidden="true">${Array.from({ length: STEPS }, (_, k) => `<i${STEPS - k <= lit ? ' class="on"' : ''}></i>`).join('')}</span><span class="vn-hh">${String(i).padStart(2, '0')}</span>`;
    const cls = `vn-col${i === peak ? ' pk' : ''}`;
    return v > 0
      ? `<button type="button" class="${cls}" style="--i:${i}" data-d="hour:${i}" aria-label="${String(i).padStart(2, '0')}:00 · ${esc(x.t('u.commits', { n: v }))}">${inner}</button>`
      : `<i class="${cls}" style="--i:${i}">${inner}</i>`;
  };
  const bank = (from: number) =>
    `<div class="vn-bank">${h
      .slice(from, from + 12)
      .map((v, i) => column(v, from + i))
      .join('')}</div>`;
  return (
    A(
      `${tag(x.t('vn.clock.k'))}${say(esc(x.t('s.clock.l1')))}<div class="vn-score fi" style="--i:2">${figure(`${peak}:00`)}</div>`,
    ) +
    V(
      `<div class="vn-receiver"><div class="vn-window" data-rove>${bank(0)}${bank(12)}</div><div class="vn-knobs" aria-hidden="true"><i></i><i></i><b></b><i></i><i></i></div></div>`,
    ) +
    B(note(esc(x.t('s.clock.night', { v: x.d(x.s['rhythm.nightPct']) }))))
  );
}

/** A meter with a needle, from the early morning to the night. */
export function chrono(x: Ctx): string {
  const kind = chronoKind(x.s);
  const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
  const angle = Math.max(-80, Math.min(80, Math.round(score * 2.4)));
  const pct = Math.round(((angle + 90) / 180) * 100);
  const ticks = Array.from({ length: 19 }, (_, i) => {
    const a = -90 + i * 10;
    const [x1, y1] = polar(100, 100, i % 3 ? 76 : 72, a);
    const [x2, y2] = polar(100, 100, 82, a);
    return `<path class="tick${a >= 40 ? ' red' : ''}" d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}"/>`;
  }).join('');
  const meter =
    `<svg class="gauge vn-meter" viewBox="0 0 200 118" data-drag="chrono" role="img" aria-label="${esc(x.t('s.chrono.alt'))}">` +
    `<path class="scale" d="${arc(100, 100, 82, -90, 40)}"/><path class="scale red" d="${arc(100, 100, 82, 40, 90)}"/>${ticks}` +
    `<text x="100" y="52" text-anchor="middle">VU</text><text x="4" y="115">${esc(x.t('s.chrono.endLark'))}</text><text x="196" y="115" text-anchor="end">${esc(x.t('s.chrono.endOwl'))}</text>` +
    `<g class="needle" data-angle="${angle}" style="--a:${angle}deg"><path d="M98.6 100L99.6 26H100.4L101.4 100Z"/></g><circle class="pin" cx="100" cy="100" r="8"/></svg>`;
  return (
    A(`${tag(x.t('vn.chrono.k'))}${say(`${esc(x.t('s.chrono.l1'))} ${hi(esc(x.t(`s.chrono.${kind}`)))}`)}`) +
    V(
      `<div class="vn-vu"><div class="vn-glass">${meter}</div><p class="ro vn-ro">${esc(pct >= 50 ? x.t('s.chrono.owlPct', { v: pct }) : x.t('s.chrono.larkPct', { v: 100 - pct }))}</p></div>`,
    ) +
    B(
      `<div class="vn-labels fi" style="--i:7"><p><b>${esc(x.s['rhythm.earliest'] ?? '–')}</b><span>${esc(x.t('s.chrono.earliest'))}</span></p><p><b>${esc(x.s['rhythm.latest'] ?? '–')}</b><span>${esc(x.t('s.chrono.latest'))}</span></p></div>`,
    )
  );
}
