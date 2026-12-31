/** The boot. */
import type { DesignModule } from '../../designs.types';
import { esc } from '../../../shared/util';
import { chronoKind } from '../../../screens/parts';
import { tapVars } from '../../../screens';
import { blocks, sprite } from '../art/glyphs';
import { screen, cmd, head, mark } from './common';

export const bootScreens: Pick<DesignModule['screens'], 'open' | 'clock' | 'chrono'> = {
  open: (x) => {
    const year = x.b.period.label;
    const parts = /^\d{4}$/.test(year) ? [year.slice(0, 2), year.slice(2)] : [year];
    const log: string[] = [x.t('tm.boot.git')];
    if (x.s['volume.repos'] > 0) log.push(x.t('tm.boot.repos', { n: x.n(x.s['volume.repos']) }));
    if (x.s['code.languages'].length) log.push(x.t('tm.boot.langs', { n: x.s['code.languages'].length }));
    if (x.s['volume.activeDays'] > 0) log.push(x.t('tm.boot.days', { n: x.n(x.s['volume.activeDays']) }));
    log.push(x.t('tm.boot.ready'));
    return screen(
      'open',
      `<div class="tm-boot">${cmd(x, `git wrapped --year ${year}`)}<ol>${log.map((l, i) => `<li class="tm-in" style="--i:${i * 2 + 2}"><span>${esc(l)}</span><b>[ ok ]</b></li>`).join('')}</ol></div>` +
        `<div class="tm-year">${parts.map((p) => blocks(p, year)).join('')}${parts.length > 1 ? `<span class="tm-year1">${blocks(year, year)}</span>` : ''}</div>` +
        `<div class="tm-hello"><p class="tm-hi tm-in" style="--i:12">${esc(x.t('tm.open.hello', { name: x.name }))}</p><h4 class="tm-h tm-in" style="--i:13">${esc(x.t('tm.open.title'))}</h4><p class="tm-go tm-in" style="--i:15" data-more>` +
        `<span class="on-tap">${esc(x.t('s.open.foot', tapVars(x)))}</span><span class="on-side">${esc(x.t('s.open.footSide'))}</span><i class="tm-cur"></i></p></div>`,
    );
  },
  clock: (x) => {
    const h = x.s['rhythm.hours'];
    const max = Math.max(1, ...h);
    const peak = x.s['rhythm.peakHour'];
    const time = `${String(peak).padStart(2, '0')}:00`;
    const side = (i: number, cls: string) => {
      const v = h[i] ?? 0;
      const inner = `<span class="tm-pv">${v ? x.n(v) : ''}</span><span class="tm-pt"><i style="--w:${v ? Math.max(3, Math.round((v / max) * 100)) : 0};--i:${i % 12}"></i></span>`;
      return v > 0
        ? `<button type="button" class="tm-hh ${cls}${i === peak ? ' pk' : ''}" data-d="hour:${i}" aria-label="${esc(`${String(i).padStart(2, '0')}:00 · ${x.t('u.commits', { n: v })}`)}">${inner}</button>`
        : `<span class="tm-hh ${cls}">${inner}</span>`;
    };
    // The morning grows to the left of the middle and the afternoon to the right, hour against hour.
    const rows = Array.from(
      { length: 12 },
      (_, i) =>
        `<div class="tm-prow">${side(i, 'am')}<span class="tm-ph" aria-hidden="true"><b${i === peak ? ' class="pk"' : ''}>${String(i).padStart(2, '0')}</b><b${i + 12 === peak ? ' class="pk"' : ''}>${i + 12}</b></span>${side(i + 12, 'pm')}</div>`,
    ).join('');
    return screen(
      'clock',
      head(x, 'diff am.log pm.log', esc(x.t('tm.clock.h'))) +
        `<div class="tm-time">${blocks(time)}</div>` +
        `<div class="tm-pyr"><p class="tm-pkey" aria-hidden="true"><span>--- a.m.</span><span>+++ p.m.</span></p><div class="tm-prows" data-rove>${rows}</div></div>` +
        `<p class="tm-foot tm-in" style="--i:8">${esc(x.t('s.clock.night', { v: x.d(x.s['rhythm.nightPct']) }))}</p>`,
    );
  },
  chrono: (x) => {
    const kind = chronoKind(x.s);
    const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
    const pct = Math.round(((Math.max(-80, Math.min(80, Math.round(score * 2.4))) + 90) / 180) * 100);
    const read = pct >= 50 ? x.t('s.chrono.owlPct', { v: pct }) : x.t('s.chrono.larkPct', { v: 100 - pct });
    const stamp = (when: string, time: string | null, i: number) =>
      time ? `<div class="tm-box tm-in" style="--i:${i}"><span>${esc(when)}</span><b>${esc(time)}</b></div>` : '';
    return screen(
      'chrono',
      head(x, 'who -b', `${esc(x.t('s.chrono.l1'))} ${mark(esc(x.t('s.chrono.' + kind)))}`) +
        `<div class="tm-art">${sprite(kind, x.t('s.chrono.' + kind))}</div>` +
        `<div class="tm-scale tm-in" style="--i:4"><div class="tm-ends"><span>${esc(x.t('s.chrono.endLark'))}</span><span>${esc(x.t('s.chrono.endOwl'))}</span></div><div class="tm-rail" aria-hidden="true"><span style="--p:${pct}"><i></i></span></div><p>${esc(read)}</p></div>` +
        `<div class="tm-stamps">${stamp(x.t('s.chrono.earliest'), x.s['rhythm.earliest'], 5)}${stamp(x.t('s.chrono.latest'), x.s['rhythm.latest'], 6)}</div>`,
    );
  },
};
