/** The matter. */
import type { DesignModule } from '../../designs.types';
import { esc } from '../../../shared/util';
import { A, V, B, dd, viewFor } from '../../../screens/parts';
import { f2, kicker, headline, clamp, block, figure, fact } from './common';

/** The word most used, set as one block across the sheet. */
function wordFigure(word: string): string {
  const w = Math.max(160, [...word].length * 60);
  return `<svg class="po-fig" viewBox="0 0 ${w} 100" preserveAspectRatio="xMinYMid meet" aria-hidden="true"><text x="0" y="76" textLength="${w}" lengthAdjust="spacingAndGlyphs">${esc(word)}</text></svg>`;
}

export const matterScreens: Pick<DesignModule['screens'], 'languages' | 'words' | 'repos' | 'pipes'> = {
  languages: (x) => {
    const all = x.s['code.languages'];
    const langs = all.slice(0, 5);
    const rest = Math.max(0, 100 - langs.reduce((t, l) => t + l.pct, 0));
    const parts = [
      ...langs.map((l) => ({ name: l.name, pct: l.pct, key: `lang:${l.name}` })),
      ...(rest >= 1 ? [{ name: x.t('s.languages.other'), pct: Math.round(rest * 10) / 10, key: 'langs:other' }] : []),
    ];
    // Printed type: each name fills a band whose height follows its share, so the letters grow with it.
    const bands = parts
      .map((p, i) => {
        const w = Math.max(300, [...p.name].length * 60);
        const inner = `<svg class="po-lw" viewBox="0 0 ${w} 100" preserveAspectRatio="none" aria-hidden="true"><text x="0" y="86" textLength="${Math.max(200, [...p.name].length * 60)}" lengthAdjust="spacingAndGlyphs">${esc(p.name)}</text></svg><span class="po-lp">${x.d(p.pct)}&#160;%</span>`;
        const st = `style="--g:${f2(Math.max(7, p.pct))};--i:${i}"`;
        const name = esc(`${p.name} · ${x.d(p.pct)} %`);
        return viewFor(x, p.key)
          ? `<button type="button" class="po-lang po-c${i}" ${st} title="${esc(p.name)}" aria-label="${name}" data-d="${esc(p.key)}">${inner}</button>`
          : `<div class="po-lang po-c${i}" ${st} title="${esc(p.name)}" role="img" aria-label="${name}">${inner}</div>`;
      })
      .join('');
    const top = all[0] as { name: string };
    return (
      A(`${kicker(x.t('s.languages.k'))}${headline(esc(top.name), esc(x.t('po.languages.say')))}`) +
      V(`<div class="po-bands" data-rove>${bands}</div>`) +
      B(x.s['code.languagesEstimated'] ? `<p class="po-foot">${esc(x.t('s.languages.estimated'))}</p>` : '')
    );
  },
  words: (x) => {
    const w = x.s['text.words'].slice(0, 11);
    const top = w[0] as { word: string; count: number };
    const max = Math.max(1, top.count);
    const word = (v: { word: string; count: number }, i: number) =>
      `<button type="button" class="po-word" style="--s:${f2(Math.sqrt(v.count / max))};--i:${i}" data-d="word:${esc(v.word)}" aria-label="${esc(`${v.word} · ${x.t('s.words.times', { n: v.count })}`)}"><span>${esc(v.word)}</span><small>${x.n(v.count)}</small></button>`;
    return (
      A(`${kicker(x.t('s.words.k'))}${headline(esc(x.t('po.words.l1')), esc(x.t('po.words.l2')))}`) +
      V(
        `<div class="po-specimen" data-rove><button type="button" class="po-first" data-d="word:${esc(top.word)}" aria-label="${esc(`${top.word} · ${x.t('s.words.times', { n: top.count })}`)}">${wordFigure(top.word)}` +
          `<small>${esc(x.t('s.words.times', { n: top.count }))}</small></button>${w.length > 1 ? `<div class="po-list">${w.slice(1).map(word).join('')}</div>` : ''}</div>`,
      )
    );
  },
  repos: (x) => {
    const r = x.s['code.repos'].slice(0, 5);
    const max = Math.max(1, ...r.map((v) => v.commits));
    const rows = r
      .map(
        (v, i) =>
          `<li style="--i:${i};--s:${f2(Math.sqrt(v.commits / max))}"><button type="button" class="po-repo" data-d="repo:${esc(v.name)}" aria-label="${esc(`${v.name} · ${x.t('u.commits', { n: v.commits })}`)}">` +
          `<span class="po-dot" aria-hidden="true"></span><span class="po-rn" title="${esc(v.name)}">${esc(v.name)}</span><span class="po-rv">${esc(x.t('u.commits', { n: v.commits }))}</span></button></li>`,
      )
      .join('');
    return (
      A(`${kicker(x.t('s.repos.k'))}${headline(esc(x.t('po.repos.l1')), esc(x.t('po.repos.l2')))}`) +
      V(`<ol class="po-repos" data-rove>${rows}</ol>`)
    );
  },
  pipes: (x) => {
    const pct = x.s['delivery.successPct'] as number;
    const total = x.s['delivery.pipelines'] as number;
    const bad = clamp((100 - pct) / 100, 0, 1);
    // The failed share is one wedge of the disc, turned towards the middle of the sheet, where the crop never reaches it.
    const a0 = 0.75 - bad / 2;
    const wedge =
      bad >= 0.999
        ? '<circle class="po-bad" r="100"/>'
        : bad > 0
          ? `<path class="po-bad" d="${block(0.01, 100, a0, a0 + Math.max(0.008, bad))}"/>`
          : '';
    const runs = esc(x.t(total === 1 ? 'po.pipes.runs.one' : 'po.pipes.runs.many'));
    const fixed = x.s['delivery.fixed'];
    return (
      A(
        `${kicker(x.t('s.pipes.k'))}<div class="po-total">${figure(`${Math.round(pct)}%`)}</div>${headline(esc(x.t('po.pipes.say')))}`,
      ) +
      V(
        `<svg class="po-pie" viewBox="-100 -100 200 200" aria-hidden="true"${dd(x, 'pipes')}><circle class="po-good" r="100"/>${wedge}<circle class="po-hole" r="26"/></svg>`,
      ) +
      B(
        `<div class="po-facts">${viewFor(x, 'pipes') ? `<button type="button" class="po-fact" data-d="pipes"><b>${x.n(total)}</b><span>${runs} ›</span></button>` : fact(x.n(total), runs)}${fixed ? fact(x.n(fixed), esc(x.t(fixed === 1 ? 'po.pipes.fixed.one' : 'po.pipes.fixed.many'))) : ''}</div>`,
      )
    );
  },
};
