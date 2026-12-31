/** The site. */
import type { DesignModule } from '../../designs.types';
import { esc } from '../../../shared/util';
import { A, V, B } from '../../../screens/parts';
import { dim, fx, sheet, title } from '../art/draw';
import { materials, sitePlan } from '../art/site';
import { commits } from '../art/common';

export const siteScreens: Pick<DesignModule['screens'], 'languages' | 'repos' | 'words'> = {
  languages: (x) => {
    const top = x.s['code.languages'][0] as { name: string };
    return (
      A(`${sheet(x.t('bp.languages.k'))}${title(x.t('bp.languages.l1'), top.name)}`) +
      V(materials(x)) +
      B(
        x.s['code.languagesEstimated']
          ? `<p class="bp-foot fi" style="--i:8">${esc(x.t('s.languages.estimated'))}</p>`
          : '',
      )
    );
  },
  repos: (x) => {
    const r = x.s['code.repos'].slice(0, 5);
    return (
      A(`${sheet(x.t('bp.repos.k'))}${title(x.t('bp.repos.l1'), x.t('bp.repos.l2'))}`) +
      V(sitePlan(x, r)) +
      B(
        `<div class="bp-sched" data-rove><p class="cap-t">${esc(x.t('bp.repos.table'))}</p>` +
          `<ol>${r.map((v, i) => `<li style="--i:${i}"><button type="button" class="row" data-d="repo:${esc(v.name)}" aria-label="${esc(`${v.name} · ${commits(x, v.commits)}`)}">` + `<i>${i + 1}</i>` + `<b title="${esc(v.name)}">${esc(v.name)}</b>` + `<em>${x.n(v.commits)}</em></button></li>`).join('')}</ol></div>`,
      )
    );
  },
  words: (x) => {
    const w = x.s['text.words'];
    const top = w[0] as { word: string; count: number };
    const max = Math.max(1, top.count);
    const rest = w.slice(1, 8);
    return (
      A(`${sheet(x.t('bp.words.k'))}${title(x.t('bp.words.l1'), x.t('bp.words.l2'))}`) +
      V(
        `<div class="bp-letter"><button type="button" class="hero" data-d="word:${esc(top.word)}" aria-label="${esc(`${top.word} · ${x.t('s.words.times', { n: top.count })}`)}">` +
          `<span class="say word" style="--len:${[...top.word].length}">${esc(top.word)}</span></button>${dim(esc(x.t('s.words.times', { n: top.count })))}` +
          `${rest.length ? `<ol data-rove>${rest.map((v, i) => `<li style="--i:${i};--k:${fx(v.count / max)}">` + `<button type="button" data-d="word:${esc(v.word)}" aria-label="${esc(`${v.word} · ${x.t('s.words.times', { n: v.count })}`)}">` + `<b title="${esc(v.word)}">${esc(v.word)}</b>` + `<em>${x.n(v.count)}</em></button></li>`).join('')}</ol>` : ''}</div>`,
      )
    );
  },
};
