/** The first side: sleeve, crate, tracklist and setlist. */
import { esc } from '../../../shared/util';
import { A, V, B } from '../../../screens/parts';
import { tapVars } from '../../../screens';
import type { Ctx } from '../../../shared/ctx';
import { disc, sleeveArt } from '../art/drawings';
import { tag, hi, piece, say, breakable, note } from './common';

/** The sleeve, with the record coming out of it. */
export function open(x: Ctx): string {
  return (
    A(
      `${tag(x.t('s.open.k', { name: x.name }))}<h4 class="vn-title fi" style="--i:1"><span>${esc(x.t('vn.open.l1'))}</span> ${hi(esc(x.t('vn.open.l2')))}</h4>`,
    ) +
    V(
      `<div class="vn-cover">${disc('out')}<div class="vn-sleeve">${sleeveArt()}<p class="vn-sname" title="${esc(x.name)}">${esc(x.name)}</p><p class="vn-syear">${esc(x.b.period.label)}</p></div></div>`,
    ) +
    B(
      `<p class="vn-start fi" data-more style="--i:5"><span class="on-tap">${esc(x.t('s.open.foot', tapVars(x)))}</span><span class="on-side">${esc(x.t('s.open.footSide'))}</span></p>`,
    )
  );
}

/** A crate with a stack of records seen by their spines: the thicker the spine, the larger the share. */
export function languages(x: Ctx): string {
  const langs = x.s['code.languages'].slice(0, 5);
  const rest = Math.max(0, 100 - langs.reduce((t, l) => t + l.pct, 0));
  const parts = [
    ...langs.map((l) => ({ name: l.name, pct: l.pct, key: `lang:${l.name}` })),
    ...(rest >= 1 ? [{ name: x.t('s.languages.other'), pct: Math.round(rest * 10) / 10, key: 'langs:other' }] : []),
  ];
  const most = Math.max(1, ...parts.map((p) => p.pct));
  const spines = parts
    .map((p, i) =>
      piece(
        x,
        p.key,
        `vn-spine c${i % 6}`,
        `--k:${(p.pct / most).toFixed(3)};--i:${i}`,
        `${p.name} · ${x.d(p.pct)} %`,
        `<span class="vn-sp-name" title="${esc(p.name)}">${esc(p.name)}</span><span class="vn-sp-pct">${x.d(p.pct)}&#160;%</span>`,
      ),
    )
    .join('');
  return (
    A(`${tag(x.t('s.languages.k'))}${say(`${esc(x.t('vn.lang.say'))} ${hi(breakable(langs[0]!.name))}`)}`) +
    V(
      `<div class="vn-crate" data-n="${parts.length}"><div class="vn-stack" data-rove>${spines}</div><div class="vn-wood" aria-hidden="true"><i></i></div></div>`,
    ) +
    B(x.s['code.languagesEstimated'] ? note(esc(x.t('s.languages.estimated'))) : '')
  );
}

/** The back of the sleeve: the tracklist, the repositories as songs of two sides. */
export function repos(x: Ctx): string {
  const list = x.s['code.repos'].slice(0, 5);
  const max = Math.max(1, ...list.map((r) => r.commits));
  const split = Math.ceil(list.length / 2);
  const track = (r: (typeof list)[number], i: number, side: string, no: number) =>
    piece(
      x,
      `repo:${r.name}`,
      'vn-track',
      `--k:${(r.commits / max).toFixed(3)};--i:${i}`,
      `${r.name} · ${x.t('u.commits', { n: r.commits })}`,
      `<span class="vn-no" aria-hidden="true">${side}${no}</span><span class="vn-tname" title="${esc(r.name)}">${esc(r.name)}</span><span class="vn-dur">${x.n(r.commits)}</span><span class="vn-len" aria-hidden="true"><i></i></span>`,
    );
  const side = (from: number, to: number, letter: string) =>
    to > from
      ? `<div class="vn-side"><p class="vn-sidek"><span>${esc(x.t('vn.side', { s: letter }))}</span><span>${esc(x.t('u.commitsWord'))}</span></p>${list
          .slice(from, to)
          .map((r, i) => track(r, from + i, letter, i + 1))
          .join('')}</div>`
      : '';
  return (
    A(`${tag(x.t('vn.repos.k'))}${say(esc(x.t(list.length === 1 ? 'vn.repos.one' : 'vn.repos.say')))}`) +
    V(`<div class="vn-back" data-rove>${side(0, split, 'A')}${side(split, list.length, 'B')}</div>`)
  );
}

/** The setlist taped to the floor of the stage: the word said most opens it. */
export function words(x: Ctx): string {
  const list = x.s['text.words'];
  const top = list[0]!;
  const song = (w: (typeof list)[number], i: number) =>
    `<button type="button" class="vn-song${i ? ([...w.word].length > 11 ? ' wide' : '') : ' first'}" style="--i:${i};--len:${Math.max(4, [...w.word].length)}" data-d="word:${esc(w.word)}" aria-label="${esc(`${w.word} · ${x.t('s.words.times', { n: w.count })}`)}">` +
    `<span class="vn-sw${i ? ' fit1' : ''}" title="${esc(w.word)}">${esc(w.word)}</span>` +
    `<small>${x.n(w.count)}</small></button>`;
  return (
    A(`${tag(x.t('vn.words.k'))}${say(esc(x.t('vn.words.say')))}`) +
    V(
      `<div class="vn-paper"><i class="vn-tape a" aria-hidden="true"></i><i class="vn-tape b" aria-hidden="true"></i><p class="vn-paperk">${esc(x.t('vn.words.list'))}</p><div class="vn-songs" data-rove>${list.slice(0, 12).map(song).join('')}</div></div>`,
    ) +
    B(
      note(
        `<b>${breakable(top.word)}</b>: ${esc(x.t(top.count === 1 ? 'vn.words.once' : 'vn.words.times', { n: top.count }))}`,
      ),
    )
  );
}
