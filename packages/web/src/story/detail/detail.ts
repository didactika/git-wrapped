import type { TFn } from '@git-wrapped/core';
import { medalParts } from '../../features/badges/medal';
import type { Look } from '@git-wrapped/core';
import { IC, breakParts } from '../shared/util';
import { numberFmt } from '../../features/admin/shared/format';
import { NavStack, type Block, type DetailView, type Metric, type Point, type Row } from './model';
import { roveKey, setupRove } from '../shared/rove';
import { ICON, h, hostFor, openShell, s, svgIcon, type Shell } from '../shared/sheet';

/*
 * Detail sheet of the story. On phones it rises from the bottom (bottom sheet); on wide screens it is a side panel that
 * goes inside the stage while the screen recomposes beside it. Each pressable row opens one more level and the back button (or a swipe to the right) returns.
 * No libraries: plain DOM. All text goes in through textContent.
 */

export interface DetailOptions {
  /** Turns the key of a row into its view (null if that datum does not exist). */
  resolve: (key: string) => DetailView | null;
  t: TFn;
  locale: string;
  reduce: boolean;
  /** Side panel (wide screen) instead of bottom sheet. */
  side?: boolean;
  /** Element that opened it: gets the focus back on closing. */
  origin?: HTMLElement | null;
  /** Palette of the screen it was opened from (`data-tone`); a view may bring its own. */
  tone?: string;
  /** Adds to a view what its blocks cannot say (the calendar of the active days). */
  decorate?: (view: DetailView, el: HTMLElement) => void;
  onClosing?: () => void;
  onClose?: () => void;
}
export interface DetailHandle { close(): void; go(key: string): void; back(): void; /** Switches to another view from scratch (in the side panel, without closing and reopening). */ replace(key: string): void; readonly depth: number; readonly isOpen: boolean }

let current: DetailHandle | null = null;
/** The sheet open right now, if any. */
export const openSheet = (): DetailHandle | null => (current?.isOpen ? current : null);

