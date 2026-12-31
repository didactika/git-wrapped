/** The boss and the lives left. */
import type { Stats } from '@git-wrapped/core';
import { esc } from '../../../shared/util';
import { A, V, B, dayLabel, viewFor } from '../../../screens/parts';
import type { Ctx } from '../../../shared/ctx';
import { sprite } from '../art/pixel';
import { at, ground, scene, CROWN, EMPTY, GOLEM, HALF, HEART, HERO, TREE } from '../art';
import { meter, breakable, tag, say, big, note, chip } from './common';

/** The boss of the level: the biggest commit. */
export function biggest(x: Ctx): string {
  const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
  const arena = scene({
    cls: 'ar-arena',
    cols: 60,
    rows: 36,
    body:
      ground(60, 30, 6) +
      at(TREE, -5, 19) +
      at(HERO, 6, 14, 'bob') +
      at(GOLEM, 32, 11, 'loom') +
      `<path class="c-y" d="M23 17h4v4h-4zM24 13h2v3h-2zM24 22h2v3h-2zM19 18h3v2h-3zM28 18h3v2h-3zM20 14h2v2h-2zM28 14h2v2h-2zM20 22h2v2h-2zM28 22h2v2h-2z"/><path class="c-w" d="M24 18h2v2h-2z"/>`,
  });
  const talk = `<span class="ar-hp"><span>${x.n(g.files)} ${esc(x.t(g.files === 1 ? 'ar.file' : 'u.files'))}</span>${meter(16, 'ar-life', 16)}</span><span class="ar-msg" title="${esc(g.message)}">${esc(g.message)}</span><span class="ar-meta">${breakable(g.repo)} · ${esc(g.sha)}</span>`;
  return (
    A(`${tag(x.t('s.biggest.k'), CROWN)}${say(esc(`${x.t('s.biggest.l1')} ${x.t('s.biggest.l2')}`), 0)}`) +
    V(
      `<div class="ar-fight">${arena}<div class="ar-hits"><p class="add">${big(`+${x.n(g.additions)}`, 'ar-midpx')}` +
        `<span>${esc(x.t('s.lines.added'))}</span></p><p class="del">${big(`−${x.n(g.deletions)}`, 'ar-midpx')}` +
        `<span>${esc(x.t('s.lines.deleted'))}</span></p></div>${viewFor(x, 'commit:biggest') ? `<button type="button" class="ar-dialog" data-d="commit:biggest">${talk}</button>` : `<div class="ar-dialog">${talk}</div>`}</div>`,
    ) +
    B(note(chip(dayLabel(x.locale, g.date))))
  );
}

/** Lives: ten hearts, one for each tenth of the pipelines that came out green. */
export function pipes(x: Ctx): string {
  const pct = x.s['delivery.successPct'] as number;
  const halves = Math.round(pct / 5);
  const hearts = Array.from(
    { length: 10 },
    (_, i) =>
      `<span style="--i:${i}">${sprite(halves >= (i + 1) * 2 ? HEART : halves === i * 2 + 1 ? HALF : EMPTY, 'ar-heart')}</span>`,
  ).join('');
  const total = x.t('s.pipes.total', { n: x.s['delivery.pipelines'] as number });
  return (
    A(
      `${tag(x.t('s.pipes.k'), HEART)}<div class="ar-huge">${big(`${Math.round(pct)} %`, 'ar-hugepx')}</div>${say(esc(x.t('s.pipes.say')), 1)}`,
    ) +
    V(`<div class="ar-lives" aria-hidden="true">${hearts}</div>`) +
    B(
      `<p class="ar-chips fi" style="--i:8">${viewFor(x, 'pipes') ? '' : chip(total)}` +
        `${x.s['delivery.fixed'] ? chip(x.t('s.pipes.fixed', { n: x.s['delivery.fixed'] })) : ''}</p>${viewFor(x, 'pipes') ? `<button type="button" class="dtl fi" data-more style="--i:9" data-d="pipes">` + `<span>${esc(total)}</span></button>` : ''}`,
    )
  );
}
