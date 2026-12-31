import { h } from '../../shared/sheet';
import { breakParts } from '../../shared/util';
import type { DetailView } from '../model';
import type { BlockContext } from './block.types';
import { medalFor } from './medal';
import { metricBlock, ringBlock } from './metrics';
import { chipsBlock, progressBlock, rowsBlock } from './rows';
import { seriesBlock } from './series';

/** A whole view: its header and one section for each block. `id` names the sheet, so its title can label it. */
export function renderView(
  v: DetailView,
  id: string,
  ctx: BlockContext,
  decorate?: (view: DetailView, el: HTMLElement) => void,
): HTMLElement {
  const root2 = h('div', 'dt-view');
  root2.style.setProperty('--accent', v.accent ?? 'var(--dt-primary)');
  const head = h('header', 'dt-head');
  const med = medalFor(v);
  const txt = h('div', 'dt-ht');
  if (v.kicker) txt.append(h('p', 'dt-kicker', v.kicker));
  const title = h('h2', 'dt-title');
  title.id = `${id}-t`;
  title.tabIndex = -1;
  breakParts(v.title).forEach((part, i) => title.append(...(i ? [h('wbr'), part] : [part])));
  txt.append(title);
  if (v.subtitle) txt.append(h('p', 'dt-sub', v.subtitle));
  head.append(med, txt);
  root2.append(head);
  v.blocks.forEach((b, k) => {
    const blk = h('section', `dt-blk dt-b-${b.kind}`);
    blk.style.setProperty('--k', String(k + 1));
    if ('title' in b && b.title && b.kind !== 'series') blk.append(h('h3', 'dt-h3', b.title));
    if (b.kind === 'series' && b.title) blk.append(h('h3', 'dt-h3', b.title));
    switch (b.kind) {
      case 'metrics':
        metricBlock(b.items, blk, ctx);
        break;
      case 'ring':
        ringBlock(b, blk, ctx.reduce);
        break;
      case 'series':
        seriesBlock(b, blk);
        break;
      case 'ranking':
      case 'list':
        rowsBlock(b.rows, blk);
        break;
      case 'chips':
        chipsBlock(b, blk);
        break;
      case 'progress':
        progressBlock(b, blk);
        break;
      case 'text':
        blk.append(h('p', 'dt-text', b.text));
        break;
    }
    root2.append(blk);
  });
  decorate?.(v, root2);
  return root2;
}
