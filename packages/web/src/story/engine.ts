import type { TFn, WrappedBundle } from '@git-wrapped/core';
import { ACT_COUNT, SLIDE_DEFS, type Ctx, type SlideDef } from './slides';
import { confettiFx, crystalFx, globeFx, printFx, type FxCtx, type Stop } from './fx';
import { $, $$, esc } from './util';

const KEEPTIP = new Set(['commits', 'calendar', 'clock', 'plugin', 'net', 'badges', 'languages']);
const CHORDS: number[][] = [[220, 277.18, 329.63], [196, 246.94, 293.66], [174.61, 220, 261.63], [196, 261.63, 329.63], [220, 293.66, 349.23], [246.94, 293.66, 370]];
const SVG = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

export interface StoryOptions { t: TFn; locale: string; /** Pantalla con la que empezar (0 por defecto). */ start?: number }
export interface StoryHandle { destroy(): void }

export function mountStory(root: HTMLElement, b: WrappedBundle, o: StoryOptions): StoryHandle {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nf = new Intl.NumberFormat(o.locale); const df = new Intl.NumberFormat(o.locale, { maximumFractionDigits: 1 });
  const ctx: Ctx = { b, s: b.stats, t: o.t, n: (v) => nf.format(v), d: (v) => df.format(v), locale: o.locale, name: b.person.name };
  const defs = b.slides.map((id) => SLIDE_DEFS.find((d) => d.id === id)).filter((d): d is SlideDef => !!d);
  const t = o.t;

  root.innerHTML = `<div class="story-wrap"><div class="player" tabindex="0"><div class="phone"><div class="stage">
    <div class="prog" aria-hidden="true">${defs.map(() => '<span class="seg"><i></i></span>').join('')}</div><span class="actl"></span>${b.demo ? `<span class="ex">${esc(t('ui.example'))}</span>` : ''}<span class="tip" role="status"></span>
    <button type="button" class="tapl" tabindex="-1" aria-hidden="true"></button><button type="button" class="tapr" tabindex="-1" aria-hidden="true"></button>
    ${defs.map((d) => {
      const st = `--bgc:var(--${d.c[0]});--fgc:var(--${d.c[1]});--hi:var(--${d.c[2]});--lo:var(--${d.c[3]})`;
      let html = d.html(ctx); if (!KEEPTIP.has(d.id)) html = html.replace(/ data-tip="[^"]*"/g, '');
      return `<article class="slide sl-${d.id}" style="${st}" aria-label="${esc(t('slide.' + d.id))}"><div class="bgfx" aria-hidden="true"><i></i><i></i><i></i></div>${html}</article>`;
    }).join('')}
  </div></div></div>
  <div class="ctrl"><button type="button" data-a="prev" aria-label="${esc(t('ui.prev'))}">${SVG('M15 5l-7 7 7 7')}</button><button type="button" data-a="pp" aria-label="${esc(t('ui.pause'))}">${SVG('M8 5v14M16 5v14')}</button><span class="cnt"></span><button type="button" data-a="next" aria-label="${esc(t('ui.next'))}">${SVG('M9 5l7 7-7 7')}</button><button type="button" data-a="snd" aria-pressed="false" aria-label="${esc(t('ui.sound'))}">${SVG('M4 9v6h4l5 4V5L8 9zM16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12')}</button><button type="button" data-a="png" aria-label="${esc(t('ui.sharePng'))}">${SVG('M12 3v12M7 8l5-5 5 5M5 21h14')}</button></div>
  <p class="cap" data-hint></p><p class="sr" role="status" aria-live="polite" data-live></p></div>`;

  const player = $('.player', root); const stage = $('.stage', root); const prog = $('.prog', root); const tip = $('.tip', root);
  const slides = $$('.slide', root); const segs = $$('.seg', root);
  let idx = 0; let user = false; let hov = false; let off = false; let pt = 0; let stopFx: Stop | null = null; let counter = 0; let tt = 0;
  const cleanups: (() => void)[] = [];
  const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement | Window, ev: string, fn: (e: never) => void) => { el.addEventListener(ev, fn as EventListener); cleanups.push(() => el.removeEventListener(ev, fn as EventListener)); };

  const hideTip = () => tip.classList.remove('on');
  const tipXY: (text: string, cx: number, cy: number) => void = (text, cx, cy) => {
    const sb = stage.getBoundingClientRect(); tip.textContent = text;
    tip.style.left = `${Math.max(sb.width * 0.24, Math.min(sb.width * 0.76, cx - sb.left))}px`; tip.style.top = `${Math.max(sb.height * 0.12, cy - sb.top)}px`;
    tip.classList.add('on'); clearTimeout(tt); tt = window.setTimeout(hideTip, 2800);
  };
  const tipEl = (el: HTMLElement) => { const r = el.getBoundingClientRect(); tipXY(el.getAttribute('data-tip') ?? '', r.left + r.width / 2, r.top); };
  on(stage, 'pointerover', (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; const el = (e.target as HTMLElement).closest('[data-tip]') as HTMLElement | null; if (el) tipEl(el); });
  on(stage, 'pointerout', (e: PointerEvent) => { if (e.pointerType === 'mouse' && (e.target as HTMLElement).closest('[data-tip]')) hideTip(); });
  on(stage, 'pointermove', (e: PointerEvent) => {
    const r = stage.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width; const y = (e.clientY - r.top) / r.height;
    stage.style.setProperty('--px', ((x - 0.5) * 2).toFixed(2)); stage.style.setProperty('--py', ((y - 0.5) * 2).toFixed(2));
    stage.style.setProperty('--mx', `${(x * 100).toFixed(0)}%`); stage.style.setProperty('--my', `${(y * 100).toFixed(0)}%`);
  });
  let sx: number | null = null; let sy = 0;
  on(stage, 'pointerdown', (e: PointerEvent) => { sx = (e.target as HTMLElement).closest('[data-drag]') ? null : e.clientX; sy = e.clientY; });
  on(stage, 'pointerup', (e: PointerEvent) => { if (sx === null) return; const dx = e.clientX - sx; const dy = e.clientY - sy; sx = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { wipe(dx < 0 ? '92%' : '8%', '50%'); go(idx + (dx < 0 ? 1 : -1), false, true); } });

  const replay = (el: HTMLElement) => {
    const all = [...el.querySelectorAll<HTMLElement>('*'), el];
    all.forEach((n) => { n.style.animation = 'none'; }); void el.offsetWidth; all.forEach((n) => { n.style.animation = ''; });
    runCounts(el);
  };
  on(stage, 'click', (e: MouseEvent) => {
    const tg = e.target as HTMLElement; let z: HTMLElement | null;
    if ((z = tg.closest('[data-tip]'))) tipEl(z);
    if ((z = tg.closest('[data-replay]'))) replay(z);
    if ((z = tg.closest('.mbars i'))) { z.classList.add('bump'); setTimeout(() => z!.classList.remove('bump'), 500); }
    if ((z = tg.closest('.leg span'))) {
      const wf = z.parentElement!.parentElement!.querySelector('.waffle')!; const onSel = !z.classList.contains('sel');
      [...z.parentElement!.children].forEach((s) => s.classList.remove('sel')); if (onSel) z.classList.add('sel');
      [...wf.children].forEach((c) => c.classList.toggle('dim', onSel && (c as HTMLElement).dataset.lg !== z!.dataset.lg));
    }
    if ((z = tg.closest('.sc'))) { [...z.parentElement!.children].forEach((c) => c.classList.remove('top')); z.classList.add('top'); }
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

  const fxMap: Record<string, (x: FxCtx) => Stop> = { globe: globeFx, print: printFx, crystal: crystalFx, confetti: confettiFx };
  const runCounts = (el: HTMLElement) => {
    const items = $$('[data-count]', el); cancelAnimationFrame(counter);
    if (reduce || !items.length) return;
    const t0 = performance.now();
    const step = (now: number) => { const p = Math.min(1, (now - t0) / 1500); const e = 1 - Math.pow(1 - p, 3); items.forEach((n) => { n.textContent = (n.dataset.pre ?? '') + nf.format(Math.round(Number(n.dataset.count) * e)) + (n.dataset.suf ?? ''); }); if (p < 1) counter = requestAnimationFrame(step); };
    step(t0);
  };

  // sonido generativo opcional
  let snd: { ac: AudioContext; v: { o: OscillatorNode; g: GainNode }[]; m: GainNode } | null = null; let sndOn = false;
  const sndSlide = (i: number) => {
    if (!sndOn || !snd) return; const { ac } = snd; const now = ac.currentTime; const d = defs[i] as SlideDef;
    snd.v.forEach((v) => { v.g.gain.cancelScheduledValues(now); v.g.gain.setTargetAtTime(0, now, 0.35); try { v.o.stop(now + 1.8); } catch { /* ya parado */ } }); snd.v = [];
    (CHORDS[d.act % CHORDS.length] as number[]).forEach((f, k) => {
      const os = ac.createOscillator(); const g = ac.createGain(); const fl = ac.createBiquadFilter();
      os.type = k === 0 ? 'sine' : 'triangle'; os.frequency.value = f * (k === 2 ? 2 : 1); fl.type = 'lowpass'; fl.frequency.value = 1100;
      g.gain.value = 0; g.gain.setTargetAtTime(0.07, now, 0.5); os.connect(fl); fl.connect(g); g.connect(snd!.m); os.start(); snd!.v.push({ o: os, g });
    });
  };

  const setPaused = () => { player.classList.toggle('paused', user || hov || off); player.classList.toggle('still', reduce); };
  const wipe = (x: string, y: string) => { stage.style.setProperty('--wx', x); stage.style.setProperty('--wy', y); };
  const hint = $('[data-hint]', root); const live = $('[data-live]', root); const cnt = $('.cnt', root); const actl = $('.actl', stage);
  function go(i: number, first = false, announce = false): void {
    const old = idx; idx = (i + defs.length) % defs.length; hideTip();
    if (stopFx) { stopFx(); stopFx = null; }
    slides.forEach((s, k) => {
      s.classList.remove('first');
      if (k === idx) { s.classList.remove('prev'); s.classList.add('on'); if (first) s.classList.add('first'); }
      else if (k === old && old !== idx) { s.classList.remove('on'); s.classList.add('prev'); }
      else s.classList.remove('on', 'prev');
    });
    clearTimeout(pt); pt = window.setTimeout(() => slides[old]?.classList.remove('prev'), 950);
    segs.forEach((s, k) => { s.classList.remove('done', 'active'); void s.offsetWidth; if (k < idx) s.classList.add('done'); else if (k === idx) { s.style.setProperty('--dur', `${(defs[idx] as SlideDef).dur ?? 6500}ms`); s.classList.add('active'); } });
    const d = defs[idx] as SlideDef;
    cnt.textContent = `${idx + 1} / ${defs.length}`; hint.textContent = d.interactive ? t('s.' + d.id + '.hint') : '';
    if (announce || first) live.textContent = `${idx + 1} / ${defs.length}: ${t('slide.' + d.id)}${d.interactive ? '. ' + t('s.' + d.id + '.hint') : ''}`;
    const fg = getComputedStyle(slides[idx] as HTMLElement).getPropertyValue('--fgc');
    prog.style.color = fg; actl.style.color = fg; stage.querySelector<HTMLElement>('.ex')?.style.setProperty('color', fg);
    actl.textContent = `${t('ui.act')} ${d.act + 1} · ${t('act.' + d.act)}`;
    runCounts(slides[idx] as HTMLElement);
    const fx = d.fx ? fxMap[d.fx] : undefined;
    if (fx) stopFx = fx({ el: slides[idx] as HTMLElement, b, reduce, tip: tipXY, locale: o.locale });
    sndSlide(idx);
  }
  on(prog, 'animationend', (e: AnimationEvent) => { if ((e.target as HTMLElement).parentElement?.classList.contains('active') && !reduce) { wipe('50%', '88%'); go(idx + 1); } });
  const nav = (dir: number) => { wipe(dir < 0 ? '8%' : '92%', '50%'); go(idx + dir, false, true); };
  on($('.tapl', root), 'click', () => nav(-1));
  on($('.tapr', root), 'click', () => nav(1));
  on(player, 'mouseenter', () => { hov = true; setPaused(); }); on(player, 'mouseleave', () => { hov = false; setPaused(); });
  // Teclado: flechas, inicio y fin desde cualquier control del reproductor; espacio pausa con el foco en la pantalla; Escape cierra el globo de ayuda.
  on(root, 'keydown', (e: KeyboardEvent) => {
    const tg = e.target as HTMLElement;
    if (tg.closest('select,input,textarea') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); nav(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); nav(-1); }
    else if (e.key === 'Home') { e.preventDefault(); wipe('8%', '50%'); go(0, false, true); }
    else if (e.key === 'End') { e.preventDefault(); wipe('92%', '50%'); go(defs.length - 1, false, true); }
    else if (e.key === 'Escape') hideTip();
    else if ((e.key === ' ' || e.key === 'Spacebar') && tg === player && !reduce) { e.preventDefault(); pp.click(); }
    else if ((e.key === 'Enter' || e.key === ' ') && tg.matches('[data-replay],.leg span')) { e.preventDefault(); tg.click(); }
  });
  // Lo que solo responde al puntero también se puede alcanzar con el teclado.
  $$('[data-replay],.leg span', stage).forEach((n) => { n.tabIndex = 0; n.setAttribute('role', 'button'); });
  const io = new IntersectionObserver((e) => { off = !e[0]?.isIntersecting; setPaused(); }, { threshold: 0.25 }); io.observe(player); cleanups.push(() => io.disconnect());
  if (reduce) user = true;

  const pp = $('[data-a="pp"]', root); const sb = $('[data-a="snd"]', root);
  const ppIcon = () => { pp.innerHTML = SVG(user ? 'M7 4l12 8-12 8z' : 'M8 5v14M16 5v14'); pp.setAttribute('aria-label', user ? t('ui.play') : t('ui.pause')); };
  ppIcon();
  // Con «reducir movimiento» no hay reproducción automática: solo se navega a mano, así que el botón de pausa no pinta nada.
  if (reduce) pp.hidden = true;

  // Texto grande que debe caber en una línea: se reduce (en cqw, para que siga escalando con la pantalla) lo justo.
  const FIT = '.mega,.h2,.arch,.say,.huge,.unit';
  const fit = () => {
    const cq = stage.clientWidth / 100; if (!cq) return;
    $$(FIT, stage).forEach((el) => {
      el.dataset.fs0 ??= el.style.fontSize; el.style.fontSize = el.dataset.fs0;
      let ratio = 1;
      for (const n of [el, ...el.querySelectorAll<HTMLElement>('.rv')]) if (n.clientWidth > 0 && n.scrollWidth > n.clientWidth + 1) ratio = Math.min(ratio, n.clientWidth / n.scrollWidth);
      if (ratio < 1) el.style.fontSize = `${((parseFloat(getComputedStyle(el).fontSize) * ratio * 0.97) / cq).toFixed(2)}cqw`;
    });
  };
  fit(); void document.fonts?.ready.then(fit);
  on($('.ctrl', root), 'click', (e: MouseEvent) => {
    const a = (e.target as HTMLElement).closest('[data-a]')?.getAttribute('data-a');
    if (a === 'prev') nav(-1); else if (a === 'next') nav(1);
    else if (a === 'pp') { user = !user; ppIcon(); setPaused(); }
    else if (a === 'snd') {
      try {
        if (!snd) { const AC = window.AudioContext; const ac = new AC(); snd = { ac, v: [], m: ac.createGain() }; snd.m.gain.value = 0; snd.m.connect(ac.destination); }
        sndOn = !sndOn; sb.setAttribute('aria-pressed', String(sndOn)); void snd.ac.resume(); snd.m.gain.setTargetAtTime(sndOn ? 0.6 : 0, snd.ac.currentTime, 0.3);
        if (sndOn) sndSlide(idx); else snd.v.forEach((v) => v.g.gain.setTargetAtTime(0, snd!.ac.currentTime, 0.2));
      } catch { /* sin audio */ }
    } else if (a === 'png') void exportPng();
  });

  async function exportPng(): Promise<void> {
    try {
      const { toBlob } = await import('html-to-image');
      const blob = await toBlob(stage, { pixelRatio: 1080 / stage.clientWidth, cacheBust: true });
      if (!blob) return;
      const file = new File([blob], `git-wrapped-${b.person.id}-${(defs[idx] as SlideDef).id}.png`, { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.canShare?.({ files: [file] })) { await nav.share({ files: [file], title: 'git-wrapped' }); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch { tipXY(t('ui.shareError'), stage.getBoundingClientRect().left + stage.clientWidth / 2, stage.getBoundingClientRect().top + stage.clientHeight / 2); }
  }

  setPaused(); go(Math.max(0, Math.min(defs.length - 1, o.start ?? 0)), true);
  void ACT_COUNT;
  return { destroy() { stopFx?.(); cancelAnimationFrame(counter); clearTimeout(pt); clearTimeout(tt); cleanups.forEach((c) => c()); sndOn = false; snd?.ac.close().catch(() => {}); root.innerHTML = ''; } };
}
