/** How the story applies what a design says about texts and order. */
import type { TFn } from '@git-wrapped/core';
import type { SlideDef } from '../screens';
import type { DesignModule } from './types';

/** The dictionary of the site, with the names of acts and the headlines of the design over it. */
export function withTexts(t: TFn, design: DesignModule, locale: string): TFn {
  const own = design.texts[locale.startsWith('es') ? 'es' : 'en'];
  return (key, vars, num = String) => (Object.hasOwn(own, key) ? own[key]!.replace(/\{(\w+)\}/g, (m, k: string) => { const v = vars?.[k]; return v === undefined ? m : typeof v === 'number' ? num(v) : v; }) : t(key, vars, num));
}

/** The screens in the order of the design: each takes its act from it; what it does not name (a module) follows its act. */
export function inDesignOrder<T extends Pick<SlideDef, 'id' | 'act'>>(screens: T[], design: Pick<DesignModule, 'acts'>): T[] {
  if (!design.acts) return screens;
  const rest = [...screens]; const out: T[] = [];
  for (const { act, screens: ids } of design.acts) {
    for (const id of ids) { const at = rest.findIndex((s) => s.id === id); if (at >= 0) out.push({ ...rest.splice(at, 1)[0]!, act }); }
    for (let i = 0; i < rest.length;) { if (rest[i]!.act === act && !design.acts.some((x) => x.screens.includes(rest[i]!.id as never))) out.push(...rest.splice(i, 1)); else i++; }
  }
  return [...out, ...rest];
}
