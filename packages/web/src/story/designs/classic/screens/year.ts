/** The year. */
import type { DesignModule } from '../../designs.types';
import type { Stats } from '@git-wrapped/core';
import { esc, odo, rv } from '../../../shared/util';
import {
  A,
  V,
  B,
  hl,
  dd,
  more,
  calendarHtml,
  tl,
  addDays,
  dayLabel,
  monthName,
  periodMonths,
  streakDots,
} from '../../../screens/parts';
import { tapVars } from '../../../screens';

export const yearScreens: Pick<
  DesignModule['screens'],
  'open' | 'commits' | 'lines' | 'calendar' | 'streak' | 'biggest'
> = {
  open: (x) =>
    A(
      `<p class="k fi">${esc(x.t('s.open.k', { name: x.name }))}</p><h4 class="mega">${rv(esc(x.t('s.open.l1')), 0)}${rv(esc(x.t('s.open.l2')), 1)}${rv(hl(esc(x.t('s.open.l3'))), 2)}</h4>`,
    ) +
    V(
      `<svg class="ring" viewBox="0 0 200 200" aria-hidden="true">` +
        `<defs><path id="rc" d="M100,100 m-80,0 a80,80 0 1,1 160,0 a80,80 0 1,1 -160,0"/></defs>` +
        `<text textLength="500" lengthAdjust="spacing"><textPath href="#rc">${esc((x.name + ' · ' + x.b.period.label + ' · GIT WRAPPED · ').toUpperCase())}</textPath></text></svg>` +
        `<p class="ringc" aria-hidden="true"><span class="year-mark">${esc(x.b.period.label)}</span></p>`,
    ) +
    B(
      `<p class="foot fi" data-more style="--i:6"><span class="on-tap">${esc(x.t('s.open.foot', tapVars(x)))}</span><span class="on-side">${esc(x.t('s.open.footSide'))}</span></p>`,
    ),
  commits: (x) => {
    const months = periodMonths(x.b);
    const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits]));
    const vals = months.map((m) => by.get(m) ?? 0);
    const max = Math.max(1, ...vals);
    const bars = months
      .map((m, i) => {
        const v = vals[i] as number;
        const st = `style="--h:${Math.max(3, Math.round((v / max) * 100))}%;--i:${i}"`;
        return v > 0
          ? `<button type="button" class="${v === max ? 'pk cue' : ''}" ${st} data-d="month:${m}" data-m="${esc(monthName(x.locale, m))}" aria-label="${esc(`${monthName(x.locale, m)} · ${x.t('u.commits', { n: v })}`)}"></button>`
          : `<i ${st} data-m="${esc(monthName(x.locale, m))}"></i>`;
      })
      .join('');
    return (
      A(
        `<p class="k fi">${esc(x.t('s.commits.k'))}</p><p class="say">${rv(esc(x.t('s.commits.say')), 0)}</p><div class="huge" data-replay style="font-size:30cqw">${odo(x.s['volume.commits'], x.n)}</div><p class="unit">${rv(esc(x.t('u.commitsWord')), 1)}</p>`,
      ) +
      V(
        `<div class="mchart"><svg class="mline" aria-hidden="true">${vals
          .slice(1)
          .map((v, i) => {
            const at = (n: number) => `${100 - Math.max(3, Math.round((n / max) * 100))}%`;
            const x = (n: number) => `${(((n + 0.5) / vals.length) * 100).toFixed(2)}%`;
            return `<line x1="${x(i)}" y1="${at(vals[i] as number)}" x2="${x(i + 1)}" y2="${at(v)}"/>`;
          })
          .join('')}</svg><div class="mbars" data-rove>${bars}</div></div>` +
          `<div class="mlab">${months.map((m) => `<span>${esc(monthName(x.locale, m).slice(0, 1).toUpperCase())}</span>`).join('')}</div>` +
          `<div class="pillrow fi" style="--i:7">${x.s['volume.perDay'] > 0 ? `<span>${esc(x.t('s.commits.perDay', { v: x.d(x.s['volume.perDay']) }))}</span>` : ''}` +
          `<span>${esc(x.t('s.commits.repos', { n: x.s['volume.repos'] }))}</span>${more(x, 'commits', 8, true)}</div>`,
      )
    );
  },
  lines: (x) => {
    const a = x.s['volume.additions'];
    const d = x.s['volume.deletions'];
    const pct = a ? Math.min(100, Math.round((d / a) * 100)) : 0;
    return (
      A(`<p class="k fi">${esc(x.t('s.lines.k'))}</p><p class="say">${rv(esc(x.t('s.lines.say')), 0)}</p>`) +
      V(
        `<div class="vs${Math.max(x.n(a).length, x.n(d).length) > 7 ? ' long' : ''}">` +
          `<div><small>${esc(x.t('s.lines.added'))}</small><b data-count="${a}" data-pre="+">+${x.n(a)}</b><div class="vb"><i style="--h:100%;--c:var(--hi);--i:0"></i></div></div><div>` +
          `<small>${esc(x.t('s.lines.deleted'))}</small><b data-count="${d}" data-pre="−">−${x.n(d)}</b><div class="vb"><i style="--h:${Math.max(4, pct)}%;--c:var(--lo);--i:1"></i></div></div></div>`,
      ) +
      B(
        `${more(x, 'lines', 7)}<p class="foot fi" style="--i:8">${esc(x.t('s.lines.net'))} ${hl(`${x.s['volume.net'] >= 0 ? '+' : '−'}${x.n(Math.abs(x.s['volume.net']))}`)}</p>`,
      )
    );
  },
  calendar: (x) => {
    const bz = x.s['calendar.busiest'];
    return (
      A(`<p class="k fi">${esc(x.t('s.calendar.k'))}</p><p class="say">${rv(esc(x.t('s.calendar.say')), 0)}</p>`) +
      V(`<div class="months" data-rove>${calendarHtml(x)}</div>`) +
      B(
        `<p class="foot fi" style="--i:9">${esc(x.t('s.calendar.days', { n: x.s['volume.activeDays'] }))}${bz ? `<br>${esc(x.t('s.calendar.busiest'))} ${hl(`${esc(dayLabel(x.locale, bz.date))} · ${esc(x.t('u.commits', { n: bz.commits }))}`)}` : ''}</p>`,
      )
    );
  },
  streak: (x) => {
    const n = x.s['streak.longest'];
    const { first, before } = streakDots(n);
    let dots = '';
    const st0 = x.s['streak.start'];
    for (let i = first; i <= n; i++) {
      const day = st0 ? addDays(st0, i - 1) : '';
      dots +=
        st0 && (x.s['calendar.days'][day] ?? 0) > 0
          ? `<button type="button" style="--i:${i - before}"${i === n ? ' class="hot"' : ''} data-d="day:${day}" aria-label="${esc(`${dayLabel(x.locale, day)} · ${x.t('u.commits', { n: x.s['calendar.days'][day] ?? 0 })}`)}">${x.n(i)}</button>`
          : `<i style="--i:${i - before}"${i === n ? ' class="hot"' : ''}>${x.n(i)}</i>`;
    }
    const range =
      x.s['streak.start'] && x.s['streak.end']
        ? `${dayLabel(x.locale, x.s['streak.start'])} – ${dayLabel(x.locale, x.s['streak.end'])}`
        : '';
    return (
      A(
        `<p class="k fi">${esc(x.t('s.streak.k'))}</p><div class="huge" style="font-size:42cqw"><span data-count="${n}">${x.n(n)}</span></div><p class="unit" style="color:var(--hi)">${rv(esc(x.t(n === 1 ? 's.streak.day1' : 's.streak.days')), 1)}</p>`,
      ) +
      V(
        `${before ? `<p class="sbefore fi">${esc(x.t('s.streak.before', { n: before }))}</p>` : ''}<div class="streak" data-rove>${dots}</div>`,
      ) +
      B(`${more(x, 'streak', 7)}<p class="foot fi" style="--i:8">${esc(range)}</p>`)
    );
  },
  biggest: (x) => {
    const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
    return (
      A(
        `<p class="k fi">${esc(x.t('s.biggest.k'))}</p><p class="say">${rv(esc(x.t('s.biggest.l1')), 0)}${rv(esc(x.t('s.biggest.l2')), 1)}</p>`,
      ) +
      V(
        `<div class="term"${dd(x, 'commit:biggest')}>${tl(esc(`$ git show --stat ${g.sha}`), 0, 'p')}${tl(esc(g.message), 1)}${tl(esc(g.repo), 2)}${tl(esc(`${g.files} ${x.t('u.files')}, `) + `<span class="a">+${x.n(g.additions)}</span> <span class="d">−${x.n(g.deletions)}</span>`, 3)}</div>`,
      ) +
      B(
        `<div class="duo"><div><b class="hl" data-count="${g.additions}" data-pre="+">+${x.n(g.additions)}</b>` +
          `<span>${esc(x.t('s.lines.added'))}</span></div><div><b data-count="${g.files}">${x.n(g.files)}</b>` +
          `<span>${esc(x.t('u.filesTouched'))}</span></div></div><p class="foot fi" style="--i:6">${esc(dayLabel(x.locale, g.date))}</p>`,
      )
    );
  },
};
