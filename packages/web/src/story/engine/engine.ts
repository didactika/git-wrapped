import { storySlides, type WrappedBundle } from '@git-wrapped/core';
import { moduleSlide } from '../../app/modules';
import { applyLook } from '../designs';
import { inDesignOrder, withTexts } from '../designs/use';
import { openSheet } from '../detail/detail';
import { isInteractive, openKey, prepareDetail } from '../detail/interact';
import { toneOf } from '../detail/model';
import {
  LANDSCAPE_PHONE_QUERY,
  TABLET_QUERY,
  WIDE_QUERY,
  actGroups,
  autoNext,
  jumpAct,
  tapDir,
  type Mode,
} from '../layout/layout';
import { slideDef, tapVars, type CoreScreenId, type SlideDef } from '../screens';
import { figures, type Ctx } from '../shared/ctx';
import { $, $$ } from '../shared/util';
import { counters } from './counts';
import type { StoryHandle, StoryOptions } from './engine.types';
import { confettiFx, figureFx, printFx, type FxCtx, type Stop } from './fx';
import { attachGauge } from './gauge';
import { stageGestures } from './gestures';
import { P, SVG } from './icons';
import { playerKeys } from './keyboard';
import { listener } from './listen';
import { playerMarkup } from './markup';
import { stageSizing } from './sizing';
import { entryMs, slideMs } from './timing';

export type { StoryHandle, StoryOptions } from './engine.types';

