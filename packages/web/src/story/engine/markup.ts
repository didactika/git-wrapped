import type { TFn } from '@git-wrapped/core';
import type { DesignModule } from '../designs';
import type { ActGroup, Mode } from '../layout/layout';
import type { Ctx } from '../shared/ctx';
import { esc } from '../shared/util';
import type { SlideDef } from '../screens';
import { P, SVG } from './icons';

export interface PlayerMarkup {
  t: TFn;
  ctx: Ctx;
  defs: SlideDef[];
  groups: ActGroup[];
  actName: (n: number) => string;
  mode: Mode;
  design: DesignModule;
  exit?: string;
  colors: (d: SlideDef) => SlideDef['c'];
  ground: (d: SlideDef) => SlideDef['c'] | undefined;
}

/** The whole player as markup: the stage with one screen after another, the controls and the strip of screens. */
function playerMarkup({ t, ctx, defs, groups, actName, mode, design, exit, colors, ground }: PlayerMarkup): string {
  const tile = (d: SlideDef, i: number) =>
    `<button type="button" class="th" data-go="${i}" style="--bgc:var(--${colors(d)[0]});--fgc:var(--${colors(d)[1]});--p:${(i / Math.max(1, defs.length - 1)).toFixed(4)}" aria-label="${esc(t('slide.' + d.id))}" tabindex="-1"><span class="tt" aria-hidden="true">${esc(t('slide.' + d.id))}</span><span class="seg tb"><i></i></span></button>`;
  return `<div class="story-wrap" data-mode="${mode}"><div class="story-main"><div class="player" tabindex="0" data-mode="${mode}">
    <div class="sdeck"><button type="button" class="nv nv-prev" data-a="prev" aria-label="${esc(t('ui.prev'))}" title="${esc(t('ui.prev'))}">${SVG(P.prev)}</button>
    <div class="phone"><div class="stage" data-mode="${mode}">
      <div class="prog" aria-hidden="true">${defs.map(() => '<span class="seg"><i></i></span>').join('')}</div><span class="actl"></span><span class="toast" role="status"></span>
      <button type="button" class="shr-btn" data-a="share" aria-label="${esc(t('ui.share'))}" title="${esc(t('ui.share'))}">${SVG(P.share)}</button>
      ${exit ? `<a class="shr-btn xit-btn" href="${esc(exit)}" aria-label="${esc(t('view.back'))}" title="${esc(t('view.back'))}">${SVG(P.close)}</a>` : ''}
      ${defs
        .map((d) => {
          const c = colors(d);
          const lit = ground(d) && c[1] === 'ink' ? ' lit' : '';
          const st = `--bgc:var(--${c[0]});--fgc:var(--${c[1]});--hi:var(--${c[2]});--lo:var(--${c[3]})`;
          const html = d.html(ctx);
          return `<article class="slide sl-${d.id}${lit}" data-v="0" style="${st}" aria-label="${esc(t('slide.' + d.id))}"><div class="bgfx ybg" aria-hidden="true">${design.background?.() ?? '<i></i><i></i><i></i>'}</div>${html}</article>`;
        })
        .join('')}
    </div></div>
    <button type="button" class="nv nv-next" data-a="next" aria-label="${esc(t('ui.next'))}" title="${esc(t('ui.next'))}">${SVG(P.next)}</button></div>
    <div class="sfoot"><div class="sbar"><div class="ctrl"><button type="button" data-a="prev" aria-label="${esc(t('ui.prev'))}">${SVG(P.prev)}</button><button type="button" data-a="pp" aria-label="${esc(t('ui.pause'))}">${SVG(P.pause)}</button><button type="button" data-a="next" aria-label="${esc(t('ui.next'))}">${SVG(P.next)}</button></div>
    <p class="cap" data-hint></p></div>
    <nav class="rail" aria-label="${esc(t('ui.screens'))}"><div class="rail-in">${groups
      .map(
        (g, n) =>
          `<div class="rg" role="group" aria-label="${esc(actName(n))}" style="--n:${g.count}">${defs
            .slice(g.start, g.start + g.count)
            .map((d, k) => tile(d, g.start + k))
            .join('')}</div>`,
      )
      .join('')}</div></nav></div>
  </div>
  <p class="sr" role="status" aria-live="polite" data-live></p></div></div>`;
}

/** Puts the player in its container. */
export function drawPlayer(root: HTMLElement, parts: PlayerMarkup): void {
  root.innerHTML = playerMarkup(parts);
}

/** The pause button shows what pressing it does. */
export function drawPauseIcon(button: HTMLElement, paused: boolean): void {
  button.innerHTML = SVG(paused ? P.play : P.pause);
}
