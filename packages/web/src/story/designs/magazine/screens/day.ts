/** The day. */
import type { DesignModule } from '../../designs.types';
import { esc } from '../../../shared/util';
import { A, V, B, dd, chronoKind } from '../../../screens/parts';
import { lark, moon, owl, sun } from '../art/drawings';
import { kicker, headline, em, note } from './common';

export const clock: DesignModule['screens']['clock'] = (x) => {
  const h = x.s['rhythm.hours'];
  const max = Math.max(1, ...h);
  const peak = x.s['rhythm.peakHour'];
  const row = (i: number) => {
    const v = h[i] ?? 0;
    const hh = String(i).padStart(2, '0');
    const inner = `<span class="hh">${hh}</span><span class="tr"><i style="--w:${((v / max) * 100).toFixed(1)}%;--i:${i % 12}"></i></span><span class="nn">${v > 0 ? x.n(v) : ''}</span>`;
    return v > 0
      ? `<button type="button" class="mz-hour${i === peak ? ' peak' : ''}" data-d="hour:${i}" aria-label="${esc(`${hh}:00 · ${x.t('u.commits', { n: v })}`)}">${inner}</button>`
      : `<div class="mz-hour">${inner}</div>`;
  };
  const half = (from: number, orb: string) =>
    `<div class="mz-half"><p>${orb}<span>${String(from).padStart(2, '0')}–${from + 11} h</span></p>${Array.from({ length: 12 }, (_, i) => row(from + i)).join('')}</div>`;
  return (
    A(
      `${kicker(x, 'mz.clock.k')}${headline([esc(x.t('s.clock.l1')), em(esc(x.t('s.clock.l2', { h: `${peak}:00` })))])}`,
    ) +
    V(`<div class="mz-diary" data-rove>${half(0, moon())}${half(12, sun())}</div>`) +
    B(note(esc(x.t('s.clock.night', { v: x.d(x.s['rhythm.nightPct']) })), 7))
  );
};

export const chrono: DesignModule['screens']['chrono'] = (x) => {
  const kind = chronoKind(x.s);
  const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
  // The evening edition takes the share of the owl, the morning one that of the lark.
  const night = Math.round(((Math.max(-80, Math.min(80, Math.round(score * 2.4))) + 90) / 180) * 100);
  const edition = (cls: 'am' | 'pm', share: number, time: string | null, i: number) => {
    const open = time ? dd(x, `hour:${Number(time.slice(0, 2))}`) : '';
    const tag = open ? 'button' : 'div';
    const when = x.t(cls === 'am' ? 's.chrono.earliest' : 's.chrono.latest');
    const strap = x.t(cls === 'am' ? 's.chrono.larkPct' : 's.chrono.owlPct', { v: share });
    return (
      `<${tag}${open ? ` type="button" aria-label="${esc(`${strap} · ${when}: ${time}`)}"` : ''}${open} class="mz-ed ${cls}${share > 50 ? ' lead' : ''}" style="--s:${share};--i:${i}">` +
      `<span class="mz-mast">${esc(x.t(`mz.chrono.${cls}`))}</span>` +
      `<svg class="mz-art mz-bird" viewBox="-4 -2 56 42" aria-hidden="true">${cls === 'am' ? lark(0, 0) : owl(0, 0)}</svg>` +
      `<span class="mz-strap">${esc(strap)}</span><b>${esc(time ?? '–')}</b>` +
      `<span class="mz-when">${esc(when)}</span></${tag}>`
    );
  };
  return (
    A(`${kicker(x, 'mz.chrono.k')}${headline([esc(x.t('s.chrono.l1')), em(esc(x.t('s.chrono.' + kind)))])}`) +
    V(
      `<div class="mz-eds"><div class="mz-spread">${edition('am', 100 - night, x.s['rhythm.earliest'], 0)}${edition('pm', night, x.s['rhythm.latest'], 1)}</div></div>`,
    )
  );
};
