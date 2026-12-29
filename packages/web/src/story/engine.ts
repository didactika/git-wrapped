import type { TFn, WrappedBundle } from '@git-wrapped/core';
import { slideDef, tapVars, type SlideDef } from './slides';
import type { Ctx } from './ctx';
import { toneOf } from './model';
import { confettiFx, crystalFx, printFx, snapshotCrystal, type FxCtx, type Stop } from './fx';
import { moduleSlide } from '../modules';
import { $, $$, esc } from './util';
import { isInteractive, openKey, prepareDetail } from './interact';
import { openSheet } from './detail';
import { roveKey } from './rove';
import { STAGE_RATIO, TABLET_QUERY, TABLET_RATIO, WIDE_QUERY, actGroups, autoNext, centerScroll, jumpAct, stageBox, tapDir, type Mode } from './layout';
import { fitText } from './fit';

const SVG = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const P = { prev: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', pause: 'M8 5v14M16 5v14', play: 'M7 4l12 8-12 8z', share: 'M12 16V4M7 8l5-5 5 5M5 13v7h14v-7' };

export interface StoryOptions { t: TFn; locale: string; /** Pantalla con la que empezar (0 por defecto). */ start?: number }
export interface StoryHandle { destroy(): void }

export function mountStory(root: HTMLElement, b: WrappedBundle, o: StoryOptions): StoryHandle {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nf = new Intl.NumberFormat(o.locale); const df = new Intl.NumberFormat(o.locale, { maximumFractionDigits: 1 });
  const ctx: Ctx = { b, s: b.stats, t: o.t, n: (v) => nf.format(v), d: (v) => df.format(v), locale: o.locale, name: b.person.name, touch: matchMedia('(pointer: coarse)').matches };
  const defs = b.slides.map((id) => slideDef(id)).filter((d): d is SlideDef => !!d);
  const t = o.t;
  const groups = actGroups(defs.map((d) => d.act));
  const actName = (n: number): string => `${t('ui.act')} ${n + 1} · ${t('act.' + groups[n]!.act)}`;
  // `mode` es la composición de las pantallas (apaisada desde tableta); `side`, si las hojas van a un lado (escritorio).
  const mq = matchMedia(WIDE_QUERY); const mqTablet = matchMedia(TABLET_QUERY);
  let mode: Mode = mqTablet.matches ? 'wide' : 'narrow'; let side = mq.matches;

  const tile = (d: SlideDef, i: number) => `<button type="button" class="th" data-go="${i}" style="--bgc:var(--${d.c[0]});--fgc:var(--${d.c[1]});--hi:var(--${d.c[2]})" aria-label="${esc(t('slide.' + d.id))}" tabindex="-1"><span class="tt">${esc(t('slide.' + d.id))}</span><span class="seg tb"><i></i></span></button>`;
  root.innerHTML = `<div class="story-wrap" data-mode="${mode}"><div class="story-main"><div class="player" tabindex="0" data-mode="${mode}">
    <div class="sdeck"><button type="button" class="nv nv-prev" data-a="prev" aria-label="${esc(t('ui.prev'))}" title="${esc(t('ui.prev'))}">${SVG(P.prev)}</button>
    <div class="phone"><div class="stage" data-mode="${mode}">
      <div class="prog" aria-hidden="true">${defs.map(() => '<span class="seg"><i></i></span>').join('')}</div><span class="actl"></span><span class="toast" role="status"></span>
      <button type="button" class="shr-btn" data-a="share" aria-label="${esc(t('ui.share'))}" title="${esc(t('ui.share'))}">${SVG(P.share)}</button>
      ${defs.map((d) => {
        const st = `--bgc:var(--${d.c[0]});--fgc:var(--${d.c[1]});--hi:var(--${d.c[2]});--lo:var(--${d.c[3]})`;
        const html = d.html(ctx);
        return `<article class="slide sl-${d.id}" style="${st}" aria-label="${esc(t('slide.' + d.id))}"><div class="bgfx" aria-hidden="true"><i></i><i></i><i></i></div>${html}</article>`;
      }).join('')}
    </div></div>
    <button type="button" class="nv nv-next" data-a="next" aria-label="${esc(t('ui.next'))}" title="${esc(t('ui.next'))}">${SVG(P.next)}</button></div>
    <div class="sbar"><div class="ctrl"><button type="button" data-a="prev" aria-label="${esc(t('ui.prev'))}">${SVG(P.prev)}</button><button type="button" data-a="pp" aria-label="${esc(t('ui.pause'))}">${SVG(P.pause)}</button><button type="button" data-a="next" aria-label="${esc(t('ui.next'))}">${SVG(P.next)}</button></div>
    <p class="cap" data-hint></p></div>
    <nav class="rail" aria-label="${esc(t('ui.screens'))}"><div class="rail-in">${groups.map((g, n) => `<div class="rg" role="group" aria-label="${esc(actName(n))}"><span class="rl">${esc(actName(n))}</span><div class="rt">${defs.slice(g.start, g.start + g.count).map((d, k) => tile(d, g.start + k)).join('')}</div></div>`).join('')}</div></nav>
  </div>
  <p class="sr" role="status" aria-live="polite" data-live></p></div></div>`;

  const player = $('.player', root); const stage = $('.stage', root); const prog = $('.prog', root); const toast = $('.toast', root); const rail = $('.rail', root); const railIn = $('.rail-in', root); const deck = $('.sdeck', root);
  const slides = $$('.slide', root); const segs = $$('.prog .seg', root); const rsegs = $$('.rail .seg', root); const tiles = $$('.th', root);
  let idx = 0; let user = false; let hov = false; let off = false; let det = false; let pt = 0; let stopFx: Stop | null = null; let counter = 0; let tt = 0; let rz = 0;
  let share: { close(): void; readonly isOpen: boolean } | null = null;
  const cleanups: (() => void)[] = [];
  const on = (el: HTMLElement | Window | Document | MediaQueryList, ev: string, fn: (e: never) => void) => { el.addEventListener(ev, fn as EventListener); cleanups.push(() => el.removeEventListener(ev, fn as EventListener)); };

  // Aviso breve (solo para errores): no es un globo de ayuda, ocupa un sitio fijo al pie de la pantalla.
  const hideToast = () => toast.classList.remove('on');
  const say = (text: string) => { toast.textContent = text; toast.classList.add('on'); clearTimeout(tt); tt = window.setTimeout(hideToast, 2800); };
  // Detalle o compartir: una hoja que pausa la historia mientras está abierta (hoja inferior en el móvil, panel lateral en pantalla ancha).
  // Con un panel a un lado la pantalla se recompone en el ancho libre; al cerrarse vuelve.
  let ft = 0;
  const syncSheet = () => {
    det = !!openSheet() || !!share?.isOpen; setPaused();
    const paneled = det && side;
    if (paneled === stage.classList.contains('paneled')) return;
    stage.classList.toggle('paneled', paneled);
    clearTimeout(ft); ft = window.setTimeout(() => fitText(stage), reduce ? 0 : 480);
  };
  const closeSheets = (except?: 'detail' | 'share') => { if (except !== 'share') shareReq++; if (except !== 'detail') openSheet()?.close(); if (except !== 'share' && share?.isOpen) share.close(); };
  const open = (key: string, origin: HTMLElement | null = null): boolean => { closeSheets('detail'); const def = defs[idx] as SlideDef; const done = openKey(root, ctx, key, origin, { reduce, side, tone: toneOf(def.c), onClosing: syncSheet, onToggle: syncSheet }); return done; };
  let shareReq = 0;
  const shareOpen = (origin: HTMLElement | null = null): void => {
    closeSheets('share');
    const def = defs[idx] as SlideDef; const slide = slides[idx] as HTMLElement;
    const req = ++shareReq; void import('./sharesheet').then((m) => {
      if (req !== shareReq) return; /* se pidió otra cosa o se cerró mientras cargaba */
      share = m.openShare({ root, t, locale: o.locale, reduce, side, tone: toneOf(def.c), slide, slideId: def.id, slideTitle: t('slide.' + def.id), year: b.period.label, origin, grab: (_live, cv) => (cv.closest('.crys') ? snapshotCrystal(cv) : null), onClosing: syncSheet, onClose: syncSheet });
      syncSheet();
    }).catch(() => say(t('ui.shareError')));
  };

  on(stage, 'pointermove', (e: PointerEvent) => {
    const r = stage.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width; const y = (e.clientY - r.top) / r.height;
    stage.style.setProperty('--px', ((x - 0.5) * 2).toFixed(2)); stage.style.setProperty('--py', ((y - 0.5) * 2).toFixed(2));
    stage.style.setProperty('--mx', `${(x * 100).toFixed(0)}%`); stage.style.setProperty('--my', `${(y * 100).toFixed(0)}%`);
  });
  let sx: number | null = null; let sy = 0; let dx0 = 0; let dy0 = 0;
  on(stage, 'pointerdown', (e: PointerEvent) => { sx = (e.target as HTMLElement).closest('[data-drag]') ? null : e.clientX; sy = e.clientY; dx0 = e.clientX; dy0 = e.clientY; });
  on(stage, 'pointerup', (e: PointerEvent) => { if (sx === null) return; const dx = e.clientX - sx; const dy = e.clientY - sy; sx = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { wipe(dx < 0 ? '92%' : '8%', '50%'); go(idx + (dx < 0 ? 1 : -1), false, true); } });

  const replay = (el: HTMLElement) => {
    const all = [...el.querySelectorAll<HTMLElement>('*'), el];
    all.forEach((n) => { n.style.animation = 'none'; }); void el.offsetWidth; all.forEach((n) => { n.style.animation = ''; });
    runCounts(el);
  };
  on(stage, 'click', (e: MouseEvent) => {
    const tg = e.target as HTMLElement; let z: HTMLElement | null;
    // Lo pulsable abre su detalle; lo que no, avanza o retrocede si se toca el borde de la pantalla (solo en vertical).
    if ((z = tg.closest('[data-d]'))) { open(z.dataset.d as string, z); return; }
    if ((z = tg.closest('[data-replay]'))) replay(z);
    if ((z = tg.closest('.sc'))) { [...z.parentElement!.children].forEach((c) => c.classList.remove('top')); z.classList.add('top'); }
    if (side || isInteractive(tg) || Math.hypot(e.clientX - dx0, e.clientY - dy0) > 10) return;
    const r = stage.getBoundingClientRect(); const dir = tapDir(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
    if (dir) nav(dir);
  });

  // aguja arrastrable del cronotipo
  const gauge = stage.querySelector<SVGSVGElement>('.gauge');
  if (gauge) {
    const nd = gauge.querySelector<SVGGElement>('.needle')!; const ro = stage.querySelector<HTMLElement>('.ro')!; const home = Number(nd.dataset.angle); let down = false;
    const label = (a: number) => { const p = Math.round(((a + 90) / 180) * 100); ro.textContent = p >= 50 ? t('s.chrono.owlPct', { v: p }) : t('s.chrono.larkPct', { v: 100 - p }); };
    const ang = (e: PointerEvent) => { const r = gauge.getBoundingClientRect(); return Math.max(-90, Math.min(90, (Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + (r.height * 100) / 118))) * 180) / Math.PI)); };
    const set = (a: number, spring: boolean) => { nd.style.animation = 'none'; nd.style.transition = spring ? 'transform .9s cubic-bezier(.3,1.5,.4,1)' : 'none'; nd.style.transform = `rotate(${a}deg)`; label(a); };
    gauge.addEventListener('pointerdown', (e) => { down = true; gauge.setPointerCapture(e.pointerId); set(ang(e), false); });
    gauge.addEventListener('pointermove', (e) => { if (down) set(ang(e), false); });
    const up = () => { if (down) { down = false; set(home, true); } };
    gauge.addEventListener('pointerup', up); gauge.addEventListener('pointercancel', up);
  }

  const fxMap: Record<string, (x: FxCtx) => Stop> = { print: printFx, crystal: crystalFx, confetti: confettiFx };
  const runCounts = (el: HTMLElement) => {
    const items = $$('[data-count]', el); cancelAnimationFrame(counter);
    if (reduce || !items.length) return;
    const t0 = performance.now();
    const step = (now: number) => { const p = Math.max(0, Math.min(1, (now - t0) / 1500)); const e = 1 - Math.pow(1 - p, 3); items.forEach((n) => { n.textContent = (n.dataset.pre ?? '') + nf.format(Math.round(Number(n.dataset.count) * e)) + (n.dataset.suf ?? ''); }); if (p < 1) counter = requestAnimationFrame(step); };
    step(t0);
  };

  const setPaused = () => { player.classList.toggle('paused', user || hov || off || det); player.classList.toggle('still', reduce); };
  const wipe = (x: string, y: string) => { stage.style.setProperty('--wx', x); stage.style.setProperty('--wy', y); };
  const hint = $('[data-hint]', root); const live = $('[data-live]', root); const actl = $('.actl', stage);
  const startFx = () => {
    if (stopFx) { stopFx(); stopFx = null; }
    const d = defs[idx] as SlideDef; const fx = d.fx ? fxMap[d.fx] : undefined;
    const at = { el: slides[idx] as HTMLElement, b, reduce, locale: o.locale, open: (key: string) => { open(key, null); } };
    if (fx) stopFx = fx(at);
    else if (d.moduleFx) { try { stopFx = d.moduleFx({ ...at, data: b.stats.ext?.[moduleSlide(d.id)?.module ?? ''] }); } catch (e) { console.error(`Screen "${d.id}":`, e); } }
  };
  function go(i: number, first = false, announce = false): void {
    const old = idx; idx = (i + defs.length) % defs.length;
    if (idx !== old) closeSheets();
    slides.forEach((s, k) => {
      s.classList.remove('first');
      if (k === idx) { s.classList.remove('prev'); s.classList.add('on'); if (first) s.classList.add('first'); }
      else if (k === old && old !== idx) { s.classList.remove('on'); s.classList.add('prev'); }
      else s.classList.remove('on', 'prev');
    });
    clearTimeout(pt); pt = window.setTimeout(() => slides[old]?.classList.remove('prev'), 950);
    const d = defs[idx] as SlideDef;
    for (const list of [segs, rsegs]) list.forEach((s, k) => { s.classList.remove('done', 'active'); void s.offsetWidth; if (k < idx) s.classList.add('done'); else if (k === idx) { s.style.setProperty('--dur', `${d.dur ?? 6500}ms`); s.classList.add('active'); } });
    tiles.forEach((el, k) => { const on = k === idx; el.classList.toggle('on', on); el.tabIndex = on ? 0 : -1; if (on) el.setAttribute('aria-current', 'step'); else el.removeAttribute('aria-current'); });
    center(reduce || first);
    const tip = d.interactive ? t('s.' + d.id + '.hint', tapVars(ctx)) : '';
    hint.textContent = tip;
    if (announce || first) live.textContent = `${t('slide.' + d.id)}${tip ? '. ' + tip : ''}`;
    const fg = getComputedStyle(slides[idx] as HTMLElement).getPropertyValue('--fgc');
    stage.style.setProperty('--fg', fg);
    // En el móvil la pista va dentro de la pantalla: usa sus mismos colores.
    player.style.setProperty('--cap-fg', fg); player.style.setProperty('--cap-bg', getComputedStyle(slides[idx] as HTMLElement).getPropertyValue('--bgc'));
    prog.style.color = fg; actl.style.color = fg;
    actl.textContent = actName(groups.findIndex((g) => idx >= g.start && idx < g.start + g.count));
    runCounts(slides[idx] as HTMLElement);
    startFx();
  }
  // La pantalla actual queda centrada en el índice; los bordes solo se desvanecen por el lado en el que queda algo.
  function edges(): void { railIn.classList.toggle('clip-l', railIn.scrollLeft > 2); railIn.classList.toggle('clip-r', railIn.scrollWidth - railIn.clientWidth - railIn.scrollLeft > 2); }
  function center(instant: boolean): void {
    const cur = tiles[idx]; if (!cur || rail.clientWidth === 0) return;
    railIn.scrollTo({ left: centerScroll(railIn.clientWidth, railIn.scrollWidth, cur.offsetLeft, cur.offsetWidth), behavior: instant ? 'auto' : 'smooth' });
    edges();
  }
  on(railIn, 'scroll', edges);
  // La historia avanza sola hasta la última pantalla y ahí se queda.
  const advance = (e: AnimationEvent) => { if ((e.target as HTMLElement).parentElement?.classList.contains('active') && !reduce && autoNext(idx, defs.length) !== null) { wipe('50%', '88%'); go(idx + 1); } };
  on(prog, 'animationend', advance); on(rail, 'animationend', advance);
  const nav = (dir: number) => { wipe(dir < 0 ? '8%' : '92%', '50%'); go(idx + dir, false, true); };
  const act = (dir: -1 | 1) => { const to = jumpAct(groups, idx, dir); if (to !== idx) { wipe(dir < 0 ? '8%' : '92%', '50%'); go(to, false, true); } };
  on(deck, 'mouseenter', () => { hov = true; setPaused(); }); on(deck, 'mouseleave', () => { hov = false; setPaused(); });
  // Teclado: flechas, inicio y fin desde cualquier control del reproductor; espacio pausa con el foco en la pantalla. En el móvil, con la hoja abierta el teclado es solo de la hoja; en el panel lateral el escenario sigue vivo.
  on(root, 'keydown', (e: KeyboardEvent) => {
    const tg = e.target as HTMLElement;
    if (e.key === 'Escape') shareReq++;
    if (tg.closest('select,input,textarea') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (tg.closest('.dt-layer')) return;
    if ((openSheet() || share?.isOpen) && !side) return;
    if (tg.closest('.rail')) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') {
        e.preventDefault(); e.stopPropagation();
        const k = tiles.indexOf(tg.closest<HTMLElement>('.th') as HTMLElement); const to = e.key === 'Home' ? 0 : e.key === 'End' ? tiles.length - 1 : Math.max(0, Math.min(tiles.length - 1, k + (e.key === 'ArrowRight' ? 1 : -1)));
        const el = tiles[to]; if (el) { tiles.forEach((n) => { n.tabIndex = n === el ? 0 : -1; }); el.focus(); }
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') return;
    }
    if (roveKey(e)) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); nav(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); nav(-1); }
    else if (e.key === 'Home') { e.preventDefault(); wipe('8%', '50%'); go(0, false, true); }
    else if (e.key === 'End') { e.preventDefault(); wipe('92%', '50%'); go(defs.length - 1, false, true); }
    else if (e.key === ']' || e.key === 'PageDown') { e.preventDefault(); act(1); }
    else if (e.key === '[' || e.key === 'PageUp') { e.preventDefault(); act(-1); }
    else if (e.key === 's' || e.key === 'S') { e.preventDefault(); shareOpen($('.shr-btn', root)); }
    else if ((e.key === ' ' || e.key === 'Spacebar') && tg === player && !reduce) { e.preventDefault(); pp.click(); }
    else if ((e.key === 'Enter' || e.key === ' ') && tg.matches('[data-replay],[data-d]:not(button)')) { e.preventDefault(); tg.click(); }
  });
  // Lo que solo responde al puntero también se puede alcanzar con el teclado.
  $$('[data-replay]', stage).forEach((n) => { n.tabIndex = 0; n.setAttribute('role', 'button'); });
  prepareDetail(stage);
  const io = new IntersectionObserver((e) => { off = !e[0]?.isIntersecting; setPaused(); }, { threshold: 0.25 }); io.observe(player); cleanups.push(() => io.disconnect());
  if (reduce) user = true;

  const pp = $('[data-a="pp"]', root);
  const ppIcon = () => { pp.innerHTML = SVG(user ? P.play : P.pause); pp.setAttribute('aria-label', user ? t('ui.play') : t('ui.pause')); };
  ppIcon();
  // Con «reducir movimiento» no hay reproducción automática: solo se navega a mano, así que el botón de pausa no pinta nada.
  if (reduce) pp.hidden = true;

  // Medidas: el escenario toma la altura que queda en la ventana, y los textos grandes se reajustan a su caja.
  const fit = () => fitText(stage);
  const layoutStage = () => {
    const slot = root; const top = deck.getBoundingClientRect().top + window.scrollY; const fullTop = document.fullscreenElement ? 0 : top;
    if (mode === 'wide') {
      // El escenario 16:9 se dimensiona aquí, en píxeles: con porcentajes la altura de la fila dependía de sí misma y se descuadraba al abrir y cerrar el panel.
      const rg = parseFloat(getComputedStyle($('.story-main', root)).rowGap) || 8;
      const below = rail.offsetHeight + $('.sbar', root).offsetHeight + 2 * rg + 22;
      const availH = Math.max(240, window.innerHeight - fullTop - below);
      const box = stageBox($('.phone', root).clientWidth, availH, side ? STAGE_RATIO : TABLET_RATIO);
      slot.style.setProperty('--stage-h', `${availH}px`); slot.style.setProperty('--stage-w', `${box.w}px`); slot.style.setProperty('--stage-ph', `${box.h}px`);
      return;
    }
    slot.style.removeProperty('--stage-w'); slot.style.removeProperty('--stage-ph');
    const below = ($('.ctrl', root).offsetHeight || 40) + ($('.cap', root).offsetHeight || 20) + 40;
    slot.style.setProperty('--stage-h', `${Math.max(320, window.innerHeight - fullTop - below)}px`);
  };
  const applyMode = () => {
    const wasSide = side; side = mq.matches; mode = mqTablet.matches ? 'wide' : 'narrow';
    for (const el of [player, stage, $('.story-wrap', root)]) { el.dataset.mode = mode; el.dataset.size = side ? 'desk' : mode === 'wide' ? 'tablet' : 'phone'; }
    if (wasSide !== side) { openSheet()?.close(); if (share?.isOpen) share.close(); }
    layoutStage(); fit(); center(true);
  };
  fit(); void document.fonts?.ready.then(() => { layoutStage(); fit(); });
  // Cuando la caja del escenario cambia (ventana, panel lateral, pantalla completa) los lienzos se vuelven a medir.
  let lastW = 0;
  const ro = new ResizeObserver(() => { const w = stage.clientWidth; if (Math.abs(w - lastW) < 2) return; const first = lastW === 0; lastW = w; if (first) return; clearTimeout(rz); rz = window.setTimeout(() => { fit(); startFx(); }, 140); });
  ro.observe(stage); cleanups.push(() => ro.disconnect());
  // El ancho que queda para el escenario cambia cuando se abre o se cierra el panel lateral.
  let lastPw = 0; const pro = new ResizeObserver(() => { const w = $('.phone', root).clientWidth; if (w !== lastPw) { lastPw = w; layoutStage(); } });
  pro.observe($('.phone', root)); cleanups.push(() => pro.disconnect());
  on(window, 'resize', () => { layoutStage(); center(true); }); on(document, 'fullscreenchange', () => { layoutStage(); });
  on(mq, 'change', applyMode); on(mqTablet, 'change', applyMode);

  // La rueda del ratón recorre el índice de lado a lado.
  on(railIn, 'wheel', (e: WheelEvent) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && railIn.scrollWidth > railIn.clientWidth) { e.preventDefault(); railIn.scrollLeft += e.deltaY; } });

  // Mandos: delegados en el reproductor (anterior, siguiente, pausa, compartir, y cualquier miniatura).
  on(root, 'click', (e: MouseEvent) => {
    const el = e.target as HTMLElement;
    const a = el.closest('[data-a]')?.getAttribute('data-a');
    if (a === 'prev') nav(-1); else if (a === 'next') nav(1);
    else if (a === 'pp') { user = !user; ppIcon(); setPaused(); }
    else if (a === 'share') shareOpen(el.closest<HTMLElement>('[data-a]'));
    const g = el.closest<HTMLElement>('[data-go]');
    if (g) { const to = Number(g.dataset.go); if (to !== idx) { wipe(to < idx ? '8%' : '92%', '50%'); go(to, false, true); } }
  });

  applyMode(); setPaused(); go(Math.max(0, Math.min(defs.length - 1, o.start ?? 0)), true);
  return { destroy() { openSheet()?.close(); if (share?.isOpen) share.close(); stopFx?.(); cancelAnimationFrame(counter); clearTimeout(pt); clearTimeout(tt); clearTimeout(rz); clearTimeout(ft); cleanups.forEach((c) => c()); root.innerHTML = ''; } };
}
