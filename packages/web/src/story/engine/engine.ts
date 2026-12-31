import { storySlides, type TFn, type WrappedBundle } from '@git-wrapped/core';
import { slideDef, tapVars, type CoreScreenId, type SlideDef } from '../screens';
import { applyLook, type DesignModule, type Look } from '../designs';
import { inDesignOrder, withTexts } from '../designs/use';
import { figures, type Ctx } from '../shared/ctx';
import { toneOf } from '../detail/model';
import { confettiFx, figureFx, printFx, type FxCtx, type Stop } from './fx';
import { moduleSlide } from '../../app/modules';
import { $, $$, esc } from '../shared/util';
import { isInteractive, openKey, prepareDetail } from '../detail/interact';
import { openSheet } from '../detail/detail';
import { roveKey } from '../shared/rove';
import { LANDSCAPE_PHONE_H, LANDSCAPE_PHONE_QUERY, LANDSCAPE_PHONE_TEXT, TABLET_QUERY, WIDE_QUERY, actGroups, autoNext, jumpAct, stageBox, stageRatio, swipeDir, tapDir, type Mode } from '../layout/layout';
import { bubbleCovers, fitGrid, fitText, raiseText, resetFit } from '../layout/fit';
import { entryMs, slideMs } from './timing';

const SVG = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const P = { prev: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', pause: 'M8 5v14M16 5v14', play: 'M7 4l12 8-12 8z', share: 'M12 16V4M7 8l5-5 5 5M5 13v7h14v-7', close: 'M6 6l12 12M18 6L6 18' };

export interface StoryOptions { t: TFn; locale: string; /** Screen to start with (0 by default). */ start?: number; /** Seconds of a normal screen. */ seconds?: number; /** The look of the year and the design that draws it. */ look: Look; design: DesignModule; /** Where leaving the story leads: the cross a phone shows over the stage. */ exit?: string }
export interface StoryHandle { destroy(): void }

export function mountStory(root: HTMLElement, raw: WrappedBundle, o: StoryOptions): StoryHandle {
  // A Wrapped already published may list the screen of an archetype it has not.
  const b = { ...raw, slides: storySlides(raw.slides, raw.profile) };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Colours, lettering, background, changes and motion are those of the design of the year; so are its texts and its order.
  const { look, design } = o;
  const t = withTexts(o.t, design, o.locale);
  const ctx: Ctx = { b, s: b.stats, ...figures(o.locale, t), locale: o.locale, name: b.person.name, touch: matchMedia('(pointer: coarse)').matches, design: look.meta.id };
  const defs = inDesignOrder(b.slides.map((id) => slideDef(id, design.screens)).filter((d): d is SlideDef => !!d), design);
  const groups = actGroups(defs.map((d) => d.act));
  const actName = (n: number): string => `${t('ui.act')} ${n + 1} · ${t('act.' + groups[n]!.act)}`;
  // `mode` is the composition of the screens (landscape from tablets up); `side`, whether the sheets go to one side (desktop).
  // A phone on its side (`land`) takes the landscape composition, scaled down, and keeps its sheets at the bottom.
  const mq = matchMedia(WIDE_QUERY); const mqTablet = matchMedia(TABLET_QUERY); const land = matchMedia(LANDSCAPE_PHONE_QUERY);
  let mode: Mode = mqTablet.matches ? 'wide' : 'narrow'; let side = mq.matches && !land.matches;

  const ground = (d: SlideDef) => design.grounds?.[d.id as CoreScreenId];
  const colors = (d: SlideDef) => ground(d) ?? d.c;
  const tile = (d: SlideDef, i: number) => `<button type="button" class="th" data-go="${i}" style="--bgc:var(--${colors(d)[0]});--fgc:var(--${colors(d)[1]});--p:${(i / Math.max(1, defs.length - 1)).toFixed(4)}" aria-label="${esc(t('slide.' + d.id))}" tabindex="-1"><span class="tt" aria-hidden="true">${esc(t('slide.' + d.id))}</span><span class="seg tb"><i></i></span></button>`;
  root.innerHTML = `<div class="story-wrap" data-mode="${mode}"><div class="story-main"><div class="player" tabindex="0" data-mode="${mode}">
    <div class="sdeck"><button type="button" class="nv nv-prev" data-a="prev" aria-label="${esc(t('ui.prev'))}" title="${esc(t('ui.prev'))}">${SVG(P.prev)}</button>
    <div class="phone"><div class="stage" data-mode="${mode}">
      <div class="prog" aria-hidden="true">${defs.map(() => '<span class="seg"><i></i></span>').join('')}</div><span class="actl"></span><span class="toast" role="status"></span>
      <button type="button" class="shr-btn" data-a="share" aria-label="${esc(t('ui.share'))}" title="${esc(t('ui.share'))}">${SVG(P.share)}</button>
      ${o.exit ? `<a class="shr-btn xit-btn" href="${esc(o.exit)}" aria-label="${esc(t('view.back'))}" title="${esc(t('view.back'))}">${SVG(P.close)}</a>` : ''}
      ${defs.map((d) => {
        const c = colors(d); const lit = ground(d) && c[1] === 'ink' ? ' lit' : '';
        const st = `--bgc:var(--${c[0]});--fgc:var(--${c[1]});--hi:var(--${c[2]});--lo:var(--${c[3]})`;
        const html = d.html(ctx);
        return `<article class="slide sl-${d.id}${lit}" data-v="0" style="${st}" aria-label="${esc(t('slide.' + d.id))}"><div class="bgfx ybg" aria-hidden="true">${design.background?.() ?? '<i></i><i></i><i></i>'}</div>${html}</article>`;
      }).join('')}
    </div></div>
    <button type="button" class="nv nv-next" data-a="next" aria-label="${esc(t('ui.next'))}" title="${esc(t('ui.next'))}">${SVG(P.next)}</button></div>
    <div class="sfoot"><div class="sbar"><div class="ctrl"><button type="button" data-a="prev" aria-label="${esc(t('ui.prev'))}">${SVG(P.prev)}</button><button type="button" data-a="pp" aria-label="${esc(t('ui.pause'))}">${SVG(P.pause)}</button><button type="button" data-a="next" aria-label="${esc(t('ui.next'))}">${SVG(P.next)}</button></div>
    <p class="cap" data-hint></p></div>
    <nav class="rail" aria-label="${esc(t('ui.screens'))}"><div class="rail-in">${groups.map((g, n) => `<div class="rg" role="group" aria-label="${esc(actName(n))}" style="--n:${g.count}">${defs.slice(g.start, g.start + g.count).map((d, k) => tile(d, g.start + k)).join('')}</div>`).join('')}</div></nav></div>
  </div>
  <p class="sr" role="status" aria-live="polite" data-live></p></div></div>`;

  applyLook($('.story-wrap', root), look);
  const player = $('.player', root); const stage = $('.stage', root); const prog = $('.prog', root); const toast = $('.toast', root); const rail = $('.rail', root); const deck = $('.sdeck', root);
  const slides = $$('.slide', root); const buttons = $$('.shr-btn', stage); const segs = $$('.prog .seg', root); const rsegs = $$('.rail .seg', root); const tiles = $$('.th', root);
  let idx = 0; let user = false; let hov = false; let off = false; let det = false; let pt = 0; let stopFx: Stop | null = null; let counter = 0; let tt = 0; let rz = 0; let ht = 0;
  let share: { close(): void; readonly isOpen: boolean } | null = null;
  const cleanups: (() => void)[] = [];
  const on = (el: HTMLElement | Window | Document | MediaQueryList, ev: string, fn: (e: never) => void) => { el.addEventListener(ev, fn as EventListener); cleanups.push(() => el.removeEventListener(ev, fn as EventListener)); };

  // Short notice (errors only): not a help bubble, it takes a fixed place at the foot of the screen.
  const hideToast = () => toast.classList.remove('on');
  const say = (text: string) => { toast.textContent = text; toast.classList.add('on'); clearTimeout(tt); tt = window.setTimeout(hideToast, 2800); };
  // Detail or share: a sheet that pauses the story while open (bottom sheet on phones, side panel on wide screens).
  // With a panel on one side the screen recomposes in the free width; on closing it goes back.
  let ft = 0;
  const syncSheet = () => {
    det = !!openSheet() || !!share?.isOpen; setPaused();
    const paneled = det && side;
    if (paneled === stage.classList.contains('paneled')) return;
    stage.classList.toggle('paneled', paneled);
    clearTimeout(ft); ft = window.setTimeout(() => fit(), reduce ? 0 : 480);
  };
  const closeSheets = (except?: 'detail' | 'share') => { if (except !== 'share') shareReq++; if (except !== 'detail') openSheet()?.close(); if (except !== 'share' && share?.isOpen) share.close(); };
  const open = (key: string, origin: HTMLElement | null = null): boolean => { closeSheets('detail'); const def = defs[idx] as SlideDef; const done = openKey(root, ctx, key, origin, { reduce, side, tone: toneOf(def.c), onClosing: syncSheet, onToggle: syncSheet }); return done; };
  let shareReq = 0;
  const shareOpen = (origin: HTMLElement | null = null): void => {
    closeSheets('share');
    const def = defs[idx] as SlideDef; const slide = slides[idx] as HTMLElement;
    const req = ++shareReq; void import('../share/sharesheet').then((m) => {
      if (req !== shareReq) return; /* something else was asked for, or it was closed while loading */
      share = m.openShare({ root, t, locale: o.locale, reduce, side, tone: toneOf(def.c), slide, slideId: def.id, slideTitle: t('slide.' + def.id), year: b.period.label, origin, onClosing: syncSheet, onClose: syncSheet });
      syncSheet();
    }).catch(() => say(t('ui.shareError')));
  };

  on(stage, 'pointermove', (e: PointerEvent) => {
    const r = stage.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width; const y = (e.clientY - r.top) / r.height;
    stage.style.setProperty('--px', ((x - 0.5) * 2).toFixed(2)); stage.style.setProperty('--py', ((y - 0.5) * 2).toFixed(2));
    stage.style.setProperty('--mx', `${(x * 100).toFixed(0)}%`); stage.style.setProperty('--my', `${(y * 100).toFixed(0)}%`);
  });
  // A swipe across the screen. What can be dragged (the needle, the print) keeps a finger that drags it; a flick over it moves on all the same.
  let sx: number | null = null; let sy = 0; let dx0 = 0; let dy0 = 0; let t0 = 0; let onDrag = false;
  on(stage, 'pointerdown', (e: PointerEvent) => { onDrag = !!(e.target as HTMLElement).closest('[data-drag]'); sx = onDrag && e.pointerType === 'mouse' ? null : e.clientX; sy = e.clientY; dx0 = e.clientX; dy0 = e.clientY; t0 = e.timeStamp; });
  on(stage, 'pointerup', (e: PointerEvent) => { if (sx === null) return; const dir = swipeDir(e.clientX - sx, e.clientY - sy, e.timeStamp - t0, onDrag); sx = null; if (dir) nav(dir); });
  // Where the browser may not scroll (a story that fills a phone, what is dragged) Chromium still keeps the inertia of a flick, and
  // a tap soon after only stops it: it never becomes a click. A finger that moves there is taken whole; two still zoom.
  let held = false;
  const feel = (e: TouchEvent) => { held = /^(none|pinch-zoom)$/.test(getComputedStyle(e.target as Element).touchAction); };
  const hold = (e: TouchEvent) => { if (held && e.touches.length === 1 && e.cancelable) e.preventDefault(); };
  root.addEventListener('touchstart', feel, { passive: true }); root.addEventListener('touchmove', hold, { passive: false });
  cleanups.push(() => { root.removeEventListener('touchstart', feel); root.removeEventListener('touchmove', hold); });

  const replay = (el: HTMLElement) => {
    const all = [...el.querySelectorAll<HTMLElement>('*'), el];
    all.forEach((n) => { n.style.animation = 'none'; }); void el.offsetWidth; all.forEach((n) => { n.style.animation = ''; });
    runCounts(el);
  };
  on(stage, 'click', (e: MouseEvent) => {
    const tg = e.target as HTMLElement; let z: HTMLElement | null;
    // What can be pressed opens its detail; the rest goes forward or back when the edge of the screen is touched (upright only).
    if ((z = tg.closest('[data-d]'))) { open(z.dataset.d as string, z); return; }
    if ((z = tg.closest('[data-replay]'))) replay(z);
    if ((z = tg.closest('.sc'))) { [...z.parentElement!.children].forEach((c) => c.classList.remove('top')); z.classList.add('top'); }
    if ((side && !ctx.touch) || isInteractive(tg) || Math.hypot(e.clientX - dx0, e.clientY - dy0) > 10) return;
    const r = stage.getBoundingClientRect(); const dir = tapDir(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
    if (dir) nav(dir);
  });

  // draggable needle of the chronotype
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

  const fxMap: Record<string, (x: FxCtx) => Stop> = { print: printFx, figure: figureFx, confetti: confettiFx };
  const runCounts = (el: HTMLElement) => {
    const items = $$('[data-count]', el); cancelAnimationFrame(counter);
    if (reduce || !items.length) return;
    const t0 = performance.now();
    const step = (now: number) => { const p = Math.max(0, Math.min(1, (now - t0) / 1500)); const e = 1 - Math.pow(1 - p, 3); items.forEach((n) => { n.textContent = (n.dataset.pre ?? '') + ctx.n(Math.round(Number(n.dataset.count) * e)) + (n.dataset.suf ?? ''); }); if (p < 1) counter = requestAnimationFrame(step); };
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
    // The clock starts when the screen has arrived.
    const entry = reduce ? 0 : entryMs(slides[idx] as HTMLElement);
    for (const list of [segs, rsegs]) list.forEach((s, k) => { s.classList.remove('done', 'active'); void s.offsetWidth; if (k < idx) s.classList.add('done'); else if (k === idx) { s.style.setProperty('--dur', `${slideMs(d.dur, o.seconds)}ms`); s.style.setProperty('--delay', `${entry}ms`); s.classList.add('active'); } });
    tiles.forEach((el, k) => { const on = k === idx; el.classList.toggle('on', on); el.tabIndex = on ? 0 : -1; if (on) el.setAttribute('aria-current', 'step'); else el.removeAttribute('aria-current'); });
    const tip = d.interactive ? t('s.' + d.id + '.hint', tapVars(ctx)) : '';
    hint.textContent = tip;
    if (announce || first) live.textContent = `${t('slide.' + d.id)}${tip ? '. ' + tip : ''}`;
    const fg = getComputedStyle(slides[idx] as HTMLElement).getPropertyValue('--fgc');
    stage.style.setProperty('--fg', fg);
    // On phones the hint goes inside the screen: it uses its colours.
    player.style.setProperty('--cap-fg', fg); player.style.setProperty('--cap-bg', getComputedStyle(slides[idx] as HTMLElement).getPropertyValue('--bgc'));
    prog.style.color = fg; actl.style.color = fg;
    actl.textContent = actName(groups.findIndex((g) => idx >= g.start && idx < g.start + g.count));
    runCounts(slides[idx] as HTMLElement);
    startFx();
    // Again when the screen has arrived: what is still on its way is not yet where it stays.
    fitHint(); clearTimeout(ht); ht = window.setTimeout(fitHint, entry + 100);
  }
  // The story advances by itself to the last screen and stays there.
  const advance = (e: AnimationEvent) => { if ((e.target as HTMLElement).parentElement?.classList.contains('active') && !reduce && autoNext(idx, defs.length) !== null) { wipe('50%', '88%'); go(idx + 1); } };
  on(prog, 'animationend', advance); on(rail, 'animationend', advance);
  const nav = (dir: number) => { wipe(dir < 0 ? '8%' : '92%', '50%'); go(idx + dir, false, true); };
  const act = (dir: -1 | 1) => { const to = jumpAct(groups, idx, dir); if (to !== idx) { wipe(dir < 0 ? '8%' : '92%', '50%'); go(to, false, true); } };
  on(deck, 'mouseenter', () => { hov = true; setPaused(); }); on(deck, 'mouseleave', () => { hov = false; setPaused(); });
  // Keyboard: arrows, home and end from any control of the player; space pauses with the focus on the screen. On phones, with the sheet open the keyboard belongs to the sheet; with the side panel the stage stays live.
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
  // What only answers to the pointer can also be reached with the keyboard.
  $$('[data-replay]', stage).forEach((n) => { n.tabIndex = 0; n.setAttribute('role', 'button'); });
  prepareDetail(stage);
  const io = new IntersectionObserver((e) => { off = !e[0]?.isIntersecting; setPaused(); }, { threshold: 0.25 }); io.observe(player); cleanups.push(() => io.disconnect());
  if (reduce) user = true;

  const pp = $('[data-a="pp"]', root);
  const ppIcon = () => { pp.innerHTML = SVG(user ? P.play : P.pause); pp.setAttribute('aria-label', user ? t('ui.play') : t('ui.pause')); };
  ppIcon();
  // With "reduce motion" there is no autoplay: navigation is by hand only, so the pause button has no purpose.
  if (reduce) pp.hidden = true;

  // The hint gives way to the screen: where it would cover a control or a text, it is not shown (the live region still says it).
  const fitHint = () => { hint.classList.toggle('covering', !!hint.textContent && bubbleCovers(slides[idx] as HTMLElement, hint.getBoundingClientRect())); };
  // Sizes: the stage takes the height left in the window, and large texts refit their box.
  const fit = () => {
    resetFit(stage); fitText(stage);
    // Text written larger asks for room: the badges are fitted again after it.
    if (land.matches) { raiseText(stage, stage.getBoundingClientRect().width / stage.offsetWidth, LANDSCAPE_PHONE_TEXT); fitGrid(stage); }
    fitHint();
  };
  const layoutStage = () => {
    const slot = root;
    if (land.matches) {
      // The stage is composed at a fixed height and scaled to the box left between the buttons at its sides.
      const box = stageBox(deck.clientWidth, deck.clientHeight, stageRatio(deck.clientWidth, deck.clientHeight)); const k = box.h / LANDSCAPE_PHONE_H;
      for (const [name, value] of [['--box-w', `${box.w}px`], ['--box-h', `${box.h}px`], ['--stage-k', `${k}`], ['--stage-w', `${box.w / k}px`], ['--stage-ph', `${LANDSCAPE_PHONE_H}px`]] as const) slot.style.setProperty(name, value);
      return;
    }
    const top = deck.getBoundingClientRect().top + window.scrollY; const fullTop = document.fullscreenElement ? 0 : top;
    if (mode === 'wide') {
      // The landscape stage is sized here, in pixels: with percentages the row height depended on itself and broke when the panel opened and closed.
      const rg = parseFloat(getComputedStyle(player).rowGap) || 8;
      const below = $('.sfoot', root).offsetHeight + rg + 12;
      const availH = Math.max(240, window.innerHeight - fullTop - below);
      const availW = $('.phone', root).clientWidth; const box = stageBox(availW, availH, stageRatio(availW, availH));
      slot.style.setProperty('--stage-h', `${availH}px`); slot.style.setProperty('--stage-w', `${box.w}px`); slot.style.setProperty('--stage-ph', `${box.h}px`);
      return;
    }
    slot.style.removeProperty('--stage-w'); slot.style.removeProperty('--stage-ph');
    const below = ($('.ctrl', root).offsetHeight || 40) + ($('.cap', root).offsetHeight || 20) + 40;
    slot.style.setProperty('--stage-h', `${Math.max(320, window.innerHeight - fullTop - below)}px`);
  };
  const applyMode = () => {
    const wasSide = side; side = mq.matches && !land.matches; mode = mqTablet.matches ? 'wide' : 'narrow';
    // On a phone on its side the cross and the share button stand beside the stage, not on it.
    for (const el of buttons) { if (land.matches) player.append(el); else stage.insertBefore(el, slides[0] as HTMLElement); }
    for (const el of [player, stage, $('.story-wrap', root)]) { el.dataset.mode = mode; el.dataset.size = side ? 'desk' : mode === 'wide' ? 'tablet' : 'phone'; }
    if (wasSide !== side) { openSheet()?.close(); if (share?.isOpen) share.close(); }
    layoutStage(); fit();
  };
  fit(); void document.fonts?.ready.then(() => { layoutStage(); fit(); });
  // When the box of the stage changes (window, side panel, full screen) the canvases are measured again.
  let lastW = 0; let lastH = 0;
  const ro = new ResizeObserver(() => { const w = stage.clientWidth; const h = stage.clientHeight; if (Math.abs(w - lastW) < 2 && Math.abs(h - lastH) < 2) return; const first = lastW === 0; lastW = w; lastH = h; if (first) return; clearTimeout(rz); rz = window.setTimeout(() => { fit(); startFx(); }, 140); });
  ro.observe(stage); cleanups.push(() => ro.disconnect());
  // The width left for the stage changes when the side panel opens or closes.
  let lastPw = 0; const pro = new ResizeObserver(() => { const w = $('.phone', root).clientWidth; if (w !== lastPw) { lastPw = w; layoutStage(); } });
  pro.observe($('.phone', root)); cleanups.push(() => pro.disconnect());
  on(window, 'resize', () => { layoutStage(); }); on(document, 'fullscreenchange', () => { layoutStage(); });
  on(mq, 'change', applyMode); on(mqTablet, 'change', applyMode); on(land, 'change', applyMode);

  // Controls, delegated on the player: previous, next, pause, share and any segment of the strip.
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
  return { destroy() { openSheet()?.close(); if (share?.isOpen) share.close(); stopFx?.(); cancelAnimationFrame(counter); clearTimeout(pt); clearTimeout(tt); clearTimeout(rz); clearTimeout(ft); clearTimeout(ht); cleanups.forEach((c) => c()); root.innerHTML = ''; } };
}
