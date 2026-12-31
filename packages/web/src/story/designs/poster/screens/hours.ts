/** The hours. */
import type { DesignModule } from '../../designs.types';
import { esc } from '../../../shared/util';
import { A, V, B, chronoKind } from '../../../screens/parts';
import { f2, kicker, figure, clamp, upright, headline, fact } from './common';

export const hoursScreens: Pick<DesignModule['screens'], 'clock' | 'chrono'> = {
  clock: (x) => {
    const h = x.s['rhythm.hours'];
    const max = Math.max(1, ...h);
    const peak = x.s['rhythm.peakHour'];
    const cells = h
      .map((v, i) => {
        const cls = `po-hour${i >= 21 || i < 5 ? ' po-night' : ''}${i === peak ? ' po-peak' : ''}`;
        const n = `<span>${String(i).padStart(2, '0')}</span>`;
        return v > 0
          ? `<button type="button" class="${cls}" style="--s:${f2(0.16 + 0.76 * Math.sqrt(v / max))};--i:${i}" data-d="hour:${i}" aria-label="${esc(`${String(i).padStart(2, '0')}:00 · ${x.t('u.commits', { n: v })}`)}"><b></b>${n}</button>`
          : `<div class="${cls}" style="--s:0;--i:${i}">${n}</div>`;
      })
      .join('');
    return (
      A(`${kicker(x.t('po.clock.k'))}<div class="po-total">${figure(`${String(peak).padStart(2, '0')}:00`)}</div>`) +
      V(`<div class="po-hours" data-rove>${cells}</div>`) +
      B(`<p class="po-foot">${esc(x.t('s.clock.night', { v: x.d(x.s['rhythm.nightPct']) }))}</p>`)
    );
  },
  chrono: (x) => {
    const kind = chronoKind(x.s);
    const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
    const pct = Math.round(((clamp(Math.round(score * 2.4), -80, 80) + 90) / 180) * 100);
    const early = x.s['rhythm.earliest'];
    const late = x.s['rhythm.latest'];
    const side = (cls: string, name: string, share: number) =>
      `<div class="po-side ${cls}" style="--g:${f2(clamp(share, 18, 82))}">${name.includes(' ') ? upright(name, 'xMidYMax meet', 1.3) : upright(name, 'none')}</div>`;
    return (
      A(
        `${kicker(x.t('s.chrono.k'))}${headline(esc(x.t('po.chrono.' + kind)))}<p class="po-ro">${esc(pct >= 50 ? x.t('s.chrono.owlPct', { v: pct }) : x.t('s.chrono.larkPct', { v: 100 - pct }))}</p>`,
      ) +
      B(
        early || late
          ? `<div class="po-facts">${early ? fact(esc(early), esc(x.t('s.chrono.earliest'))) : ''}${late ? fact(esc(late), esc(x.t('s.chrono.latest'))) : ''}</div>`
          : '',
      ) +
      V(
        `<div class="po-split">${side('po-lark', x.t('s.chrono.endLark'), 100 - pct)}${side('po-owl', x.t('s.chrono.endOwl'), pct)}</div>`,
      )
    );
  },
};
