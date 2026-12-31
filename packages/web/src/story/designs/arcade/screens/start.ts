/** The first levels: title, combo, score and the level map. */
import { esc } from '../../../shared/util';
import { A, V, B, more, addDays, dayLabel, monthName, periodMonths, streakDots } from '../../../screens/parts';
import { tapVars } from '../../../screens';
import type { Ctx } from '../../../shared/ctx';
import { sprite } from '../art/pixel';
import { landscape, COIN, CROWN, FLAG, HERO, STAR } from '../art';
import { tag, big, dayName, note, chip, share1, say } from './common';

/** A sign for a day with commits or, without any, a plain block. */
const commitsOn = (x: Ctx, day: string): number => x.s['calendar.days'][day] ?? 0;

export function open(x: Ctx): string {
  const l1 = x.t('s.open.l1');
  const l2 = `${x.t('s.open.l2')} ${x.t('s.open.l3')}`;
  return (
    A(
      `${tag(x.t('s.open.k', { name: x.name }), STAR)}<h4 class="ar-title">${big([l1, l2], 'ar-titlepx')}</h4><p class="ar-year">${big(x.b.period.label, 'ar-yearpx')}</p>`,
    ) +
    V(`<div class="ar-land">${landscape('ar-tall', 96, 112)}${landscape('ar-long', 208, 112)}</div>`) +
    B(
      `<p class="ar-start fi" data-more style="--i:5"><span class="on-tap">${esc(x.t('s.open.foot', tapVars(x)))}</span><span class="on-side">${esc(x.t('s.open.footSide'))}</span></p>`,
    )
  );
}

/**
 * The combo: a climb with a step for each day and the hero at the top. On a phone it zigzags up in short flights; on a wide
 * stage it is one long staircase.
 */
export function streak(x: Ctx): string {
  const n = x.s['streak.longest'];
  const { first, before } = streakDots(n);
  const start = x.s['streak.start'];
  const m = n - first + 1;
  const flight = Math.min(8, Math.max(4, m));
  let steps = '';
  for (let i = first; i <= n; i++) {
    const k = i - first;
    const day = start ? addDays(start, i - 1) : '';
    const v = day ? commitsOn(x, day) : 0;
    const p = k % flight;
    const col = Math.floor(k / flight) % 2 ? flight - 1 - p : p;
    const last = i === n;
    const mark = last || k === 0 || i % 10 === 0;
    const inner = `${last ? sprite(HERO, 'ar-runner') : ''}<span class="ar-num${mark ? ' mark' : ''}">${x.n(i)}</span>`;
    const cls = `ar-step${last ? ' hot' : ''}`;
    const place = `--k:${k};--c:${col};--i:${k}`;
    steps +=
      v > 0
        ? `<button type="button" class="${cls}" style="${place}" data-d="day:${day}" aria-label="${dayName(x, day, v)}">${inner}</button>`
        : `<i class="${cls}" style="${place}">${inner}</i>`;
  }
  const range =
    start && x.s['streak.end'] ? `${dayLabel(x.locale, start)} – ${dayLabel(x.locale, x.s['streak.end'])}` : '';
  return (
    A(
      `${tag(x.t('s.streak.k'), FLAG)}<div class="ar-score"><div class="ar-huge">${big(x.n(n), 'ar-hugepx')}</div><p class="ar-unit">${esc(x.t(n === 1 ? 's.streak.day1' : 's.streak.days'))}</p></div>`,
    ) +
    V(`<div class="ar-road" style="--m:${Math.max(4, m)};--flight:${flight}" data-rove>${steps}</div>`) +
    B(
      `${before ? note(esc(x.t('s.streak.before', { n: before })), 6) : ''}${range ? note(chip(range), 7) : ''}${more(x, 'streak', 8)}`,
    )
  );
}

