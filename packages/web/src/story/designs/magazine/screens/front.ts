/** Cover and editorial. */
import type { DesignModule } from '../../designs.types';
import { esc } from '../../../shared/util';
import { A, V, B } from '../../../screens/parts';
import { tapVars } from '../../../screens';
import { coverArt } from '../art/drawings';
import { many, em, soft, headline, kicker } from './common';

export const open: DesignModule['screens']['open'] = (x) => {
  const word = x.s['text.words'][0]?.word;
  const commits = x.s['volume.commits'];
  const teaser = (k: string, v: string) => `<li><small>${esc(x.t(k))}</small><span>${v}</span></li>`;
  const list = [
    commits > 0 ? teaser('mz.open.figures', esc(many(x, 'mz.open.commits', commits))) : '',
    word ? teaser('mz.open.word', em(soft(word))) : '',
  ].join('');
  return (
    `<div class="mz-mast"><p class="mz-over fi"><span>${esc(x.t('mz.open.annual'))}</span><span>${esc(x.b.period.label)}</span></p><p class="mega" aria-hidden="true">${esc(x.t('mz.open.name'))}</p></div>` +
    A(
      `${headline([esc(x.t('s.open.l1')), esc(x.t('s.open.l2')) + ' ' + em(esc(x.t('s.open.l3')))])}<p class="mz-for fi" style="--i:3">${esc(x.t('mz.open.for'))} <b title="${esc(x.name)}">${soft(x.name)}</b></p>`,
    ) +
    V(coverArt()) +
    B(
      `${list ? `<ul class="mz-teasers fi" style="--i:5">${list}</ul>` : ''}<p class="mz-turn fi" data-more style="--i:7"><span class="on-tap">${esc(x.t('s.open.foot', tapVars(x)))}</span><span class="on-side">${esc(x.t('s.open.footSide'))}</span></p>`,
    )
  );
};

export const words: DesignModule['screens']['words'] = (x) => {
  const w = x.s['text.words'].slice(0, 13);
  const top = w[0] as { word: string; count: number };
  const rest = w.slice(1);
  return (
    A(`${kicker(x, 'mz.words.k')}<p class="mz-dek fi">${esc(x.t('mz.words.dek'))}</p>
    <button type="button" class="mz-pull fi" style="--i:2" data-d="word:${esc(top.word)}" aria-label="${esc(`${top.word} · ${many(x, 'mz.times', top.count)}`)}"><span class="h2">${esc(top.word)}</span><span class="mz-times">${esc(many(x, 'mz.words.written', top.count))}</span></button>`) +
    V(
      rest.length
        ? `<p class="mz-sub fi" style="--i:3">${esc(x.t('mz.words.index'))}</p>` +
            `<ol class="mz-index" data-rove>${rest.map((v, i) => `<li class="fi" style="--i:${4 + i * 0.5}">` + `<button type="button" data-d="word:${esc(v.word)}" aria-label="${esc(`${v.word} · ${many(x, 'mz.times', v.count)}`)}">` + `<span title="${esc(v.word)}">${esc(v.word)}</span>` + `<i></i>` + `<b>${x.n(v.count)}</b></button></li>`).join('')}</ol>`
        : '',
    )
  );
};
