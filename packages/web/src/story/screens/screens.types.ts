import type { ModuleSlide } from '@git-wrapped/module-api';
import type { Ctx } from '../shared/ctx.types';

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
export interface SlideDef extends ScreenMeta {
  html: (x: Ctx) => string;
}
