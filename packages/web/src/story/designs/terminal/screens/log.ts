/** The log. */
import type { DesignModule } from '../../designs.types';
import { esc } from '../../../shared/util';
import { addDays, dayLabel, monthName, periodMonths, streakDots } from '../../../screens/parts';
import { blocks } from '../art/glyphs';
import { screen, head, mark, more } from './common';

export const logScreens: Pick<DesignModule['screens'], 'calendar' | 'streak' | 'commits'> = {
  calendar: (x) => {
    const days = x.s['calendar.days'];
    const max = Math.max(1, ...Object.values(days));
    const bz = x.s['calendar.busiest'];
    const level = (c: number) => (c <= 0 ? 0 : Math.min(4, Math.ceil((c / max) * 4)));
    const map = periodMonths(x.b)
      .map((ym, row) => {
        const [y, m] = ym.split('-').map(Number) as [number, number];
        const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
        let cells = '';
        let sum = 0;
        for (let k = 1; k <= 31; k++) {
          const key = `${ym}-${String(k).padStart(2, '0')}`;
          const c = k <= n ? (days[key] ?? 0) : 0;
          sum += c;
          cells +=
            k > n
              ? '<i class="q"></i>'
              : c > 0
                ? `<button type="button" class="d l${level(c)}" data-d="day:${key}" aria-label="${esc(`${dayLabel(x.locale, key)} · ${x.t('u.commits', { n: c })}`)}"></button>`
                : '<i class="d l0"></i>';
        }
        const name = esc(monthName(x.locale, ym).replace('.', ''));
        const tag =
          sum > 0
            ? `<button type="button" class="tm-mn" data-d="month:${ym}" aria-label="${esc(`${monthName(x.locale, ym)} · ${x.t('u.commits', { n: sum })}`)}">${name}</button>`
            : `<span class="tm-mn">${name}</span>`;
        return `<div class="tm-mrow" style="--i:${row}">${tag}<span class="tm-days">${cells}</span><span class="tm-sum">${x.n(sum)}</span></div>`;
      })
      .join('');
    return screen(
      'cal',
      head(x, 'git log --calendar', esc(x.t('s.calendar.say'))) +
        `<div class="tm-panel tm-map"><p class="tm-tab" aria-hidden="true">${esc(x.t('tm.cal.tab'))}</p>` +
        `<div class="tm-ruler" aria-hidden="true"><span></span><span class="tm-days">${Array.from({ length: 31 }, (_, i) => `<i>${i === 0 || (i + 1) % 5 === 0 ? i + 1 : ''}</i>`).join('')}</span>` +
        `<span></span></div><div class="tm-months" data-rove>${map}</div>` +
        `<p class="tm-key" aria-hidden="true">${esc(x.t('tm.less'))}<i class="d l0"></i>` +
        `<i class="d l1"></i><i class="d l2"></i><i class="d l3"></i>` +
        `<i class="d l4"></i>${esc(x.t('tm.more'))}</p></div>` +
        `<div class="tm-facts tm-in" style="--i:9"><p>${esc(x.t('s.calendar.days', { n: x.n(x.s['volume.activeDays']) }))}</p>${bz ? `<p>${esc(x.t('s.calendar.busiest'))} ${mark(esc(`${dayLabel(x.locale, bz.date)} · ${x.t('u.commits', { n: bz.commits })}`))}</p>` : ''}</div>`,
    );
  },
  streak: (x) => {
    const n = x.s['streak.longest'];
    const { first, before } = streakDots(n);
    const start = x.s['streak.start'];
    const run = Array.from({ length: Math.max(0, n - first + 1) }, (_, k) => {
      const day = start ? addDays(start, first + k - 1) : '';
      return { no: first + k, day, c: day ? (x.s['calendar.days'][day] ?? 0) : 0 };
    });
    const max = Math.max(1, ...run.map((r) => r.c));
    // Newest at the foot, as a log is written; the columns are read one after the other.
    const lines = run
      .map((r, k) => {
        const at = `style="--i:${k}" class="tm-line${r.no === n ? ' end' : ''}"`;
        const inner = `<span class="tm-no">${String(r.no).padStart(2, '0')}</span><span class="tm-load"><i style="--w:${r.c ? Math.max(8, Math.round((r.c / max) * 100)) : 0}%"></i></span><span class="tm-val">${x.n(r.c)}</span>`;
        return r.c > 0
          ? `<button type="button" ${at} data-d="day:${r.day}" aria-label="${esc(`${dayLabel(x.locale, r.day)} · ${x.t('u.commits', { n: r.c })}`)}">${inner}</button>`
          : `<span ${at}>${inner}</span>`;
      })
      .join('');
    const range =
      x.s['streak.start'] && x.s['streak.end']
        ? `${dayLabel(x.locale, x.s['streak.start'])} → ${dayLabel(x.locale, x.s['streak.end'])}`
        : '';
    return screen(
      'streak',
      head(x, 'uptime --longest', esc(x.t('tm.streak.h'))) +
        `<div class="tm-count">${blocks(x.n(n))}<p class="tm-unit">${esc(x.t(n === 1 ? 's.streak.day1' : 's.streak.days'))}</p></div>` +
        (lines
          ? `<div class="tm-panel tm-tail"><p class="tm-tab" aria-hidden="true">${esc(x.t('tm.streak.tab'))}</p>${before ? `<p class="tm-before">… ${esc(x.t('s.streak.before', { n: before }))}</p>` : ''}` +
            `<div class="tm-entries" style="--rows:${Math.ceil(run.length / 2)};--wide:${Math.ceil(run.length / 3)}" data-rove>${lines}</div></div>`
          : '') +
        `<div class="tm-facts tm-in" style="--i:8">${range ? `<p>${esc(range)}</p>` : ''}${more(x, 'streak', 9)}</div>`,
    );
  },
  commits: (x) => {
    const total = x.s['volume.commits'];
    const months = periodMonths(x.b);
    const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits]));
    const max = Math.max(1, ...months.map((m) => by.get(m) ?? 0));
    const table = months
      .map((m, i) => {
        const v = by.get(m) ?? 0;
        const name = esc(monthName(x.locale, m).replace('.', ''));
        const inner = `<span class="tm-lab">${name}</span><span class="tm-track"><i style="--w:${v ? Math.max(3, Math.round((v / max) * 100)) : 0};--i:${i}"></i></span><span class="tm-val">${x.n(v)}</span>`;
        return v > 0
          ? `<button type="button" class="tm-bar${v === max ? ' pk' : ''}" data-d="month:${m}" aria-label="${esc(`${monthName(x.locale, m)} · ${x.t('u.commits', { n: v })}`)}">${inner}</button>`
          : `<div class="tm-bar">${inner}</div>`;
      })
      .join('');
    const notes = [
      x.s['volume.perDay'] > 0 ? x.t('s.commits.perDay', { v: x.d(x.s['volume.perDay']) }) : '',
      x.t('s.commits.repos', { n: x.s['volume.repos'] }),
    ].filter(Boolean);
    return screen(
      'commits',
      head(x, 'git rev-list --count HEAD', esc(x.t('s.commits.say'))) +
        `<div class="tm-count" data-replay aria-label="${esc(x.t('u.commits', { n: total }))}">${blocks(x.n(total))}<p class="tm-unit">${esc(x.t(total === 1 ? 'tm.commit1' : 'tm.commitN'))}</p></div>` +
        `<div class="tm-panel tm-log"><p class="tm-tab" aria-hidden="true">${esc(x.t('tm.commits.tab'))}</p><div class="tm-rows" data-rove>${table}</div></div>` +
        `<div class="tm-facts tm-in" style="--i:8">${notes.map((t) => `<p>${esc(t)}</p>`).join('')}${more(x, 'commits', 9)}</div>`,
    );
  },
};
