import type { TFn } from '@git-wrapped/core';
import { IC } from './util';
import { NavStack, type Block, type DetailView, type Metric, type Point, type Row } from './model';
import { roveKey, setupRove } from './rove';

/*
 * Hoja de detalle de la historia. En el móvil sube desde abajo (hoja inferior); en pantallas anchas es un panel
 * lateral. Se cierra con la x, con Escape, tocando fuera o arrastrando; cada fila pulsable abre un nivel más y el
 * botón atrás (o un gesto hacia la derecha) vuelve. Mientras está abierta, el resto de la página es inerte.
 * Sin librerías: DOM puro. Todo texto entra con textContent.
 */

export interface DetailOptions {
  /** Convierte la clave de una fila en su vista (null si ese dato no existe). */
  resolve: (key: string) => DetailView | null;
  t: TFn;
  locale: string;
  reduce: boolean;
  /** Elemento que la abrió: recupera el foco al cerrar. */
  origin?: HTMLElement | null;
  onClose?: () => void;
}
export interface DetailHandle { close(): void; go(key: string): void; back(): void; readonly depth: number; readonly isOpen: boolean }

const NS = 'http://www.w3.org/2000/svg';
const CHEVRON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
const BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', txt?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt !== undefined) e.textContent = txt;
  return e;
}
function s<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}
const svgIcon = (html: string): HTMLSpanElement => { const e = h('span', 'dt-ic'); e.innerHTML = html; return e; };

let uid = 0;
let current: DetailHandle | null = null;
/** La hoja abierta ahora mismo, si la hay. */
export const openSheet = (): DetailHandle | null => (current?.isOpen ? current : null);

