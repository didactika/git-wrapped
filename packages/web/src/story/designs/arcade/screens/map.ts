/** The world: map, inventory, construction and dialogue. */
import { esc } from '../../../shared/util';
import { A, V, B, more, viewFor } from '../../../screens/parts';
import type { Ctx } from '../../../shared/ctx';
import { sprite, cells } from '../art/pixel';
import { at, ground, scene, BOMB, CASTLE, HERO, LOCK, OWL, PLACES, STAR } from '../art';
import { meter, share1, tag, say, big, note } from './common';

/** The world map: each repository a place along the road, the more visited first; on a wide stage, each on ground as high as its commits. */
export function repos(x: Ctx): string {
  const list = x.s['code.repos'].slice(0, 5);
  const max = Math.max(1, ...list.map((r) => r.commits));
  const places = list
    .map(
      (r, i) =>
        `<li style="--i:${i}"><button type="button" class="ar-place" data-d="repo:${esc(r.name)}" aria-label="${esc(`${r.name} · ${x.t('u.commits', { n: r.commits })}`)}">` +
        `<span class="ar-house">${sprite(PLACES[i % PLACES.length]!)}</span><span class="ar-pillar" style="--k:${(r.commits / max).toFixed(2)}" aria-hidden="true"></span><span class="ar-sign"><b title="${esc(r.name)}">${esc(r.name)}</b><span class="ar-row">` +
        `<em>${esc(x.t('u.commits', { n: r.commits }))}</em>${meter(share1(r.commits, max, 8), 'ar-thin', 8)}</span></span></button></li>`,
    )
    .join('');
  return (
    A(
      `${tag(x.t('s.repos.k'), CASTLE)}${say(esc(list.length === 1 ? x.t('ar.repos.one') : `${x.t('s.repos.l1')} ${x.t('s.repos.l2')}`), 0)}`,
    ) + V(`<ol class="ar-world" data-rove>${places}</ol>`)
  );
}

