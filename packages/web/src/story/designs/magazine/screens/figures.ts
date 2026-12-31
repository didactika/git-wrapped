/** The figures. */
import type { DesignModule } from '../../designs.types';
import type { Ctx } from '../../../shared/ctx';
import { esc } from '../../../shared/util';
import { A, V, B, more, addDays, dayLabel, monthName, streakDots } from '../../../screens/parts';
import { months, kicker, note, headline, em, many } from './common';

const signed = (x: Ctx, v: number): string => `${v >= 0 ? '+' : '−'}${x.n(Math.abs(v))}`;

export const commits: DesignModule['screens']['commits'] = (x) => {
  const all = months(x);
  const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits]));
  const vals = all.map((m) => by.get(m.ym) ?? m.total);
  const best = Math.max(0, ...vals);
  const peak = Math.max(1, ...all.flatMap((m) => m.days.map((d) => d.n)));
  const panels = all
    .map((m, i) => {
      const v = vals[i] as number;
      const bars = m.days
        .map((d, k) =>
          d.n
            ? `<rect x="${k}" y="${(20 - Math.max(1.5, (d.n / peak) * 20)).toFixed(1)}" width=".8" height="${Math.max(1.5, (d.n / peak) * 20).toFixed(1)}"/>`
            : '',
        )
        .join('');
      const inner = `<span class="mz-mn">${esc(monthName(x.locale, m.ym))}</span><b>${x.n(v)}</b><svg viewBox="0 0 31 20" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>`;
      return v > 0
        ? `<button type="button" class="mz-sm${v === best ? ' best' : ''}" style="--i:${i}" data-d="month:${m.ym}" aria-label="${esc(`${monthName(x.locale, m.ym)} · ${x.t('u.commits', { n: v })}`)}">${inner}</button>`
        : `<div class="mz-sm none" style="--i:${i}">${inner}</div>`;
    })
    .join('');
  const total = x.s['volume.commits'];
  const per = x.s['volume.perDay'];
  return (
    A(
      `${kicker(x, 'mz.commits.k')}<div class="mz-figure"><p class="mz-lead fi">${esc(x.t('s.commits.say'))}</p>` +
        `<p class="huge" data-replay><span data-count="${total}">${x.n(total)}</span></p>` +
        `<p class="mz-unit fi" style="--i:2">${esc(x.t(total === 1 ? 'mz.commit' : 'mz.commitsWord'))}<sup>*</sup></p></div>`,
    ) +
    V(
      `<div class="mz-smalls" data-rove>${panels}</div><p class="mz-caption fi" style="--i:6">${esc(x.t('mz.commits.fig'))}</p>`,
    ) +
    B(
      `${note(`<sup>*</sup> ${per > 0 ? `${esc(x.t('s.commits.perDay', { v: x.d(per) }))} · ` : ''}${esc(x.t('s.commits.repos', { n: x.s['volume.repos'] }))}`, 7)}${more(x, 'commits', 8)}`,
    )
  );
};

export const calendar: DesignModule['screens']['calendar'] = (x) => {
  const all = months(x);
  const peak = Math.max(1, ...all.flatMap((m) => m.days.map((d) => d.n)));
  const bz = x.s['calendar.busiest'];
  let d = 0;
  const rows = all
    .map((m) => {
      const cells = Array.from({ length: 31 }, (_, i) => {
        const day = m.days[i];
        if (!day) return '<s></s>';
        if (!day.n) return '<i></i>';
        const l = Math.min(4, Math.ceil((day.n / peak) * 4));
        return `<button type="button" class="c l${l}${bz?.date === day.key ? ' best' : ''}" style="--d:${d++}" data-d="day:${day.key}" aria-label="${esc(`${dayLabel(x.locale, day.key)} · ${x.t('u.commits', { n: day.n })}`)}"></button>`;
      }).join('');
      const name = esc(monthName(x.locale, m.ym).replace('.', ''));
      const head =
        m.total > 0
          ? `<button type="button" class="mn" data-d="month:${m.ym}" aria-label="${esc(`${monthName(x.locale, m.ym)} · ${x.t('u.commits', { n: m.total })}`)}">${name}</button>`
          : `<small class="mn">${name}</small>`;
      return `<div class="mz-row">${head}${cells}</div>`;
    })
    .join('');
  const scale = `<div class="mz-row mz-scale" aria-hidden="true"><small></small>${Array.from({ length: 31 }, (_, i) => `<small>${i % 7 === 0 ? i + 1 : ''}</small>`).join('')}</div>`;
  return (
    A(`${kicker(x, 'mz.calendar.k')}${headline([esc(x.t('mz.calendar.l1')), em(esc(x.t('mz.calendar.l2')))])}`) +
    V(`<div class="mz-almanac" data-rove>${scale}${rows}</div>`) +
    B(
      `<div class="mz-facts fi" style="--i:6"><p><b>${x.n(x.s['volume.activeDays'])}</b>` +
        `<span>${esc(x.t(x.s['volume.activeDays'] === 1 ? 'mz.calendar.day' : 'mz.calendar.days'))}</span></p>${bz ? `<p class="mz-best">` + `<b>${esc(dayLabel(x.locale, bz.date))}</b>` + `<span>${esc(x.t('mz.calendar.best'))} · ${esc(x.t('u.commits', { n: bz.commits }))}</span></p>` : ''}</div>`,
    )
  );
};

