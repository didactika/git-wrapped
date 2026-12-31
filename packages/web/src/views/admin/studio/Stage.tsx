/** The preview: the real screen of the story, drawn by the design of a year, still, as the image to share draws it. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { DEMO_PERSONA, computeStats, resolvePeriod, syntheticEvents, type Stats, type WrappedBundle } from '@git-wrapped/core';
import { applyLook, loadDesign, type DesignModule, type Look } from '../../../story/designs';
import { inDesignOrder, withTexts } from '../../../story/designs/use';
import { slideDef } from '../../../story/screens';
import { figures, type Ctx } from '../../../story/ctx';
import { fitText } from '../../../story/fit';
import '../../../share.css';
import { useApp } from '../../../ctx';
import type { Person } from '../../../admin/rule-help';

/** Figures to draw with when the site publishes none. */
export function sampleStats(): Stats {
  const period = resolvePeriod({ mode: 'calendar-year', year: 2025 }, new Date('2026-01-10T00:00:00Z'), 'UTC');
  return computeStats(syntheticEvents(7, DEMO_PERSONA, period.start, period.end), period, { tz: 'UTC' });
}

export interface Shown { screen: 'badges' | 'archetype'; profile: WrappedBundle['profile']; person: Person | null; /** The badge the dialog is about. */ focus?: string }

export function Stage({ look, shown }: { look: Look; shown: Shown }) {
  const { t, locale, cfg } = useApp();
  const box = useRef<HTMLDivElement>(null); const frame = useRef<HTMLDivElement>(null);
  const [design, setDesign] = useState<DesignModule | null>(null);
  useEffect(() => { let live = true; setDesign(null); void loadDesign(look.meta.id).then((m) => live && setDesign(() => m)); return () => { live = false; }; }, [look.meta.id]);
  useLayoutEffect(() => {
    const el = frame.current; const outer = box.current;
    if (!el || !outer) return;
    const fit = () => { const k = Math.min(outer.clientWidth / 360, outer.clientHeight / 640); if (k > 0) el.style.setProperty('--k', String(k)); };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(outer);
    return () => ro.disconnect();
  }, []);
  const key = JSON.stringify([shown.screen, shown.profile, shown.person?.id, shown.focus, look.year, look.palette]);
  useLayoutEffect(() => {
    const el = frame.current;
    if (!el || !design) return;
    applyLook(el, look);
    const words = withTexts(t, design, locale);
    const stats = shown.person?.stats ?? sampleStats();
    const b = { person: { id: shown.person?.id ?? 'sample', name: shown.person?.name ?? cfg.title }, period: { start: `${look.year}-01-01`, end: `${look.year}-12-31`, label: String(look.year) }, stats, profile: shown.profile, slides: [shown.screen] } as unknown as WrappedBundle;
    const ctx: Ctx = { b, s: stats, ...figures(locale, words), locale, name: b.person.name, design: look.meta.id };
    const def = inDesignOrder([slideDef(shown.screen, design.screens)!], design)[0]!;
    const c = design.grounds?.[shown.screen] ?? def.c;
    const stage = el.firstElementChild as HTMLElement;
    stage.innerHTML = `<article class="slide sl-${shown.screen} on" data-v="0" style="--bgc:var(--${c[0]});--fgc:var(--${c[1]});--hi:var(--${c[2]});--lo:var(--${c[3]})"><div class="bgfx ybg" aria-hidden="true">${design.background?.() ?? '<i></i><i></i><i></i>'}</div>${def.html(ctx)}</article>`;
    // It is a picture of the screen: nothing in it takes the keyboard.
    stage.querySelectorAll('[data-more]').forEach((n) => n.remove());
    if (shown.focus) stage.querySelector(`[data-d="badge:${CSS.escape(shown.focus)}"]`)?.classList.add('is-this');
    fitText(stage);
    void document.fonts?.ready.then(() => fitText(stage));
  }, [design, key, locale]);
  return (
    <div class="ed-stage" ref={box}>
      <div class="ed-device">
        <div class="snap ed-frame" data-fmt="story" ref={frame} role="img" aria-label={t('admin.studio.preview')}><div class="stage snap-stage" data-mode="narrow" inert /></div>
      </div>
    </div>
  );
}
