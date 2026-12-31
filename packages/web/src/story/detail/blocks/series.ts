import { setupRove } from '../../shared/rove';
import { h, s } from '../../shared/sheet';
import type { Block, Point } from '../model';

export function seriesBlock(b: Extract<Block, { kind: 'series' }>, host: HTMLElement): void {
  const pts = b.points;
  const n = pts.length;
  const W = 300;
  const top = 6;
  const bh = 74;
  const max = Math.max(1, ...pts.map((p) => p.value));
  const step = W / n;
  const wrap = h('div', 'dt-chart');
  wrap.setAttribute('role', 'group');
  if (b.title) wrap.setAttribute('aria-label', b.title);
  const svg = s('svg', { viewBox: `0 0 ${W} 104`, class: b.style === 'line' ? 'line' : 'bars' });
  svg.setAttribute('focusable', 'false');
  const read = h('p', 'dt-read');
  const base = pts.find((p) => p.current) ?? pts.reduce((a, p) => (p.value > a.value ? p : a), pts[0] as Point);
  read.textContent = base.text;
  const show = (p: Point | null) => {
    read.textContent = (p ?? base).text;
  };
  const every = Math.ceil(n / 8);
  svg.append(s('line', { class: 'dt-axis', x1: 0, x2: W, y1: top + bh, y2: top + bh }));
  const hit = (p: Point, i: number, cx: number, bw: number): SVGGElement => {
    const g = s('g', { class: `dt-pt${p.current ? ' cur' : ''}${p.to ? ' link' : ''}`, 'aria-label': p.text });
    g.style.setProperty('--i', String(i));
    if (p.to) {
      g.setAttribute('role', 'button');
      g.setAttribute('data-to', p.to);
    } else g.setAttribute('role', 'img');
    g.append(
      s('rect', {
        class: 'dt-hit',
        x: cx - Math.max(bw, step) / 2,
        y: 0,
        width: Math.max(bw, step),
        height: top + bh + 14,
      }),
    );
    return g;
  };
  if (b.style === 'bars') {
    const bw = Math.min(step * 0.7, 26);
    pts.forEach((p, i) => {
      const cx = i * step + step / 2;
      const hh = p.value > 0 ? Math.max(3, (p.value / max) * bh) : 1.5;
      const g = hit(p, i, cx, bw);
      const failH = p.fail && p.value > 0 ? Math.min(hh, Math.max(2, (p.fail / max) * bh)) : 0;
      if (failH > 0 && failH < hh) {
        g.append(
          s('rect', {
            class: 'dt-bar',
            x: (cx - bw / 2).toFixed(2),
            y: (top + bh - (hh - failH)).toFixed(2),
            width: bw.toFixed(2),
            height: (hh - failH).toFixed(2),
            rx: Math.min(3, bw / 2),
          }),
          s('rect', {
            class: 'dt-bar fail',
            x: (cx - bw / 2).toFixed(2),
            y: (top + bh - hh).toFixed(2),
            width: bw.toFixed(2),
            height: failH.toFixed(2),
            rx: Math.min(3, bw / 2),
          }),
        );
      } else
        g.append(
          s('rect', {
            class: `dt-bar${p.value > 0 ? '' : ' zero'}${failH > 0 ? ' fail' : ''}`,
            x: (cx - bw / 2).toFixed(2),
            y: (top + bh - hh).toFixed(2),
            width: bw.toFixed(2),
            height: hh.toFixed(2),
            rx: Math.min(3, bw / 2),
          }),
        );
      svg.append(g);
    });
  } else {
    const xy = pts.map(
      (p, i) => [n === 1 ? W / 2 : 8 + (i * (W - 16)) / (n - 1), top + bh - (p.value / max) * (bh - 6)] as const,
    );
    const d = 'M' + xy.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' L');
    svg.append(
      s('path', {
        class: 'dt-area',
        d: `${d} L${xy[n - 1][0].toFixed(1)},${top + bh} L${xy[0][0].toFixed(1)},${top + bh}Z`,
      }),
      s('path', { class: 'dt-line', d, pathLength: 1 }),
    );
    pts.forEach((p, i) => {
      const g = hit(p, i, xy[i][0], 20);
      g.append(
        s('circle', { class: 'dt-dot', cx: xy[i][0].toFixed(1), cy: xy[i][1].toFixed(1), r: p.current ? 4.2 : 3.2 }),
      );
      svg.append(g);
    });
  }
  pts.forEach((p, i) => {
    if (i % every === 0 || (i === n - 1 && n <= 12)) {
      const tx = s('text', {
        class: 'dt-tick',
        x: (b.style === 'line' ? (n === 1 ? W / 2 : 8 + (i * (W - 16)) / (n - 1)) : i * step + step / 2).toFixed(1),
        y: 100,
      });
      tx.textContent = p.label;
      svg.append(tx);
    }
  });
  svg.addEventListener('pointerover', (e) => {
    const g = (e.target as Element).closest<SVGGElement>('.dt-pt');
    const idx = g ? [...svg.querySelectorAll('.dt-pt')].indexOf(g) : -1;
    if (idx >= 0) show(pts[idx]);
  });
  svg.addEventListener('pointerleave', () => show(null));
  svg.addEventListener('focusin', (e) => {
    const g = (e.target as Element).closest<SVGGElement>('.dt-pt');
    const idx = g ? [...svg.querySelectorAll('.dt-pt')].indexOf(g) : -1;
    if (idx >= 0) show(pts[idx]);
  });
  svg.addEventListener('focusout', () => show(null));
  wrap.append(svg, read);
  if (b.stack) {
    const lg = h('div', 'dt-legend');
    lg.append(h('span', 'dt-lg', b.stack.rest), h('span', 'dt-lg fail', b.stack.part));
    wrap.append(lg);
  }
  if (pts.some((p) => p.to)) {
    wrap.setAttribute('data-rove', '');
    setupRove(wrap, '[data-to]');
  }
  host.append(wrap);
}