export const streak: DesignModule['screens']['streak'] = (x) => {
  const n = x.s['streak.longest'];
  const { first, before } = streakDots(n);
  const start = x.s['streak.start'];
  const stroke = (i: number): string => {
    const day = start ? addDays(start, i - 1) : '';
    const v = day ? (x.s['calendar.days'][day] ?? 0) : 0;
    const cls = `t${(i - first) % 5}${i === n ? ' last' : ''}`;
    return v > 0
      ? `<button type="button" class="${cls}" style="--i:${i - first}" data-d="day:${day}" aria-label="${esc(`${dayLabel(x.locale, day)} · ${x.t('u.commits', { n: v })}`)}"></button>`
      : `<i class="${cls}" style="--i:${i - first}"></i>`;
  };
  let groups = '';
  for (let i = first; i <= n; i += 5)
    groups += `<div class="mz-five">${Array.from({ length: Math.min(5, n - i + 1) }, (_, k) => stroke(i + k)).join('')}</div>`;
  const range =
    x.s['streak.start'] && x.s['streak.end']
      ? `${dayLabel(x.locale, x.s['streak.start'])} – ${dayLabel(x.locale, x.s['streak.end'])}`
      : '';
  return (
    A(
      `${kicker(x, 'mz.streak.k')}<div class="mz-serial"><p class="huge"><span data-count="${n}">${x.n(n)}</span></p><p class="mz-unit fi">${esc(x.t(n === 1 ? 's.streak.day1' : 's.streak.days'))}</p></div>`,
    ) +
    V(
      `${before ? `<p class="mz-before fi">${esc(many(x, 'mz.streak.before', before))}</p>` : ''}<div class="mz-tally" data-rove>${groups}</div>`,
    ) +
    B(
      `<p class="mz-note fi" style="--i:6">${esc(x.t('mz.streak.note'))}${range ? ` <span>${esc(range)}</span>` : ''}</p>${more(x, 'streak', 7)}`,
    )
  );
};

export const lines: DesignModule['screens']['lines'] = (x) => {
  const a = x.s['volume.additions'];
  const d = x.s['volume.deletions'];
  const rows = 14;
  // The page of proofs: of its fourteen lines, as many are struck through as deleted lines there are among all the changed.
  const struck = d > 0 ? Math.max(1, Math.min(a > 0 ? rows - 1 : rows, Math.round((d / (a + d)) * rows))) : 0;
  const widths = [96, 88, 100, 72, 93, 84, 98, 58, 90, 97, 80, 94, 86, 66];
  const text = widths
    .map((w, i) => {
      const out = Math.floor(((i + 1) * struck) / rows) > Math.floor((i * struck) / rows);
      return `<span class="mz-line${out ? ' out' : ''}${i === 0 || i === 8 ? ' indent' : ''}" style="--w:${w}%;--i:${i}"><i></i></span>`;
    })
    .join('');
  const long = Math.max(x.n(a).length, x.n(d).length) > 7;
  return (
    A(`${kicker(x, 'mz.lines.k')}${headline([esc(x.t('mz.lines.l1')), em(esc(x.t('mz.lines.l2')))])}`) +
    V(`<div class="mz-proof" aria-hidden="true">${text}</div>`) +
    B(
      `<div class="mz-marks${long ? ' long' : ''}"><p class="add fi" style="--i:4">` +
        `<b data-count="${a}" data-pre="+">+${x.n(a)}</b><span>${esc(x.t('mz.lines.added'))}</span></p>` +
        `<p class="del fi" style="--i:5"><b data-count="${d}" data-pre="−">−${x.n(d)}</b>` +
        `<span>${esc(x.t('mz.lines.deleted'))}</span></p></div>${note(`${esc(x.t('s.lines.net'))} <b>${signed(x, x.s['volume.net'])}</b>`, 6)}${more(x, 'lines', 7)}`,
    )
  );
};
