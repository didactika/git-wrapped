/** The designs of the app. A folder with `design.json` and `index.ts` is all it takes to add one. */
import { FIRST_DESIGN, type DesignChoice } from '@git-wrapped/core';
import type { DesignMeta, DesignModule, Palette } from './types';

export type { DesignMeta, DesignModule, Palette };

const metas = import.meta.glob<DesignMeta>('.//*/design.json', { eager: true, import: 'default' });
const modules = import.meta.glob<DesignModule>('.//*/index.ts', { import: 'default' });

export const DESIGNS: DesignMeta[] = Object.values(metas).sort((a, b) => a.id.localeCompare(b.id));

/** The look of a year: a design and one of its palettes. */
export interface Look { year: number; meta: DesignMeta; palette: Palette }

/** The year a period is named after: the one in which it ends. */
export const lookYear = (periodEnd: string): number => Number(periodEnd.slice(0, 4));

/** `forced`: the design asked for in the address of a demo or development site. */
export function lookOf(year: number, chosen: Record<string, DesignChoice> | undefined, forced?: string | null): Look {
  const choice = chosen?.[String(year)];
  const meta = DESIGNS.find((d) => d.id === (forced || choice?.id)) ?? DESIGNS.find((d) => d.id === FIRST_DESIGN)!;
  return { year, meta, palette: meta.palettes[(choice?.palette ?? 0) % meta.palettes.length]! };
}

export const loadDesign = (id: string): Promise<DesignModule> => (modules[`./${id}/index.ts`] ?? modules[`./${FIRST_DESIGN}/index.ts`]!)();

/** The custom properties of its palette, for the `style` of the element that takes the look. */
export const lookVars = (l: Look): Record<string, string> => Object.fromEntries(Object.entries(l.palette).map(([k, v]) => [`--${k}`, v]));
/** The `data-` attributes the style sheets read. */
export const lookData = (l: Look): Record<string, string> => ({ design: l.meta.id, year: String(l.year), lettering: l.meta.lettering, bg: l.meta.background, tr: l.meta.transition, mo: l.meta.motion });
export function applyLook(el: HTMLElement, l: Look): void {
  for (const [k, v] of Object.entries(lookVars(l))) el.style.setProperty(k, v);
  Object.assign(el.dataset, lookData(l));
}