export function openDetail(root: HTMLElement, view: DetailView, o: DetailOptions): DetailHandle {
  const side = !!o.side;
  if (current?.isOpen) {
    if (side && current.isOpen && (current as DetailHandle & { __side?: boolean }).__side) { current.replace(view.key); return current; }
    current.close();
  }
  const { t } = o;
  let nav = new NavStack(view.key);
  const cache = new Map<string, DetailView>([[view.key, view]]);
  const cancels: (() => void)[] = [];
  let busy = false;
  const host = hostFor(root, side);

  const worn = new Set(host.querySelectorAll('.dt-layer'));
  const shell: Shell = openShell({
    host, behind: root.querySelector<HTMLElement>('.story-main'), side, reduce: o.reduce, origin: o.origin ?? null,
    fallbackFocus: root.querySelector<HTMLElement>('.player'), labels: { back: t('d.back'), close: t('d.close') },
    canBack: () => nav.canBack, onBack: () => goBack(),
    onKey: (e) => {
      if (roveKey(e, '[data-to]')) { e.stopPropagation(); return true; }
      if (e.key === 'ArrowLeft' && e.altKey) { e.preventDefault(); goBack(); return true; }
      if ((e.key === 'Enter' || e.key === ' ') && (e.target as Element).closest('g[data-to]')) { e.preventDefault(); go(((e.target as Element).closest('g[data-to]') as Element).getAttribute('data-to') as string); return true; }
      return false;
    },
    onClosing: o.onClosing,
    onClose: () => { cancels.splice(0).forEach((c) => c()); o.onClose?.(); },
  });
  // The sheet wears the look of the story it opens over.
  const wrap = root.querySelector<HTMLElement>('.story-wrap');
  host.querySelectorAll<HTMLElement>('.dt-layer').forEach((layer) => {
    if (worn.has(layer) || !wrap) return;
    for (const [k, v] of Object.entries(wrap.dataset)) if (k !== 'mode') layer.dataset[k] = v;
    for (let n = 0; n < wrap.style.length; n++) layer.style.setProperty(wrap.style[n]!, wrap.style.getPropertyValue(wrap.style[n]!));
  });
  const { sheet, head: headSlot, scroll, back, live } = shell;
  const id = sheet.id;

  const nf = new Map<number, Intl.NumberFormat>();
  const fmt = (v: number, dec = 0) => { let f = nf.get(dec); if (!f) { f = numberFmt(o.locale, { minimumFractionDigits: dec, maximumFractionDigits: dec }); nf.set(dec, f); } return f.format(v); };
  const metricText = (m: Metric, v: number) => `${m.prefix ?? ''}${fmt(v, m.decimals ?? 0)}${m.suffix ?? ''}`;
  const CHEVRON = ICON.chevron; const CHECK = ICON.check;

  const resolve = (key: string): DetailView | null => { let v = cache.get(key) ?? null; if (!v) { v = o.resolve(key); if (v) cache.set(key, v); } return v; };

  // ───── contenido ─────
  function metricBlock(items: Metric[], b: HTMLElement): void {
    const box = h('div', `dt-metrics${items.length > 3 ? ' grid' : ''}`);
    items.forEach((m, i) => {
      const cell = h('div', 'dt-m');
      const len = metricText(m, m.value).length; const num = h('b', len > 8 ? 'dt-num long xlong' : len > (i ? 7 : 5) ? 'dt-num long' : 'dt-num', metricText(m, m.value)); num.setAttribute('aria-hidden', 'true');
      const sr = h('span', 'dt-sr', `${metricText(m, m.value)} ${m.label}`);
      cell.append(num, h('span', 'dt-ml', m.label), sr);
      if (m.note) cell.append(h('small', 'dt-mn', m.note));
      box.append(cell);
      if (!o.reduce && m.value !== 0) countUp(num, m, i);
    });
    b.append(box);
  }
  function countUp(el: HTMLElement, m: Metric, i: number): void {
    el.textContent = metricText(m, 0);
    let raf = 0; let timer = 0;
    const run = () => {
      const t0 = performance.now(); const dur = 900;
      const step = (now: number) => { const p = Math.max(0, Math.min(1, (now - t0) / dur)); /* the first frame may be earlier than t0 */ const e = 1 - Math.pow(1 - p, 4); el.textContent = metricText(m, m.value * e); if (p < 1) raf = requestAnimationFrame(step); else el.textContent = metricText(m, m.value); };
      raf = requestAnimationFrame(step);
    };
    timer = window.setTimeout(run, 160 + i * 90);
    cancels.push(() => { clearTimeout(timer); cancelAnimationFrame(raf); el.textContent = metricText(m, m.value); });
  }
  function ringBlock(b: Extract<Block, { kind: 'ring' }>, host: HTMLElement): void {
    const R = 30; const C = 2 * Math.PI * R;
    const box = h('div', 'dt-ring');
    const svg = s('svg', { viewBox: '0 0 80 80', 'aria-hidden': 'true' });
    svg.append(s('circle', { class: 'dt-ring-bg', cx: 40, cy: 40, r: R }));
    const arc = s('circle', { class: 'dt-ring-fg', cx: 40, cy: 40, r: R, 'stroke-dasharray': C.toFixed(2), 'stroke-dashoffset': (C * (1 - b.ratio)).toFixed(2) });
    if (!o.reduce) { arc.style.strokeDashoffset = C.toFixed(2); requestAnimationFrame(() => requestAnimationFrame(() => { arc.style.strokeDashoffset = (C * (1 - b.ratio)).toFixed(2); })); }
    svg.append(arc);
    const lab = h('div', 'dt-ring-l'); lab.append(h('b', '', b.value), h('span', '', b.label));
    box.append(svg, lab); host.append(box);
  }
  function seriesBlock(b: Extract<Block, { kind: 'series' }>, host: HTMLElement): void {
    const pts = b.points; const n = pts.length; const W = 300; const top = 6; const bh = 74;
    const max = Math.max(1, ...pts.map((p) => p.value)); const step = W / n;
    const wrap = h('div', 'dt-chart'); wrap.setAttribute('role', 'group'); if (b.title) wrap.setAttribute('aria-label', b.title);
    const svg = s('svg', { viewBox: `0 0 ${W} 104`, class: b.style === 'line' ? 'line' : 'bars' }); svg.setAttribute('focusable', 'false');
    const read = h('p', 'dt-read');
    const base = pts.find((p) => p.current) ?? pts.reduce((a, p) => (p.value > a.value ? p : a), pts[0] as Point);
    read.textContent = base.text;
    const show = (p: Point | null) => { read.textContent = (p ?? base).text; };
    const every = Math.ceil(n / 8);
    svg.append(s('line', { class: 'dt-axis', x1: 0, x2: W, y1: top + bh, y2: top + bh }));
    const hit = (p: Point, i: number, cx: number, bw: number): SVGGElement => {
      const g = s('g', { class: `dt-pt${p.current ? ' cur' : ''}${p.to ? ' link' : ''}`, 'aria-label': p.text }); g.style.setProperty('--i', String(i));
      if (p.to) { g.setAttribute('role', 'button'); g.setAttribute('data-to', p.to); } else g.setAttribute('role', 'img');
      g.append(s('rect', { class: 'dt-hit', x: cx - Math.max(bw, step) / 2, y: 0, width: Math.max(bw, step), height: top + bh + 14 }));
      return g;
    };
    if (b.style === 'bars') {
      const bw = Math.min(step * 0.7, 26);
      pts.forEach((p, i) => {
        const cx = i * step + step / 2; const hh = p.value > 0 ? Math.max(3, (p.value / max) * bh) : 1.5;
        const g = hit(p, i, cx, bw);
        const failH = p.fail && p.value > 0 ? Math.min(hh, Math.max(2, (p.fail / max) * bh)) : 0;
        if (failH > 0 && failH < hh) {
          g.append(s('rect', { class: 'dt-bar', x: (cx - bw / 2).toFixed(2), y: (top + bh - (hh - failH)).toFixed(2), width: bw.toFixed(2), height: (hh - failH).toFixed(2), rx: Math.min(3, bw / 2) }), s('rect', { class: 'dt-bar fail', x: (cx - bw / 2).toFixed(2), y: (top + bh - hh).toFixed(2), width: bw.toFixed(2), height: failH.toFixed(2), rx: Math.min(3, bw / 2) }));
        } else g.append(s('rect', { class: `dt-bar${p.value > 0 ? '' : ' zero'}${failH > 0 ? ' fail' : ''}`, x: (cx - bw / 2).toFixed(2), y: (top + bh - hh).toFixed(2), width: bw.toFixed(2), height: hh.toFixed(2), rx: Math.min(3, bw / 2) }));
        svg.append(g);
      });
    } else {
      const xy = pts.map((p, i) => [n === 1 ? W / 2 : 8 + (i * (W - 16)) / (n - 1), top + bh - (p.value / max) * (bh - 6)] as const);
      const d = 'M' + xy.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' L');
      svg.append(s('path', { class: 'dt-area', d: `${d} L${xy[n - 1][0].toFixed(1)},${top + bh} L${xy[0][0].toFixed(1)},${top + bh}Z` }), s('path', { class: 'dt-line', d, pathLength: 1 }));
      pts.forEach((p, i) => {
        const g = hit(p, i, xy[i][0], 20);
        g.append(s('circle', { class: 'dt-dot', cx: xy[i][0].toFixed(1), cy: xy[i][1].toFixed(1), r: p.current ? 4.2 : 3.2 }));
        svg.append(g);
      });
    }
    pts.forEach((p, i) => { if (i % every === 0 || i === n - 1 && n <= 12) { const tx = s('text', { class: 'dt-tick', x: (b.style === 'line' ? (n === 1 ? W / 2 : 8 + (i * (W - 16)) / (n - 1)) : i * step + step / 2).toFixed(1), y: 100 }); tx.textContent = p.label; svg.append(tx); } });
    svg.addEventListener('pointerover', (e) => { const g = (e.target as Element).closest<SVGGElement>('.dt-pt'); const idx = g ? [...svg.querySelectorAll('.dt-pt')].indexOf(g) : -1; if (idx >= 0) show(pts[idx]); });
    svg.addEventListener('pointerleave', () => show(null));
    svg.addEventListener('focusin', (e) => { const g = (e.target as Element).closest<SVGGElement>('.dt-pt'); const idx = g ? [...svg.querySelectorAll('.dt-pt')].indexOf(g) : -1; if (idx >= 0) show(pts[idx]); });
    svg.addEventListener('focusout', () => show(null));
    wrap.append(svg, read); if (b.stack) { const lg = h('div', 'dt-legend'); lg.append(h('span', 'dt-lg', b.stack.rest), h('span', 'dt-lg fail', b.stack.part)); wrap.append(lg); } if (pts.some((p) => p.to)) { wrap.setAttribute('data-rove', ''); setupRove(wrap, '[data-to]'); }
    host.append(wrap);
  }
  function rowsBlock(rows: Row[], host: HTMLElement): void {
    const ul = h('ul', 'dt-rows');
    rows.forEach((r, i) => {
      const li = h('li'); li.style.setProperty('--i', String(i));
      const row = r.to ? h('button', 'dt-row link') : h('div', 'dt-row');
      if (r.to) { (row as HTMLButtonElement).type = 'button'; row.setAttribute('data-to', r.to); }
      if (r.current) { row.classList.add('cur'); row.setAttribute('aria-current', 'true'); }
      if (r.lead) row.append(h('span', 'dt-lead', r.lead));
      const main = h('span', 'dt-rmain'); main.append(h('span', 'dt-rl', r.label)); if (r.sub) main.append(h('small', 'dt-rs', r.sub));
      row.append(main);
      if (r.value) row.append(h('span', 'dt-rv', r.value));
      if (r.to) row.append(svgIcon(CHEVRON));
      if (r.share !== undefined) { const tr = h('span', 'dt-track'); const f = h('i'); f.style.setProperty('--w', `${Math.max(2, Math.round(r.share * 100))}%`); tr.append(f); row.append(tr); }
      li.append(row); ul.append(li);
    });
    host.append(ul);
  }
  function chipsBlock(b: Extract<Block, { kind: 'chips' }>, host: HTMLElement): void {
    const box = h('div', 'dt-chips');
    b.chips.forEach((c) => {
      const e = c.to ? h('button', `dt-chip link${c.on ? ' on' : ''}`) : h('span', `dt-chip${c.on ? ' on' : ''}`);
      if (c.to) { (e as HTMLButtonElement).type = 'button'; e.setAttribute('data-to', c.to); }
      if (c.on) e.setAttribute('aria-current', 'true');
      e.append(h('span', '', c.label)); if (c.to) e.append(svgIcon(CHEVRON));
      box.append(e);
    });
    host.append(box);
  }
  function progressBlock(b: Extract<Block, { kind: 'progress' }>, host: HTMLElement): void {
    const box = h('div', 'dt-prog');
    const tr = h('div', 'dt-ptrack'); tr.setAttribute('role', 'progressbar'); tr.setAttribute('aria-valuemin', '0'); tr.setAttribute('aria-valuemax', '100'); tr.setAttribute('aria-valuenow', String(Math.round(b.ratio * 100))); tr.setAttribute('aria-label', b.caption);
    const f = h('i'); f.style.setProperty('--w', `${Math.round(b.ratio * 100)}%`); tr.append(f);
    box.append(tr, h('p', 'dt-pcap', b.caption));
    const ul = h('ul', 'dt-parts');
    b.parts.forEach((p) => { const li = h('li', p.met ? 'ok' : ''); li.append(svgIcon(p.met ? CHECK : ''), h('span', 'dt-pl', p.label), h('span', 'dt-pv', `${p.value} · ${p.target}`)); ul.append(li); });
    box.append(ul); host.append(box);
  }

  function render(v: DetailView): HTMLElement {
    const root2 = h('div', 'dt-view'); root2.style.setProperty('--accent', v.accent ?? 'var(--dt-primary)');
    const head = h('header', 'dt-head');
    const med = h('span', 'dt-medal'); med.setAttribute('aria-hidden', 'true');
    // The drawing of an icon: a constant of the library, never data.
    const glyph = (cls = ''): SVGSVGElement => { const ic = s('svg', { viewBox: '0 0 24 24', ...(cls ? { class: cls } : {}) }); ic.innerHTML = (Object.hasOwn(IC, v.icon ?? 'star') ? IC[v.icon ?? 'star'] : IC.star) ?? ''; return ic; };
    const { image, locked, ...look } = v.look ?? {};
    const m = medalParts(image ? { own: image } : undefined, { ...(look as Look), image: image ? 'own' : undefined }, { locked });
    med.className += m.cls;
    if (m.tint) { med.style.setProperty('--tint', m.tint.fill); med.style.setProperty('--on-tint', m.tint.ink); }
    if (!m.shape) med.append(glyph());
    else {
      const shape = s('svg', { class: 'mdl-shape', viewBox: '-2 -2 104 104' }); shape.append(...m.paths.map(([c, d]) => s('path', { class: c, d })));
      med.append(shape);
      if (m.src) { const img = h('img', 'mdl-img'); img.src = m.src; img.alt = ''; img.style.clipPath = m.clip; med.append(img); }
      else med.append(glyph('mdl-icon'));
    }
    const txt = h('div', 'dt-ht');
    if (v.kicker) txt.append(h('p', 'dt-kicker', v.kicker));
    const title = h('h2', 'dt-title'); title.id = `${id}-t`; title.tabIndex = -1;
    breakParts(v.title).forEach((part, i) => title.append(...(i ? [h('wbr'), part] : [part])));
    txt.append(title); if (v.subtitle) txt.append(h('p', 'dt-sub', v.subtitle));
    head.append(med, txt); root2.append(head);
    v.blocks.forEach((b, k) => {
      const blk = h('section', `dt-blk dt-b-${b.kind}`); blk.style.setProperty('--k', String(k + 1));
      if ('title' in b && b.title && b.kind !== 'series') blk.append(h('h3', 'dt-h3', b.title));
      if (b.kind === 'series' && b.title) blk.append(h('h3', 'dt-h3', b.title));
      switch (b.kind) {
        case 'metrics': metricBlock(b.items, blk); break;
        case 'ring': ringBlock(b, blk); break;
        case 'series': seriesBlock(b, blk); break;
        case 'ranking': case 'list': rowsBlock(b.rows, blk); break;
        case 'chips': chipsBlock(b, blk); break;
        case 'progress': progressBlock(b, blk); break;
        case 'text': blk.append(h('p', 'dt-text', b.text)); break;
      }
      root2.append(blk);
    });
    o.decorate?.(v, root2);
    return root2;
  }

  // ───── navigation ─────
  const prevTitle = () => { const k = nav.below?.key; return k ? (cache.get(k) ?? o.resolve(k))?.title ?? '' : ''; };
  function chrome(v: DetailView): void {
    sheet.setAttribute('aria-labelledby', `${id}-t`);
    back.hidden = !nav.canBack;
    shell.backLabel.textContent = nav.canBack ? prevTitle() : '';
    live.textContent = v.title;
  }
  function show(key: string, dir: 'in' | 'push' | 'pop', scrollTo = 0): void {
    const v = resolve(key); if (!v) return;
    cancels.splice(0).forEach((c) => c());
    const h0 = sheet.getBoundingClientRect().height;
    const el = render(v);
    shell.layer.dataset.tone = v.tone ?? o.tone ?? 'blue';
    const head = el.querySelector<HTMLElement>(':scope > .dt-head')!;
    headSlot.replaceChildren(head); scroll.replaceChildren(el); scroll.scrollTop = scrollTo;
    chrome(v);
    const title = head.querySelector<HTMLElement>('.dt-title');
    if (dir !== 'in') title?.focus({ preventScroll: true });
    if (o.reduce || typeof el.animate !== 'function') return;
    if (dir !== 'in') {
      const dx = dir === 'push' ? 34 : -34;
      el.animate([{ opacity: 0, transform: `translateX(${dx}px)` }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.9,.2,1)' });
      const h1 = sheet.getBoundingClientRect().height;
      if (!side && Math.abs(h1 - h0) > 2) sheet.animate([{ height: `${h0}px` }, { height: `${h1}px` }], { duration: 380, easing: 'cubic-bezier(.2,.9,.2,1)' });
    }
  }
  function go(key: string): void {
    if (!shell.isOpen || busy) return;
    if (!resolve(key)) return;
    nav.remember(scroll.scrollTop);
    const ev = nav.go(key);
    if (ev === 'none') return;
    show(key, ev === 'pop' ? 'pop' : 'push', ev === 'pop' ? (nav.top?.scroll ?? 0) : 0);
  }
  function goBack(): void {
    if (!shell.isOpen || !nav.canBack) return;
    const prev = nav.back(); if (!prev) return;
    show(prev.key, 'pop', prev.scroll);
  }
  function replace(key: string): void {
    if (!shell.isOpen || !resolve(key)) return;
    nav = new NavStack(key);
    show(key, 'in');
    scroll.scrollTop = 0;
    requestAnimationFrame(() => sheet.querySelector<HTMLElement>('.dt-title')?.focus({ preventScroll: true }));
  }

  shell.layer.addEventListener('click', (e) => {
    const to = (e.target as Element).closest('[data-to]')?.getAttribute('data-to');
    if (to) go(to);
  });

  // ───── entrada ─────
  show(view.key, 'in');
  sheet.focus({ preventScroll: true });
  requestAnimationFrame(() => { if (shell.isOpen) sheet.querySelector<HTMLElement>('.dt-title')?.focus({ preventScroll: true }); });

  const handleObj: DetailHandle & { __side?: boolean } = {
    close: shell.close, go, back: goBack, replace, get depth() { return nav.depth; },
    get isOpen() { return shell.isOpen; },
    __side: side,
  };
  current = handleObj;
  return handleObj;
}