/** The score: a prize block for each month, with more coins over it the more was done. */
export function commits(x: Ctx): string {
  const total = x.s['volume.commits'];
  const months = periodMonths(x.b);
  const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits]));
  const vals = months.map((m) => by.get(m) ?? 0);
  const max = Math.max(1, ...vals);
  const blocks = months
    .map((m, i) => {
      const v = vals[i]!;
      const best = v === max && v > 0;
      const coins = `<span class="ar-coins" aria-hidden="true">${sprite(COIN).repeat(share1(v, max, 5))}</span>`;
      const name = esc(monthName(x.locale, m));
      const box = `${coins}<span class="ar-q">${best ? sprite(STAR, 'ar-peak') : ''}<b>${x.n(v)}</b></span><small>${name}</small>`;
      return v > 0
        ? `<button type="button" class="ar-box${best ? ' pk' : ''}" style="--i:${i}" data-d="month:${m}" aria-label="${name} · ${esc(x.t('u.commits', { n: v }))}">${box}</button>`
        : `<i class="ar-box none" style="--i:${i}">${box}</i>`;
    })
    .join('');
  return (
    A(
      `${tag(x.t('s.commits.k'), COIN)}<div class="ar-score">${say(esc(x.t('s.commits.say')), 0)}<div class="ar-huge" data-replay>${big(x.n(total), 'ar-hugepx')}</div><p class="ar-unit">${esc(total === 1 ? x.t('ar.commit') : x.t('u.commitsWord'))}</p></div>`,
    ) +
    V(`<div class="ar-boxes" data-rove>${blocks}</div>`) +
    B(
      `<p class="ar-chips fi" style="--i:7">${x.s['volume.perDay'] > 0 ? chip(x.t('s.commits.perDay', { v: x.d(x.s['volume.perDay']) })) : ''}${chip(x.t('s.commits.repos', { n: x.s['volume.repos'] }))}</p>${more(x, 'commits', 8)}`,
    )
  );
}

/** The places of a winding road of \`cols\` tiles for pieces of the given widths, never splitting one across a turn. */
function road(widths: number[], cols: number): { c: number; r: number; turn: boolean }[] {
  let at_ = 0;
  const places = widths.map((w) => {
    if ((at_ % cols) + w > cols) at_ += cols - (at_ % cols);
    const r = Math.floor(at_ / cols);
    const p = at_ % cols;
    at_ += w;
    return { c: (r % 2 ? cols - p - w : p) + 1, r: r + 1, turn: p + w === cols };
  });
  if (places.length) places[places.length - 1]!.turn = false;
  return places;
}

/** The level map: the whole period as one winding road, a sign where each month begins and a tile for each day. */
export function calendar(x: Ctx): string {
  const days = x.s['calendar.days'];
  const max = Math.max(1, ...Object.values(days));
  const bz = x.s['calendar.busiest'];
  const pieces: { w: number; cls: string; tag: 'button' | 'i'; attrs: string; inner: string }[] = [];
  for (const ym of periodMonths(x.b)) {
    const [y, m] = ym.split('-').map(Number) as [number, number];
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const total = Object.entries(days)
      .filter(([k]) => k.startsWith(ym))
      .reduce((t, [, v]) => t + v, 0);
    const name = monthName(x.locale, ym);
    pieces.push({
      w: 2,
      cls: 'mn',
      tag: total > 0 ? 'button' : 'i',
      attrs:
        total > 0 ? ` data-d="month:${ym}" aria-label="${esc(`${name} · ${x.t('u.commits', { n: total })}`)}"` : '',
      inner: esc(name),
    });
    for (let k = 1; k <= last; k++) {
      const key = `${ym}-${String(k).padStart(2, '0')}`;
      const c = days[key] ?? 0;
      const top = bz?.date === key;
      pieces.push({
        w: 1,
        cls: `t l${c === 0 ? 0 : Math.min(4, Math.ceil((c / max) * 4))}${top ? ' top' : ''}`,
        tag: c > 0 ? 'button' : 'i',
        attrs: c > 0 ? ` data-d="day:${key}" aria-label="${dayName(x, key, c)}"` : '',
        inner: top ? sprite(CROWN, 'ar-crown') : '',
      });
    }
  }
  const widths = pieces.map((p) => p.w);
  const narrow = road(widths, 19);
  const wide = road(widths, 34);
  const tiles = pieces
    .map((p, i) => {
      const a = narrow[i]!;
      const b = wide[i]!;
      const cls = `${p.cls}${a.turn ? ' turn' : ''}${b.turn ? ' wturn' : ''}`;
      return `<${p.tag}${p.tag === 'button' ? ' type="button"' : ''} class="${cls}" style="--c:${a.c};--r:${a.r};--wc:${b.c};--wr:${b.r};--s:${p.w};--d:${i}"${p.attrs}>${p.inner}</${p.tag}>`;
    })
    .join('');
  return (
    A(`${tag(x.t('s.calendar.k'), CROWN)}${say(esc(x.t('s.calendar.say')), 0)}`) +
    V(`<div class="ar-path" data-rove>${tiles}</div>`) +
    B(
      `<p class="ar-note fi" style="--i:8">${esc(x.t('s.calendar.days', { n: x.s['volume.activeDays'] }))}${bz ? `<br>${esc(x.t('s.calendar.busiest'))} <b class="ar-hl">${esc(dayLabel(x.locale, bz.date))} · ${esc(x.t('u.commits', { n: bz.commits }))}</b>` : ''}</p>`,
    )
  );
}
