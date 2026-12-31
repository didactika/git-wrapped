/** Night: day and night, character select. */
import { esc } from '../../../shared/util';
import { A, V, B, chronoKind } from '../../../screens/parts';
import type { Ctx } from '../../../shared/ctx';
import { sprite } from '../art/pixel';
import { LARK, MOON, OWL, SUN } from '../art';
import { tag, say, big, note, meter } from './common';

/** Day and night: a tower with a window for each hour, lit by what was done in it. */
export function clock(x: Ctx): string {
  const h = x.s['rhythm.hours'];
  const max = Math.max(1, ...h);
  const peak = x.s['rhythm.peakHour'];
  const windows = h
    .map((v, i) => {
      const l = v === 0 ? 0 : Math.min(4, Math.ceil((v / max) * 4));
      const cls = `ar-win l${l}${i === peak ? ' pk' : ''}`;
      const inner = `<span>${String(i).padStart(2, '0')}</span>`;
      return v > 0
        ? `<button type="button" class="${cls}" style="--i:${i}" data-d="hour:${i}" aria-label="${String(i).padStart(2, '0')}:00 · ${esc(x.t('u.commits', { n: v }))}">${inner}</button>`
        : `<i class="${cls}" style="--i:${i}">${inner}</i>`;
    })
    .join('');
  const night = peak >= 21 || peak < 7;
  return (
    A(
      `${tag(x.t('s.clock.k'), night ? MOON : SUN)}${say(esc(x.t('s.clock.l1')), 0)}<div class="ar-huge">${big(`${peak}:00`, 'ar-hugepx')}</div>`,
    ) +
    V(
      `<div class="ar-block"><div class="ar-roof">${sprite(MOON)}<span></span>${sprite(SUN)}</div><div class="ar-windows" data-rove>${windows}</div><div class="ar-door"></div></div>`,
    ) +
    B(note(esc(x.t('s.clock.night', { v: x.d(x.s['rhythm.nightPct']) }))))
  );
}

/** Character select: the lark or the owl. */
export function chrono(x: Ctx): string {
  const kind = chronoKind(x.s);
  const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
  const angle = Math.max(-80, Math.min(80, Math.round(score * 2.4)));
  const pct = Math.round(((angle + 90) / 180) * 100);
  const card = (who: 'lark' | 'owl', art: readonly string[], name: string, v: number) =>
    `<div class="ar-pick ${who}${kind === who ? ' on' : kind === 'day' ? ' half' : ''}">${kind === who ? '<span class="ar-p1" aria-hidden="true"></span>' : ''}${sprite(art, 'bob')}<b>${esc(name)}</b>${meter(Math.round(v / 10), 'ar-power')}</div>`;
  return (
    A(
      `${tag(x.t('s.chrono.k'), OWL.slice(0, 8))}${say(esc(x.t('s.chrono.l1')), 0)}<p class="ar-name">${big(x.t(`ar.chrono.${kind}`), 'ar-namepx')}</p>`,
    ) +
    V(
      `<div class="ar-select" role="img" aria-label="${esc(x.t('s.chrono.alt'))}">${card('lark', LARK, x.t('s.chrono.endLark'), 100 - pct)}${card('owl', OWL, x.t('s.chrono.endOwl'), pct)}</div>` +
        `<p class="ar-read">${esc(pct >= 50 ? x.t('s.chrono.owlPct', { v: pct }) : x.t('s.chrono.larkPct', { v: 100 - pct }))}</p>`,
    ) +
    B(
      `<div class="ar-plates fi" style="--i:7"><p><b>${esc(x.s['rhythm.earliest'] ?? '–')}</b><span>${esc(x.t('s.chrono.earliest'))}</span></p><p><b>${esc(x.s['rhythm.latest'] ?? '–')}</b><span>${esc(x.t('s.chrono.latest'))}</span></p></div>`,
    )
  );
}
