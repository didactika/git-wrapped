/** The run. */
import type { DesignModule } from '../../designs.types';
import { esc } from '../../../shared/util';
import { A, V, B, more, addDays, dayLabel, monthName, periodMonths, streakDots } from '../../../screens/parts';
import { clamp, f2, figure, kicker, headline, fact } from './common';

export const runScreens: Pick<DesignModule['screens'], 'lines' | 'commits' | 'calendar' | 'streak'> = {
  lines: (x) => {
    const a = x.s['volume.additions'];
    const d = x.s['volume.deletions'];
    const net = x.s['volume.net'];
    const share = a + d > 0 ? clamp(a / (a + d), 0.32, 0.68) : 0.5;
    const side = (cls: string, value: string, text: string, grow: number) =>
      `<div class="po-field ${cls}" style="--g:${f2(grow)}">${figure(value)}<span>${esc(text)}</span></div>`;
    return (
      A(`${kicker(x.t('s.lines.k'))}${headline(esc(x.t('po.lines.l1')), esc(x.t('po.lines.l2')))}`) +
      V(
        `<div class="po-fields">${side('po-add', `+${x.n(a)}`, x.t('s.lines.added'), share)}${side('po-del', `−${x.n(d)}`, x.t('s.lines.deleted'), 1 - share)}</div>`,
      ) +
      B(
        `<p class="po-net"><span>${esc(x.t('s.lines.net'))}</span> <b>${net >= 0 ? '+' : '−'}${x.n(Math.abs(net))}</b></p>${more(x, 'lines', 6)}`,
      )
    );
  },
  commits: (x) => {
    const n = x.s['volume.commits'];
    const months = periodMonths(x.b);
    const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits]));
    const max = Math.max(1, ...months.map((m) => by.get(m) ?? 0));
    const rows = months
      .map((m, i) => {
        const v = by.get(m) ?? 0;
        const inner = `<span class="po-mn">${esc(monthName(x.locale, m).replace('.', ''))}</span><span class="po-track"><i style="--w:${v ? Math.max(2, (v / max) * 100).toFixed(1) : 0}%;--i:${i}"></i></span><span class="po-mv">${v ? x.n(v) : ''}</span>`;
        return v > 0
          ? `<button type="button" class="po-row${v === max ? ' po-top' : ''}" data-d="month:${m}" aria-label="${esc(`${monthName(x.locale, m)} · ${x.t('u.commits', { n: v })}`)}">${inner}</button>`
          : `<div class="po-row">${inner}</div>`;
      })
      .join('');
    return (
      A(
        `${kicker(x.t('s.commits.k'))}<div class="po-total" data-replay>${figure(x.n(n))}</div>${headline(esc(x.t(n === 1 ? 'po.commits.one' : 'po.commits.many')))}`,
      ) +
      V(`<div class="po-rows" data-rove>${rows}</div>`) +
      B(
        `<p class="po-foot">${x.s['volume.perDay'] > 0 ? `<span>${esc(x.t('s.commits.perDay', { v: x.d(x.s['volume.perDay']) }))}</span>` : ''}<span>${esc(x.t('s.commits.repos', { n: x.s['volume.repos'] }))}</span></p>${more(x, 'commits', 8)}`,
      )
    );
  },
  calendar: (x) => {
    const days = x.s['calendar.days'];
    const max = Math.max(1, ...Object.values(days));
    const bz = x.s['calendar.busiest'];
    const months = periodMonths(x.b)
      .map((ym, k) => {
        const [y, m] = ym.split('-').map(Number) as [number, number];
        const len = new Date(Date.UTC(y, m, 0)).getUTCDate();
        let total = 0;
        let cells = '';
        for (let day = 1; day <= 31; day++) {
          const key = `${ym}-${String(day).padStart(2, '0')}`;
          const c = day <= len ? (days[key] ?? 0) : 0;
          total += c;
          cells +=
            c > 0
              ? `<button type="button" class="po-day${bz?.date === key ? ' po-best' : ''}" style="--s:${f2(0.3 + 0.7 * Math.sqrt(c / max))}" data-d="day:${key}" aria-label="${esc(`${dayLabel(x.locale, key)} · ${x.t('u.commits', { n: c })}`)}"></button>`
              : `<i class="${day <= len ? 'po-day' : 'po-day po-none'}"></i>`;
        }
        const name = monthName(x.locale, ym).replace('.', '');
        const head =
          total > 0
            ? `<button type="button" class="po-mh" data-d="month:${ym}" aria-label="${esc(`${monthName(x.locale, ym)} · ${x.t('u.commits', { n: total })}`)}">${esc(name)}</button>`
            : `<span class="po-mh">${esc(name)}</span>`;
        return `<div class="po-month" style="--i:${k}">${head}${cells}</div>`;
      })
      .join('');
    return (
      A(`${kicker(x.t('s.calendar.k'))}${headline(esc(x.t('po.calendar.l1')), esc(x.t('po.calendar.l2')))}`) +
      V(`<div class="po-matrix" data-rove>${months}</div>`) +
      B(
        `<div class="po-facts">${fact(x.n(x.s['volume.activeDays']), esc(x.t('s.share.days')))}${bz ? fact(esc(dayLabel(x.locale, bz.date)), `${esc(x.t('s.calendar.busiest'))} ${esc(x.t('u.commits', { n: bz.commits }))}`) : ''}</div>`,
      )
    );
  },
  streak: (x) => {
    const n = x.s['streak.longest'];
    const { first, before } = streakDots(n);
    const start = x.s['streak.start'];
    const days = x.s['calendar.days'];
    const list = Array.from({ length: Math.max(0, n - first + 1) }, (_, k) =>
      start ? addDays(start, first + k - 1) : '',
    );
    const max = Math.max(1, ...list.map((d) => days[d] ?? 0));
    const stripes = list
      .map((day, k) => {
        const c = days[day] ?? 0;
        const st = `style="--h:${(44 + 56 * (c / max)).toFixed(1)}%;--i:${k}"`;
        return c > 0
          ? `<button type="button" class="po-stripe" ${st} data-d="day:${day}" aria-label="${esc(`${dayLabel(x.locale, day)} · ${x.t('u.commits', { n: c })}`)}"></button>`
          : `<i class="po-stripe" ${st}></i>`;
      })
      .join('');
    const range =
      start && x.s['streak.end'] ? `${dayLabel(x.locale, start)} – ${dayLabel(x.locale, x.s['streak.end'])}` : '';
    return (
      A(
        `${kicker(x.t('s.streak.k'))}<div class="po-total" data-replay>${figure(x.n(n))}</div>${headline(esc(x.t(n === 1 ? 'po.streak.one' : 'po.streak.many')))}`,
      ) +
      V(`<div class="po-stripes" data-rove>${stripes}</div>`) +
      B(
        `<p class="po-foot">${range ? `<span>${esc(range)}</span>` : ''}${before ? `<span>${esc(x.t('s.streak.before', { n: before }))}</span>` : ''}</p>${more(x, 'streak', 6)}`,
      )
    );
  },
};