export function mountStory(root: HTMLElement, raw: WrappedBundle, o: StoryOptions): StoryHandle {
  // A Wrapped already published may list the screen of an archetype it has not.
  const b = { ...raw, slides: storySlides(raw.slides, raw.profile) };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Colours, lettering, background, changes and motion are those of the design of the year; so are its texts and its order.
  const { look, design } = o;
  const t = withTexts(o.t, design, o.locale);
  const ctx: Ctx = {
    b,
    s: b.stats,
    ...figures(o.locale, t),
    locale: o.locale,
    name: b.person.name,
    touch: matchMedia('(pointer: coarse)').matches,
    design: look.meta.id,
  };
  const defs = inDesignOrder(
    b.slides.map((id) => slideDef(id, design.screens)).filter((d): d is SlideDef => !!d),
    design,
  );
  const groups = actGroups(defs.map((d) => d.act));
  const actName = (n: number): string => `${t('ui.act')} ${n + 1} · ${t('act.' + groups[n]!.act)}`;
  // `mode` is the composition of the screens (landscape from tablets up); `side`, whether the sheets go to one side (desktop).
  // A phone on its side (`land`) takes the landscape composition, scaled down, and keeps its sheets at the bottom.
  const mq = matchMedia(WIDE_QUERY);
  const mqTablet = matchMedia(TABLET_QUERY);
  const land = matchMedia(LANDSCAPE_PHONE_QUERY);
  let mode: Mode = mqTablet.matches ? 'wide' : 'narrow';
  let side = mq.matches && !land.matches;

  const ground = (d: SlideDef) => design.grounds?.[d.id as CoreScreenId];
  const colors = (d: SlideDef) => ground(d) ?? d.c;
  root.innerHTML = playerMarkup({ t, ctx, defs, groups, actName, mode, design, exit: o.exit, colors, ground });

  applyLook($('.story-wrap', root), look);
  const player = $('.player', root);
  const stage = $('.stage', root);
  const prog = $('.prog', root);
  const toast = $('.toast', root);
  const rail = $('.rail', root);
  const deck = $('.sdeck', root);
  const slides = $$('.slide', root);
  const buttons = $$('.shr-btn', stage);
  const segs = $$('.prog .seg', root);
  const rsegs = $$('.rail .seg', root);
  const tiles = $$('.th', root);
  let idx = 0;
  let user = false;
  let hov = false;
  let off = false;
  let det = false;
  let pt = 0;
  let stopFx: Stop | null = null;
  let tt = 0;
  let rz = 0;
  let ht = 0;
  let share: { close(): void; readonly isOpen: boolean } | null = null;
  const cleanups: (() => void)[] = [];
  const on = listener(cleanups);
  const counts = counters(ctx, reduce);
  const runCounts = counts.run;

  // Short notice (errors only): not a help bubble, it takes a fixed place at the foot of the screen.
  const hideToast = () => toast.classList.remove('on');
  const say = (text: string) => {
    toast.textContent = text;
    toast.classList.add('on');
    clearTimeout(tt);
    tt = window.setTimeout(hideToast, 2800);
  };
  // Detail or share: a sheet that pauses the story while open (bottom sheet on phones, side panel on wide screens).
  // With a panel on one side the screen recomposes in the free width; on closing it goes back.
  let ft = 0;
  const syncSheet = () => {
    det = !!openSheet() || !!share?.isOpen;
    setPaused();
    const paneled = det && side;
    if (paneled === stage.classList.contains('paneled')) return;
    stage.classList.toggle('paneled', paneled);
    clearTimeout(ft);
    ft = window.setTimeout(() => fit(), reduce ? 0 : 480);
  };
  const closeSheets = (except?: 'detail' | 'share') => {
    if (except !== 'share') shareReq++;
    if (except !== 'detail') openSheet()?.close();
    if (except !== 'share' && share?.isOpen) share.close();
  };
  const open = (key: string, origin: HTMLElement | null = null): boolean => {
    closeSheets('detail');
    const def = defs[idx] as SlideDef;
    const done = openKey(root, ctx, key, origin, {
      reduce,
      side,
      tone: toneOf(def.c),
      onClosing: syncSheet,
      onToggle: syncSheet,
    });
    return done;
  };
  let shareReq = 0;
  const shareOpen = (origin: HTMLElement | null = null): void => {
    closeSheets('share');
    const def = defs[idx] as SlideDef;
    const slide = slides[idx] as HTMLElement;
    const req = ++shareReq;
    void import('../share/sharesheet')
      .then((m) => {
        if (req !== shareReq) return; /* something else was asked for, or it was closed while loading */
        share = m.openShare({
          root,
          t,
          locale: o.locale,
          reduce,
          side,
          tone: toneOf(def.c),
          slide,
          slideId: def.id,
          slideTitle: t('slide.' + def.id),
          year: b.period.label,
          origin,
          onClosing: syncSheet,
          onClose: syncSheet,
        });
        syncSheet();
      })
      .catch(() => say(t('ui.shareError')));
  };

  const gestures = stageGestures(root, stage, on, cleanups, (dir) => nav(dir));

  const replay = (el: HTMLElement) => {
    const all = [...el.querySelectorAll<HTMLElement>('*'), el];
    all.forEach((n) => {
      n.style.animation = 'none';
    });
    void el.offsetWidth;
    all.forEach((n) => {
      n.style.animation = '';
    });
    runCounts(el);
  };
  on(stage, 'click', (e: MouseEvent) => {
    const tg = e.target as HTMLElement;
    let z: HTMLElement | null;
    // What can be pressed opens its detail; the rest goes forward or back when the edge of the screen is touched (upright only).
    if ((z = tg.closest('[data-d]'))) {
      open(z.dataset.d as string, z);
      return;
    }
    if ((z = tg.closest('[data-replay]'))) replay(z);
    if ((z = tg.closest('.sc'))) {
      [...z.parentElement!.children].forEach((c) => c.classList.remove('top'));
      z.classList.add('top');
    }
    if ((side && !ctx.touch) || isInteractive(tg) || gestures.moved(e)) return;
    const r = stage.getBoundingClientRect();
    const dir = tapDir(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
    if (dir) nav(dir);
  });

  attachGauge(stage, t);

  const fxMap: Record<string, (x: FxCtx) => Stop> = { print: printFx, figure: figureFx, confetti: confettiFx };
  const setPaused = () => {
    player.classList.toggle('paused', user || hov || off || det);
    player.classList.toggle('still', reduce);
  };
  const wipe = (x: string, y: string) => {
    stage.style.setProperty('--wx', x);
    stage.style.setProperty('--wy', y);
  };
  const hint = $('[data-hint]', root);
  const live = $('[data-live]', root);
  const actl = $('.actl', stage);
  const { fitHint, fit, layoutStage } = stageSizing({
    root,
    deck,
    player,
    stage,
    hint,
    slides,
    land,
    mode: () => mode,
    current: () => idx,
  });
  const startFx = () => {
    if (stopFx) {
      stopFx();
      stopFx = null;
    }
    const d = defs[idx] as SlideDef;
    const fx = d.fx ? fxMap[d.fx] : undefined;
    const at = {
      el: slides[idx] as HTMLElement,
      b,
      reduce,
      locale: o.locale,
      open: (key: string) => {
        open(key, null);
      },
    };
    if (fx) stopFx = fx(at);
    else if (d.moduleFx) {
      try {
        stopFx = d.moduleFx({ ...at, data: b.stats.ext?.[moduleSlide(d.id)?.module ?? ''] });
      } catch (e) {
        console.error(`Screen "${d.id}":`, e);
      }
    }
  };
  function go(i: number, first = false, announce = false): void {
    const old = idx;
    idx = (i + defs.length) % defs.length;
    if (idx !== old) closeSheets();
    slides.forEach((s, k) => {
      s.classList.remove('first');
      if (k === idx) {
        s.classList.remove('prev');
        s.classList.add('on');
        if (first) s.classList.add('first');
      } else if (k === old && old !== idx) {
        s.classList.remove('on');
        s.classList.add('prev');
      } else s.classList.remove('on', 'prev');
    });
    clearTimeout(pt);
    pt = window.setTimeout(() => slides[old]?.classList.remove('prev'), 950);
    const d = defs[idx] as SlideDef;
    // The clock starts when the screen has arrived.
    const entry = reduce ? 0 : entryMs(slides[idx] as HTMLElement);
    for (const list of [segs, rsegs])
      list.forEach((s, k) => {
        s.classList.remove('done', 'active');
        void s.offsetWidth;
        if (k < idx) s.classList.add('done');
        else if (k === idx) {
          s.style.setProperty('--dur', `${slideMs(d.dur, o.seconds)}ms`);
          s.style.setProperty('--delay', `${entry}ms`);
          s.classList.add('active');
        }
      });
    tiles.forEach((el, k) => {
      const on = k === idx;
      el.classList.toggle('on', on);
      el.tabIndex = on ? 0 : -1;
      if (on) el.setAttribute('aria-current', 'step');
      else el.removeAttribute('aria-current');
    });
    const tip = d.interactive ? t('s.' + d.id + '.hint', tapVars(ctx)) : '';
    hint.textContent = tip;
    if (announce || first) live.textContent = `${t('slide.' + d.id)}${tip ? '. ' + tip : ''}`;
    const fg = getComputedStyle(slides[idx] as HTMLElement).getPropertyValue('--fgc');
    stage.style.setProperty('--fg', fg);
    // On phones the hint goes inside the screen: it uses its colours.
    player.style.setProperty('--cap-fg', fg);
    player.style.setProperty('--cap-bg', getComputedStyle(slides[idx] as HTMLElement).getPropertyValue('--bgc'));
    prog.style.color = fg;
    actl.style.color = fg;
    actl.textContent = actName(groups.findIndex((g) => idx >= g.start && idx < g.start + g.count));
    runCounts(slides[idx] as HTMLElement);
    startFx();
    // Again when the screen has arrived: what is still on its way is not yet where it stays.
    fitHint();
    clearTimeout(ht);
    ht = window.setTimeout(fitHint, entry + 100);
  }
  // The story advances by itself to the last screen and stays there.
  const advance = (e: AnimationEvent) => {
    if (
      (e.target as HTMLElement).parentElement?.classList.contains('active') &&
      !reduce &&
      autoNext(idx, defs.length) !== null
    ) {
      wipe('50%', '88%');
      go(idx + 1);
    }
  };
  on(prog, 'animationend', advance);
  on(rail, 'animationend', advance);
  const nav = (dir: number) => {
    wipe(dir < 0 ? '8%' : '92%', '50%');
    go(idx + dir, false, true);
  };
  const act = (dir: -1 | 1) => {
    const to = jumpAct(groups, idx, dir);
    if (to !== idx) {
      wipe(dir < 0 ? '8%' : '92%', '50%');
      go(to, false, true);
    }
  };
  on(deck, 'mouseenter', () => {
    hov = true;
    setPaused();
  });
  on(deck, 'mouseleave', () => {
    hov = false;
    setPaused();
  });
  // Keyboard: arrows, home and end from any control of the player; space pauses with the focus on the screen. On phones, with the sheet open the keyboard belongs to the sheet; with the side panel the stage stays live.
  on(
    root,
    'keydown',
    playerKeys({
      root,
      player,
      tiles,
      last: defs.length - 1,
      reduce,
      side: () => side,
      shareOpened: () => share?.isOpen,
      cancelShare: () => {
        shareReq++;
      },
      nav: (dir) => nav(dir),
      act,
      go: (i) => go(i, false, true),
      wipe,
      share: shareOpen,
      pause: () => pp.click(),
    }),
  );
  // What only answers to the pointer can also be reached with the keyboard.
  $$('[data-replay]', stage).forEach((n) => {
    n.tabIndex = 0;
    n.setAttribute('role', 'button');
  });
  prepareDetail(stage);
  const io = new IntersectionObserver(
    (e) => {
      off = !e[0]?.isIntersecting;
      setPaused();
    },
    { threshold: 0.25 },
  );
  io.observe(player);
  cleanups.push(() => io.disconnect());
  if (reduce) user = true;

  const pp = $('[data-a="pp"]', root);
  const ppIcon = () => {
    pp.innerHTML = SVG(user ? P.play : P.pause);
    pp.setAttribute('aria-label', user ? t('ui.play') : t('ui.pause'));
  };
  ppIcon();
  // With "reduce motion" there is no autoplay: navigation is by hand only, so the pause button has no purpose.
  if (reduce) pp.hidden = true;

  const applyMode = () => {
    const wasSide = side;
    side = mq.matches && !land.matches;
    mode = mqTablet.matches ? 'wide' : 'narrow';
    // On a phone on its side the cross and the share button stand beside the stage, not on it.
    for (const el of buttons) {
      if (land.matches) player.append(el);
      else stage.insertBefore(el, slides[0] as HTMLElement);
    }
    for (const el of [player, stage, $('.story-wrap', root)]) {
      el.dataset.mode = mode;
      el.dataset.size = side ? 'desk' : mode === 'wide' ? 'tablet' : 'phone';
    }
    if (wasSide !== side) {
      openSheet()?.close();
      if (share?.isOpen) share.close();
    }
    layoutStage();
    fit();
  };
  fit();
  void document.fonts?.ready.then(() => {
    layoutStage();
    fit();
  });
  // When the box of the stage changes (window, side panel, full screen) the canvases are measured again.
  let lastW = 0;
  let lastH = 0;
  const ro = new ResizeObserver(() => {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (Math.abs(w - lastW) < 2 && Math.abs(h - lastH) < 2) return;
    const first = lastW === 0;
    lastW = w;
    lastH = h;
    if (first) return;
    clearTimeout(rz);
    rz = window.setTimeout(() => {
      fit();
      startFx();
    }, 140);
  });
  ro.observe(stage);
  cleanups.push(() => ro.disconnect());
  // The width left for the stage changes when the side panel opens or closes.
  let lastPw = 0;
  const pro = new ResizeObserver(() => {
    const w = $('.phone', root).clientWidth;
    if (w !== lastPw) {
      lastPw = w;
      layoutStage();
    }
  });
  pro.observe($('.phone', root));
  cleanups.push(() => pro.disconnect());
  on(window, 'resize', () => {
    layoutStage();
  });
  on(document, 'fullscreenchange', () => {
    layoutStage();
  });
  on(mq, 'change', applyMode);
  on(mqTablet, 'change', applyMode);
  on(land, 'change', applyMode);

  // Controls, delegated on the player: previous, next, pause, share and any segment of the strip.
  on(root, 'click', (e: MouseEvent) => {
    const el = e.target as HTMLElement;
    const a = el.closest('[data-a]')?.getAttribute('data-a');
    if (a === 'prev') nav(-1);
    else if (a === 'next') nav(1);
    else if (a === 'pp') {
      user = !user;
      ppIcon();
      setPaused();
    } else if (a === 'share') shareOpen(el.closest<HTMLElement>('[data-a]'));
    const g = el.closest<HTMLElement>('[data-go]');
    if (g) {
      const to = Number(g.dataset.go);
      if (to !== idx) {
        wipe(to < idx ? '8%' : '92%', '50%');
        go(to, false, true);
      }
    }
  });

  applyMode();
  setPaused();
  go(Math.max(0, Math.min(defs.length - 1, o.start ?? 0)), true);
  return {
    destroy() {
      openSheet()?.close();
      if (share?.isOpen) share.close();
      stopFx?.();
      counts.stop();
      clearTimeout(pt);
      clearTimeout(tt);
      clearTimeout(rz);
      clearTimeout(ft);
      clearTimeout(ht);
      cleanups.forEach((c) => c());
      root.innerHTML = '';
    },
  };
}
