/** The preview: the real screen of the story, drawn by the design of a year, still, as the image to share draws it. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import {
  DEMO_PERSONA,
  computeStats,
  resolvePeriod,
  syntheticEvents,
  type Stats,
  type WrappedBundle,
} from '@git-wrapped/core';
import { applyLook, loadDesign, type DesignModule, type Look } from '../../../story/designs';
import { inDesignOrder, withTexts } from '../../../story/designs/use';
import { slideDef } from '../../../story/screens';
import { figures, type Ctx } from '../../../story/shared/ctx';
import { fitText } from '../../../story/layout/fit';
import { esc } from '../../../story/shared/util';
import { useApp } from '../../../app/ctx';
import type { Person } from './rule-help.types';
import type { Shown } from './Stage.types';

/** Figures to draw with when the site publishes none. */
export function sampleStats(): Stats {
  const period = resolvePeriod({ mode: 'calendar-year', year: 2025 }, new Date('2026-01-10T00:00:00Z'), 'UTC');
  return computeStats(syntheticEvents(7, DEMO_PERSONA, period.start, period.end), period, { tz: 'UTC' });
}

/** `zoom` shows the focused badge large, as that same screen draws it, over the ground of the design. */
export function Stage({ look, shown, zoom }: { look: Look; shown: Shown; zoom?: boolean }) {
  const { t, locale, cfg } = useApp();
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [design, setDesign] = useState<DesignModule | null>(null);
  useEffect(() => {
    let live = true;
    setDesign(null);
    void loadDesign(look.meta.id).then((m) => live && setDesign(() => m));
    return () => {
      live = false;
    };
  }, [look.meta.id]);
  const zoomed = useRef(zoom);
  zoomed.current = zoom;
  /** Fits the screen in its box, or brings the focused badge up to it. */
  const place = () => {
    const el = frame.current;
    const outer = box.current;
    if (!el || !outer || !outer.clientWidth) return;
    const k = Math.min(outer.clientWidth / 360, outer.clientHeight / 640);
    el.style.setProperty('--k', String(k));
    const target = zoomed.current ? el.querySelector<HTMLElement>('.is-this') : null;
    outer.classList.toggle('is-zoom', !!target);
    if (!target) {
      el.style.transform = '';
      outer.style.background = '';
      return;
    }
    // What the cell draws (its mark and its name), not the cell: some designs leave much room around them.
    const parts = [...target.children].map((c) => c.getBoundingClientRect()).filter((c) => c.width && c.height);
    const own = target.getBoundingClientRect();
    const left = parts.length ? Math.min(...parts.map((c) => c.left)) : own.left;
    const top = parts.length ? Math.min(...parts.map((c) => c.top)) : own.top;
    const r = {
      left,
      top,
      width: (parts.length ? Math.max(...parts.map((c) => c.right)) : own.right) - left,
      height: (parts.length ? Math.max(...parts.map((c) => c.bottom)) : own.bottom) - top,
    };
    const whole = el.getBoundingClientRect();
    const now = whole.width / 360;
    if (!now || !r.width || !r.height) return;
    const w = r.width / now;
    const h = r.height / now;
    const cx = (r.left - whole.left) / now + w / 2;
    const cy = (r.top - whole.top) / now + h / 2;
    const up = Math.min((outer.clientWidth * 0.72) / w, (outer.clientHeight * 0.76) / h);
    el.style.transform = `translate(${outer.clientWidth / 2 - cx * up}px, ${outer.clientHeight / 2 - cy * up}px) scale(${up})`;
    const slide = el.querySelector<HTMLElement>('.slide');
    outer.style.background = slide ? getComputedStyle(slide).backgroundColor : '';
  };
  useLayoutEffect(() => {
    const outer = box.current;
    if (!outer) return;
    const ro = new ResizeObserver(() => place());
    ro.observe(outer);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(place, [zoom]);
  const key = JSON.stringify([shown.screen, shown.profile, shown.person?.id, shown.focus, look.year, look.palette]);
  useLayoutEffect(() => {
    const el = frame.current;
    if (!el || !design) return;
    applyLook(el, look);
    const words = withTexts(t, design, locale);
    const stats = shown.person?.stats ?? sampleStats();
    const b = {
      person: { id: shown.person?.id ?? 'sample', name: shown.person?.name ?? cfg.title },
      period: { start: `${look.year}-01-01`, end: `${look.year}-12-31`, label: String(look.year) },
      stats,
      profile: shown.profile,
      slides: [shown.screen],
    } as unknown as WrappedBundle;
    const ctx: Ctx = { b, s: stats, ...figures(locale, words), locale, name: b.person.name, design: look.meta.id };
    const def = inDesignOrder([slideDef(shown.screen, design.screens)!], design)[0]!;
    const c = design.grounds?.[shown.screen] ?? def.c;
    const stage = el.firstElementChild as HTMLElement;
    stage.innerHTML = `<article class="slide sl-${esc(shown.screen)} on" data-v="0" style="--bgc:var(--${esc(c[0])});--fgc:var(--${esc(c[1])});--hi:var(--${esc(c[2])});--lo:var(--${esc(c[3])})"><div class="bgfx ybg" aria-hidden="true">${design.background?.() ?? '<i></i><i></i><i></i>'}</div>${def.html(ctx)}</article>`;
    // It is a picture of the screen: nothing in it takes the keyboard.
    stage.querySelectorAll('[data-more]').forEach((n) => n.remove());
    if (shown.focus) stage.querySelector(`[data-d="badge:${CSS.escape(shown.focus)}"]`)?.classList.add('is-this');
    fitText(stage);
    place();
    void document.fonts?.ready.then(() => {
      fitText(stage);
      place();
    });
  }, [design, key, locale]);
  return (
    <div class="ed-stage" ref={box}>
      <div class="ed-device">
        <div class="snap ed-frame" data-fmt="story" ref={frame} role="img" aria-label={t('admin.studio.preview')}>
          <div class="stage snap-stage" data-mode="narrow" inert />
        </div>
      </div>
    </div>
  );
}