/** A potion bottle filled to its share. */
function bottle(pct: number, most: number, colour: string): string {
  const body = [
    '.....kkkkkk.....',
    '.....kddddk.....',
    '......k..k......',
    '......k..k......',
    '.....k....k.....',
    '...kk......kk...',
    '..k..........k..',
    '.k............k.',
    '.k............k.',
    '.k............k.',
    '.k............k.',
    '.k............k.',
    '.k............k.',
    '..k..........k..',
    '...kk......kk...',
    '.....kkkkkk.....',
  ];
  // Filled against the fullest of the bag, so that small shares can still be told apart.
  const level = Math.max(1, Math.round((pct / most) * 9));
  const fill: string[] = body.map((row, y) => {
    if (y < 4 || y > 14 || y < 15 - level) return '.'.repeat(row.length);
    const a = row.indexOf('k');
    const z = row.lastIndexOf('k');
    const inner = row.slice(a, z + 1).replace(/\./g, '#');
    return (row.slice(0, a) + inner).replace(/#/g, colour).padEnd(row.length, '.').replace(/k/g, '.');
  });
  return `<svg class="ar-sp ar-bottle" viewBox="0 0 16 16" shape-rendering="crispEdges" style="--w:16" aria-hidden="true"><g class="ar-liquid">${cells(fill)}<path class="c-w" d="M4 11h1v2h-1zM5 13h1v1h-1z"/></g>${cells(body)}</svg>`;
}

/** The inventory: a bottle for each language. */
export function languages(x: Ctx): string {
  const langs = x.s['code.languages'].slice(0, 5);
  const rest = Math.max(0, 100 - langs.reduce((t, l) => t + l.pct, 0));
  const parts = [
    ...langs.map((l) => ({ name: l.name, pct: l.pct, key: `lang:${l.name}` })),
    ...(rest >= 1 ? [{ name: x.t('s.languages.other'), pct: Math.round(rest * 10) / 10, key: 'langs:other' }] : []),
  ];
  const colours = ['m', 'p', 'o', 'u', 'y', 'e'];
  const slots = parts
    .map((p, i) => {
      const inner = `${bottle(p.pct, Math.max(...parts.map((o) => o.pct)), colours[i]!)}<b>${x.d(p.pct)}&#160;%</b><span title="${esc(p.name)}">${esc(p.name)}</span>`;
      return viewFor(x, p.key)
        ? `<button type="button" class="ar-slot${i ? '' : ' eq'}" style="--i:${i}" data-d="${esc(p.key)}">${inner}</button>`
        : `<div class="ar-slot${i ? '' : ' eq'}" style="--i:${i}">${inner}</div>`;
    })
    .join('');
  const top = langs[0]!.name;
  return (
    A(
      `${tag(x.t('s.languages.k'), LOCK)}${say(esc(`${x.t('s.languages.l1')} ${x.t('s.languages.l2')}`), 0)}<p class="ar-name">${big(top, 'ar-namepx')}</p>`,
    ) +
    V(`<div class="ar-bag" data-n="${parts.length}" data-rove>${slots}</div>`) +
    B(x.s['code.languagesEstimated'] ? note(esc(x.t('s.languages.estimated'))) : '')
  );
}

/** Building and demolishing: two walls of blocks against each other. */
export function lines(x: Ctx): string {
  const a = x.s['volume.additions'];
  const d = x.s['volume.deletions'];
  const max = Math.max(1, a, d);
  const net = x.s['volume.net'];
  const row = (cls: string, name: string, figure: string, v: number) =>
    `<div class="ar-wall ${cls}"><p class="ar-walln">${esc(name)}</p><div class="ar-wallv">${big(figure, 'ar-midpx')}</div>${meter(share1(v, max, 16), 'ar-bricks', 16)}</div>`;
  const site = scene({
    cls: 'ar-site',
    cols: 96,
    rows: 26,
    body:
      ground(96, 20, 6) +
      at(HERO, 8, 4, 'bob') +
      [0, 1, 2]
        .map((r) =>
          Array.from(
            { length: 4 - r },
            (_, k) =>
              `<path class="c-k" d="M${28 + k * 8 + r * 4} ${14 - r * 6}h7v6h-7z"/><path class="c-m" d="M${29 + k * 8 + r * 4} ${15 - r * 6}h5v4h-5z"/>`,
          ).join(''),
        )
        .join('') +
      at(BOMB, 70, 11, 'bob late') +
      `<g class="c-p"><path d="M82 17h3v3h-3zM87 14h2v2h-2zM85 9h2v2h-2zM91 18h3v2h-3z"/></g>`,
  });
  return (
    A(`${tag(x.t('s.lines.k'), BOMB)}${say(esc(x.t('s.lines.say')), 0)}`) +
    V(
      `<div class="ar-walls">${site}${row('up', x.t('s.lines.added'), `+${x.n(a)}`, a)}${row('down', x.t('s.lines.deleted'), `−${x.n(d)}`, d)}</div>`,
    ) +
    B(
      `${note(`${esc(x.t('s.lines.net'))} <b class="ar-hl">${net >= 0 ? '+' : '−'}${x.n(Math.abs(net))}</b>`)}${more(x, 'lines', 8)}`,
    )
  );
}

/** A conversation: the word said most, and the others as choices. */
export function words(x: Ctx): string {
  const list = x.s['text.words'];
  const top = list[0]!;
  const max = Math.max(1, ...list.map((w) => w.count));
  const choices = list
    .map(
      (w, i) =>
        `<button type="button" class="ar-word" style="--i:${i};--k:${(w.count / max).toFixed(2)}" data-d="word:${esc(w.word)}" aria-label="${esc(`${w.word} · ${x.t('s.words.times', { n: w.count })}`)}"><span>${esc(w.word)}</span></button>`,
    )
    .join('');
  return (
    A(`${tag(x.t('s.words.k'), STAR)}`) +
    V(
      `<div class="ar-talk"><div class="ar-bubble">${say(esc(`${x.t('s.words.l1')} ${x.t('s.words.l2')}`), 0)}<p class="ar-quote">${big(top.word, 'ar-wordpx')}</p><p class="ar-times">${esc(x.t('s.words.times', { n: top.count }))}</p></div><div class="ar-npc">${sprite(OWL, 'bob')}</div></div>`,
    ) +
    B(`<div class="ar-choices" data-rove>${choices}</div>`)
  );
}