export function openDetail(root: HTMLElement, view: DetailView, o: DetailOptions): DetailHandle {
  if (current?.isOpen) current.close();
  const { t } = o; const id = `dt${++uid}`;
  const side = matchMedia('(min-width:900px)').matches;
  const nav = new NavStack(view.key);
  const cache = new Map<string, DetailView>([[view.key, view]]);
  const cancels: (() => void)[] = [];
  let open = true; let busy = false;
  const behind = root.querySelector<HTMLElement>('.story-wrap');

  const layer = h('div', `dt-layer ${side ? 'dt-side' : 'dt-bottom'}${o.reduce ? ' dt-still' : ''}`);
  const scrim = h('div', 'dt-scrim');
  const sheet = h('div', 'dt-sheet'); sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.tabIndex = -1;
  const grab = h('div', 'dt-grab');
  const handle = h('span', 'dt-handle'); handle.setAttribute('aria-hidden', 'true');
  const bar = h('div', 'dt-top');
  const back = h('button', 'dt-back'); back.type = 'button'; back.append(svgIcon(BACK), h('span', 'dt-backl'));
  back.setAttribute('aria-label', t('d.back'));
  const x = h('button', 'dt-x'); x.type = 'button'; x.append(svgIcon(CLOSE)); x.setAttribute('aria-label', t('d.close'));
  bar.append(back, x); grab.append(handle, bar);
  const scroll = h('div', 'dt-scroll');
  const live = h('p', 'dt-sr'); live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite');
  sheet.append(grab, scroll, live); layer.append(scrim, sheet); root.append(layer);

  const nf = new Map<number, Intl.NumberFormat>();
  const fmt = (v: number, dec = 0) => { let f = nf.get(dec); if (!f) { f = new Intl.NumberFormat(o.locale, { minimumFractionDigits: dec, maximumFractionDigits: dec }); nf.set(dec, f); } return f.format(v); };
  const metricText = (m: Metric, v: number) => `${m.prefix ?? ''}${fmt(v, m.decimals ?? 0)}${m.suffix ?? ''}`;

  const resolve = (key: string): DetailView | null => { let v = cache.get(key) ?? null; if (!v) { v = o.resolve(key); if (v) cache.set(key, v); } return v; };

  // ───── contenido ─────
  function metricBlock(items: Metric[], b: HTMLElement): void {
    const box = h('div', `dt-metrics${items.length === 1 ? ' one' : ''}`);
    items.forEach((m, i) => {
      const cell = h('div', 'dt-m');
      const num = h('b', metricText(m, m.value).length > 7 ? 'dt-num long' : 'dt-num', metricText(m, m.value)); num.setAttribute('aria-hidden', 'true');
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
      const step = (now: number) => { const p = Math.min(1, (now - t0) / dur); const e = 1 - Math.pow(1 - p, 4); el.textContent = metricText(m, m.value * e); if (p < 1) raf = requestAnimationFrame(step); else el.textContent = metricText(m, m.value); };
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
        g.append(s('rect', { class: `dt-bar${p.value > 0 ? '' : ' zero'}`, x: (cx - bw / 2).toFixed(2), y: (top + bh - hh).toFixed(2), width: bw.toFixed(2), height: hh.toFixed(2), rx: Math.min(3, bw / 2) }));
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
    wrap.append(svg, read); if (pts.some((p) => p.to)) { wrap.setAttribute('data-rove', ''); setupRove(wrap, '[data-to]'); }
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
    const med = h('span', 'dt-medal'); med.setAttribute('aria-hidden', 'true'); const ic = s('svg', { viewBox: '0 0 24 24' }); ic.innerHTML = (Object.hasOwn(IC, v.icon ?? 'star') ? IC[v.icon ?? 'star'] : IC.star) ?? ''; med.append(ic);
    const txt = h('div', 'dt-ht');
    if (v.kicker) txt.append(h('p', 'dt-kicker', v.kicker));
    const title = h('h2', 'dt-title', v.title); title.id = `${id}-t`; title.tabIndex = -1;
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
    return root2;
  }

  // ───── navegación ─────
  const prevTitle = () => { const k = nav.below?.key; return k ? (cache.get(k) ?? o.resolve(k))?.title ?? '' : ''; };
  function chrome(v: DetailView): void {
    sheet.setAttribute('aria-labelledby', `${id}-t`);
    back.hidden = !nav.canBack;
    (back.querySelector('.dt-backl') as HTMLElement).textContent = nav.canBack ? prevTitle() : '';
    live.textContent = v.title;
  }
  function show(key: string, dir: 'in' | 'push' | 'pop', scrollTo = 0): void {
    const v = resolve(key); if (!v) return;
    cancels.splice(0).forEach((c) => c());
    const h0 = sheet.getBoundingClientRect().height;
    const el = render(v);
    scroll.replaceChildren(el); scroll.scrollTop = scrollTo;
    chrome(v);
    const title = el.querySelector<HTMLElement>('.dt-title');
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
    if (!open || busy) return;
    if (!resolve(key)) return;
    nav.remember(scroll.scrollTop);
    const ev = nav.go(key);
    if (ev === 'none') return;
    show(key, ev === 'pop' ? 'pop' : 'push', ev === 'pop' ? (nav.top?.scroll ?? 0) : 0);
  }
  function goBack(): void {
    if (!open || !nav.canBack) return;
    const prev = nav.back(); if (!prev) return;
    show(prev.key, 'pop', prev.scroll);
  }

  // ───── abrir y cerrar ─────
  const ease = 'cubic-bezier(.2,1.12,.3,1)';
  function close(): void {
    if (!open) return;
    open = false; cancels.splice(0).forEach((c) => c());
    let over = false;
    const done = () => {
      if (over) return; over = true;
      layer.remove(); if (behind) { behind.inert = false; behind.classList.remove('dt-behind'); }
      document.removeEventListener('keydown', onKey, true);
      const og = o.origin; if (og && og.isConnected) og.focus({ preventScroll: true }); else root.querySelector<HTMLElement>('.player')?.focus({ preventScroll: true });
      o.onClose?.();
    };
    layer.classList.add('closing');
    if (o.reduce || typeof sheet.animate !== 'function') { done(); return; }
    const from = sheet.style.transform || 'none'; const to = side ? 'translateX(110%)' : 'translateY(110%)';
    const a = sheet.animate([{ transform: from }, { transform: to }], { duration: 260, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' });
    scrim.animate([{ opacity: Number(scrim.style.opacity || 1) }, { opacity: 0 }], { duration: 260, fill: 'forwards' });
    a.onfinish = done; a.oncancel = done; window.setTimeout(done, 420);
  }

  function onKey(e: KeyboardEvent): void {
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key === 'ArrowLeft' && e.altKey) { e.preventDefault(); goBack(); return; }
    if (e.key === 'Tab') {
      const f = [...sheet.querySelectorAll<HTMLElement>('button:not([hidden]):not([disabled]),[tabindex="0"],[data-to][tabindex="0"]')].filter((n) => n.offsetParent !== null || n instanceof SVGElement);
      if (!f.length) { e.preventDefault(); return; }
      const first = f[0] as HTMLElement; const last = f[f.length - 1] as HTMLElement; const a = document.activeElement as HTMLElement | null;
      if (!sheet.contains(a)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && (a === first || a === sheet || a?.classList.contains('dt-title'))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
      return;
    }
    if (sheet.contains(e.target as Node)) {
      if (roveKey(e, '[data-to]')) { e.stopPropagation(); return; }
      if ((e.key === 'Enter' || e.key === ' ') && (e.target as Element).closest('g[data-to]')) { e.preventDefault(); go(((e.target as Element).closest('g[data-to]') as Element).getAttribute('data-to') as string); }
    }
    // El reproductor de debajo no debe reaccionar a las flechas mientras la hoja está abierta.
    if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End' || e.key === ' ') e.stopPropagation();
  }
  document.addEventListener('keydown', onKey, true);

  layer.addEventListener('click', (e) => {
    const tgt = e.target as Element;
    if (tgt === scrim) { close(); return; }
    const to = tgt.closest('[data-to]')?.getAttribute('data-to');
    if (to) go(to);
  });
  x.addEventListener('click', close);
  back.addEventListener('click', goBack);
  // la hoja no deja pasar los toques al avance y retroceso de la historia
  for (const ev of ['pointerdown', 'pointerup', 'click'] as const) layer.addEventListener(ev, (e) => e.stopPropagation());

  // ───── arrastrar para cerrar y gesto de volver ─────
  let drag: { x0: number; y0: number; id: number; kind: 'close' | 'back' | null; last: number; lt: number; v: number; from: 'grab' | 'body' } | null = null;
  const dist = () => (side ? sheet.offsetWidth : sheet.offsetHeight);
  const onDown = (e: PointerEvent, from: 'grab' | 'body') => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if ((e.target as Element).closest('button,[data-to]') && from === 'grab') return;
    drag = { x0: e.clientX, y0: e.clientY, id: e.pointerId, kind: null, last: 0, lt: e.timeStamp, v: 0, from };
  };
  const onMove = (e: PointerEvent) => {
    const d = drag; if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x0; const dy = e.clientY - d.y0;
    if (!d.kind) {
      const main = side ? dx : dy; const cross = side ? dy : dx;
      if (d.from === 'grab' && main > 6 && main > Math.abs(cross)) d.kind = 'close';
      else if (d.from === 'body' && nav.canBack && dx > 14 && dx > Math.abs(dy) * 1.6) d.kind = 'back';
      else if (d.from === 'body' && !side && scroll.scrollTop <= 0 && dy > 10 && dy > Math.abs(dx) * 1.6 && e.pointerType === 'mouse') d.kind = 'close';
      else return;
      try { sheet.setPointerCapture(e.pointerId); } catch { /* puntero ya liberado */ }
      sheet.style.transition = 'none';
    }
    if (d.kind === 'close') {
      const m = Math.max(0, side ? dx : dy);
      sheet.style.transform = side ? `translateX(${m}px)` : `translateY(${m}px)`;
      scrim.style.opacity = String(Math.max(0, 1 - m / (dist() * 0.9)));
      d.v = (m - d.last) / Math.max(1, e.timeStamp - d.lt); d.last = m; d.lt = e.timeStamp;
    } else if (d.kind === 'back') {
      scroll.style.transform = `translateX(${Math.max(0, Math.min(dx, 140))}px)`; scroll.style.opacity = String(Math.max(0.3, 1 - dx / 300));
    }
  };
  const onUp = (e: PointerEvent) => {
    const d = drag; if (!d || e.pointerId !== d.id) return; drag = null;
    if (!d.kind) return;
    const dx = e.clientX - d.x0;
    if (d.kind === 'back') {
      scroll.style.transform = ''; scroll.style.opacity = '';
      if (dx > 70) goBack();
      return;
    }
    const m = Math.max(0, side ? dx : e.clientY - d.y0);
    if (m > Math.min(150, dist() * 0.28) || d.v > 0.55) { close(); return; }
    // vuelve a su sitio con un resorte
    const cur = sheet.style.transform; sheet.style.transform = ''; scrim.style.opacity = '';
    if (!o.reduce && typeof sheet.animate === 'function') sheet.animate([{ transform: cur }, { transform: 'none' }], { duration: 480, easing: ease });
    sheet.style.transition = '';
  };
  grab.addEventListener('pointerdown', (e) => onDown(e, 'grab'));
  scroll.addEventListener('pointerdown', (e) => onDown(e, 'body'));
  sheet.addEventListener('pointermove', onMove);
  sheet.addEventListener('pointerup', onUp); sheet.addEventListener('pointercancel', onUp);

  // ───── entrada ─────
  if (behind) { behind.inert = true; behind.classList.add('dt-behind'); }
  show(view.key, 'in');
  sheet.focus({ preventScroll: true });
  if (!o.reduce && typeof sheet.animate === 'function') {
    sheet.animate([{ transform: side ? 'translateX(100%)' : 'translateY(100%)' }, { transform: 'none' }], { duration: 560, easing: ease });
    scrim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' });
  }
  requestAnimationFrame(() => { if (open) sheet.querySelector<HTMLElement>('.dt-title')?.focus({ preventScroll: true }); });

  // Si la página se vuelve a pintar con la hoja abierta (cambio de ruta), la hoja desaparece sin pasar por close(): se limpia aquí.
  const handleObj: DetailHandle = {
    close, go, back: goBack, get depth() { return nav.depth; },
    get isOpen() {
      if (open && !layer.isConnected) { open = false; cancels.splice(0).forEach((c) => c()); document.removeEventListener('keydown', onKey, true); o.onClose?.(); }
      return open;
    },
  };
  current = handleObj;
  return handleObj;
}
