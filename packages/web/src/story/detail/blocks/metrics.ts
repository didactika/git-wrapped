import { h, s } from '../../shared/sheet';
import type { Block, Metric } from '../model';
import type { BlockContext } from './block.types';

export function metricBlock(items: Metric[], b: HTMLElement, ctx: BlockContext): void {
  const { metricText } = ctx;
  const box = h('div', `dt-metrics${items.length > 3 ? ' grid' : ''}`);
  items.forEach((m, i) => {
    const cell = h('div', 'dt-m');
    const len = metricText(m, m.value).length;
    const num = h(
      'b',
      len > 8 ? 'dt-num long xlong' : len > (i ? 7 : 5) ? 'dt-num long' : 'dt-num',
      metricText(m, m.value),
    );
    num.setAttribute('aria-hidden', 'true');
    const sr = h('span', 'dt-sr', `${metricText(m, m.value)} ${m.label}`);
    cell.append(num, h('span', 'dt-ml', m.label), sr);
    if (m.note) cell.append(h('small', 'dt-mn', m.note));
    box.append(cell);
    if (!ctx.reduce && m.value !== 0) countUp(num, m, i, ctx);
  });
  b.append(box);
}

function countUp(el: HTMLElement, m: Metric, i: number, { metricText, cancels }: BlockContext): void {
  el.textContent = metricText(m, 0);
  let raf = 0;
  let timer = 0;
  const run = () => {
    const t0 = performance.now();
    const dur = 900;
    const step = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - t0) / dur));
      /* the first frame may be earlier than t0 */ const e = 1 - Math.pow(1 - p, 4);
      el.textContent = metricText(m, m.value * e);
      if (p < 1) raf = requestAnimationFrame(step);
      else el.textContent = metricText(m, m.value);
    };
    raf = requestAnimationFrame(step);
  };
  timer = window.setTimeout(run, 160 + i * 90);
  cancels.push(() => {
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    el.textContent = metricText(m, m.value);
  });
}

export function ringBlock(b: Extract<Block, { kind: 'ring' }>, host: HTMLElement, reduce: boolean): void {
  const R = 30;
  const C = 2 * Math.PI * R;
  const box = h('div', 'dt-ring');
  const svg = s('svg', { viewBox: '0 0 80 80', 'aria-hidden': 'true' });
  svg.append(s('circle', { class: 'dt-ring-bg', cx: 40, cy: 40, r: R }));
  const arc = s('circle', {
    class: 'dt-ring-fg',
    cx: 40,
    cy: 40,
    r: R,
    'stroke-dasharray': C.toFixed(2),
    'stroke-dashoffset': (C * (1 - b.ratio)).toFixed(2),
  });
  if (!reduce) {
    arc.style.strokeDashoffset = C.toFixed(2);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        arc.style.strokeDashoffset = (C * (1 - b.ratio)).toFixed(2);
      }),
    );
  }
  svg.append(arc);
  const lab = h('div', 'dt-ring-l');
  lab.append(h('b', '', b.value), h('span', '', b.label));
  box.append(svg, lab);
  host.append(box);
}
