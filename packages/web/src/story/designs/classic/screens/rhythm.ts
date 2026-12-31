/** The rhythm. */
import type { DesignModule } from '../../designs.types';
import { esc, rv } from '../../../shared/util';
import { A, V, B, hl, clockHtml, chronoKind } from '../../../screens/parts';

export const rhythmScreens: Pick<DesignModule['screens'], 'clock' | 'chrono' | 'words'> = {
  clock: (x) =>
    A(
      `<p class="k fi">${esc(x.t('s.clock.k'))}</p><p class="say">${rv(esc(x.t('s.clock.l1')), 0)}${rv(esc(x.t('s.clock.l2', { h: `${x.s['rhythm.peakHour']}:00` })), 1)}</p>`,
    ) +
    V(`<div class="dial">${clockHtml(x)}</div>`) +
    B(`<p class="foot fi" style="--i:8">${esc(x.t('s.clock.night', { v: x.d(x.s['rhythm.nightPct']) }))}</p>`),
  chrono: (x) => {
    const kind = chronoKind(x.s);
    const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
    const angle = Math.max(-80, Math.min(80, Math.round(score * 2.4)));
    const pct = Math.round(((angle + 90) / 180) * 100);
    return (
      A(
        `<p class="k fi">${esc(x.t('s.chrono.k'))}</p><p class="h2">${rv(esc(x.t('s.chrono.l1')), 0)}${rv(hl(esc(x.t('s.chrono.' + kind))), 1)}</p>`,
      ) +
      V(
        `<svg class="gauge" data-drag viewBox="0 0 200 118" role="img" aria-label="${esc(x.t('s.chrono.alt'))}">` +
          `<defs><linearGradient id="gg" x1="0" x2="1"><stop offset="0" style="stop-color:var(--g1,var(--lemon))"/>` +
          `<stop offset=".55" style="stop-color:var(--g2,var(--pink))"/><stop offset="1" style="stop-color:var(--g3,var(--blue))"/></linearGradient></defs><path class="arc" pathLength="1" d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="url(#gg)" stroke-width="14" stroke-linecap="round"/>` +
          `<g class="needle" data-angle="${angle}" style="--a:${angle}deg"><line x1="100" y1="100" x2="100" y2="34" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>` +
          `<circle cx="100" cy="100" r="6" fill="currentColor"/></g>` +
          `<text x="14" y="116">${esc(x.t('s.chrono.endLark').toUpperCase())}</text>` +
          `<text x="186" y="116" text-anchor="end">${esc(x.t('s.chrono.endOwl').toUpperCase())}</text></svg>` +
          `<p class="ro" data-ro="${pct}">${esc(pct >= 50 ? x.t('s.chrono.owlPct', { v: pct }) : x.t('s.chrono.larkPct', { v: 100 - pct }))}</p>`,
      ) +
      B(
        `<div class="duo"><div><b>${esc(x.s['rhythm.earliest'] ?? '–')}</b><span>${esc(x.t('s.chrono.earliest'))}</span></div><div><b>${esc(x.s['rhythm.latest'] ?? '–')}</b><span>${esc(x.t('s.chrono.latest'))}</span></div></div>`,
      )
    );
  },
  words: (x) => {
    const w = x.s['text.words'];
    const max = Math.max(1, ...w.map((v) => v.count));
    const top = w[0] as { word: string; count: number };
    const cloud = w
      .map(
        (v, i) =>
          `<button type="button" style="--s:${(3.4 + Math.pow(v.count / max, 0.8) * 10.6).toFixed(1)}cqw;--i:${i}" data-d="word:${esc(v.word)}" aria-label="${esc(`${v.word} · ${x.t('s.words.times', { n: v.count })}`)}">${esc(v.word)}</button>`,
      )
      .join('');
    return (
      A(
        `<p class="k fi">${esc(x.t('s.words.k'))}</p><p class="say">${rv(esc(x.t('s.words.l1')), 0)}${rv(esc(x.t('s.words.l2')) + ' ' + hl(esc(top.word)), 1)}</p>`,
      ) +
      V(`<div class="cloud" data-rove>${cloud}</div>`) +
      B(`<p class="foot fi" style="--i:9">${esc(x.t('s.words.times', { n: top.count }))}</p>`)
    );
  },
};
