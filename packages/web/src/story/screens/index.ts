/**
 * The screens of the story that every design draws: what each one is. When a screen applies and its data come from the bundle
 * (`b.slides`); how it looks comes from the design of the year.
 */
import { viewFor } from '../detail/views';
import type { Ctx } from '../shared/ctx';
import { moduleCtx, moduleSlide } from '../../app/modules';
import type { ModuleSlide } from '@git-wrapped/module-api';

export type { Ctx };
/** Ground, text, accent and second accent, as names of the palette. */
export type SlideColors = [string, string, string, string];

export interface ScreenMeta {
  id: string;
  /** Act of the engine (number) or of a module (number or name). */
  act: number | string;
  c: SlideColors;
  dur?: number;
  fx?: 'print' | 'figure' | 'confetti';
  /** Animation of a screen of a module. */
  moduleFx?: ModuleSlide['fx'];
  interactive?: boolean;
}
export interface SlideDef extends ScreenMeta { html: (x: Ctx) => string }

export const SCREENS = [
  { id: 'open' as const, act: 0, c: ['blue', 'white', 'lemon', 'pink'] },
  { id: 'commits' as const, act: 0, c: ['orange', 'ink', 'white', 'lemon'], dur: 7000, interactive: true },
  { id: 'lines' as const, act: 0, c: ['violet', 'white', 'lemon', 'mint'], interactive: true },
  { id: 'calendar' as const, act: 0, c: ['ink', 'white', 'mint', 'blue'], dur: 7500, interactive: true },
  { id: 'streak' as const, act: 0, c: ['lemon', 'ink', 'blue', 'pink'], interactive: true },
  { id: 'biggest' as const, act: 0, c: ['ink', 'white', 'mint', 'violet'], dur: 7500, interactive: true },
  { id: 'clock' as const, act: 1, c: ['pink', 'ink', 'blue', 'lemon'], interactive: true },
  { id: 'chrono' as const, act: 1, c: ['ink', 'white', 'lemon', 'violet'], interactive: true },
  { id: 'words' as const, act: 1, c: ['mint', 'ink', 'blue', 'white'], interactive: true },
  { id: 'languages' as const, act: 2, c: ['blue', 'white', 'lemon', 'pink'], interactive: true },
  { id: 'repos' as const, act: 2, c: ['lemon', 'ink', 'blue', 'mint'], interactive: true },
  { id: 'pipes' as const, act: 2, c: ['ink', 'white', 'mint', 'orange'], dur: 7500, interactive: true },
  { id: 'net' as const, act: 4, c: ['violet', 'white', 'lemon', 'pink'], interactive: true },
  { id: 'reviews' as const, act: 4, c: ['lemon', 'ink', 'blue', 'orange'], interactive: true },
  { id: 'growth' as const, act: 5, c: ['ink', 'white', 'mint', 'lemon'], interactive: true },
  { id: 'archetype' as const, act: 5, c: ['ink', 'white', 'pink', 'blue'], fx: 'figure', dur: 9000, interactive: true },
  { id: 'badges' as const, act: 5, c: ['lemon', 'ink', 'blue', 'pink'], interactive: true },
  { id: 'print' as const, act: 5, c: ['ink', 'white', 'orange', 'blue'], fx: 'print', dur: 9000, interactive: true },
  { id: 'share' as const, act: 5, c: ['blue', 'white', 'lemon', 'pink'], fx: 'confetti', dur: 9000, interactive: true },
];
export type CoreScreenId = (typeof SCREENS)[number]['id'];

/** The verb of the hints, by the pointer: «tap» with a finger, «click» with a mouse. */
export function tapVars(x: Pick<Ctx, 't' | 'touch'>): { Tap: string; tap: string } {
  return x.touch ? { Tap: x.t('ui.tapCap'), tap: x.t('ui.tap') } : { Tap: x.t('ui.clickCap'), tap: x.t('ui.click') };
}

/** A screen with its drawing: one of the engine, drawn by the design, or one that a module adds. */
export function slideDef(id: string, screens: Record<CoreScreenId, (x: Ctx) => string>): SlideDef | undefined {
  const core = SCREENS.find((d) => d.id === id);
  if (core) return { ...(core as ScreenMeta), html: screens[core.id] };
  const m = moduleSlide(id);
  if (!m) return undefined;
  return {
    id: m.id, act: m.act, c: m.colors, ...(m.dur ? { dur: m.dur } : {}), ...(m.interactive ? { interactive: true } : {}), ...(m.fx ? { moduleFx: m.fx } : {}),
    html: (x) => { try { return m.html(moduleCtx(x, m.module, (k) => viewFor(x, k))); } catch (e) { console.error(`Module "${m.module}", screen "${m.id}":`, e); return ''; } },
  };
}
