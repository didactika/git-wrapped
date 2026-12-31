import { clearExtMetrics, registerExtMetric, type BadgeRule, type ArchetypeRule } from '@git-wrapped/core';
import { validateModule, type ModuleCtx, type ModuleDefinition, type ModuleSlide } from '@git-wrapped/module-api';
import { clearModuleChoreo, registerChoreo } from '../audio/engine/choreo';
import { clearModuleCues, registerCue } from '../audio/cues';
import type { Ctx } from '../story/shared/ctx';
import type { DetailView } from '../story/detail/model';

/*
 * The modules of the site. modules.js (compiled by the command line, served by the site itself) runs before the application and
 * leaves every definition in a global list; here each one is checked again and what it adds is put where the engine looks for it.
 * A module that is not valid is left out with a message in the console; the rest of the site works.
 */

export type WebModuleSlide = ModuleSlide & { module: string };

const slides = new Map<string, WebModuleSlide>();
const details = new Map<string, { module: string; build: NonNullable<ModuleDefinition['details']>[string] }>();
const loaded: ModuleDefinition[] = [];

export function registerModules(
  defs: unknown = (globalThis as { __gitWrappedModules?: unknown }).__gitWrappedModules,
): ModuleDefinition[] {
  slides.clear();
  details.clear();
  loaded.length = 0;
  clearExtMetrics();
  clearModuleCues();
  clearModuleChoreo();
  for (const d of Array.isArray(defs) ? defs : []) {
    const problems = validateModule(d);
    if (problems.length) {
      console.error('Module left out:', problems);
      continue;
    }
    const def = d as ModuleDefinition;
    loaded.push(def);
    for (const s of def.slides ?? []) {
      slides.set(s.id, { ...s, module: def.id });
      registerCue(s.id, def.id, s.cue);
      registerChoreo(s.id, { ...(s.stagger ? { stagger: s.stagger } : {}), ...(s.hits ? { hits: s.hits } : {}) });
    }
    for (const [kind, build] of Object.entries(def.details ?? {})) details.set(kind, { module: def.id, build });
    for (const [id, m] of Object.entries(def.rules?.metrics ?? {})) {
      try {
        registerExtMetric({ id, module: def.id, ...m });
      } catch (e) {
        console.error(e);
      }
    }
  }
  return loaded;
}

export const moduleSlide = (id: string): WebModuleSlide | undefined => slides.get(id);
export const moduleSlides = (): WebModuleSlide[] => [...slides.values()];
export const moduleBadges = (): BadgeRule[] => loaded.flatMap((m) => m.rules?.badges ?? []);
export const moduleArchetypes = (): ArchetypeRule[] => loaded.flatMap((m) => m.rules?.archetypes ?? []);

/** Adds the texts of the modules to the dictionaries of the web. A module never replaces a text that already exists. */
export function addModuleTexts(dicts: Record<string, Record<string, unknown>>): void {
  for (const m of loaded) {
    for (const [locale, texts] of Object.entries(m.texts ?? {})) {
      const dict = dicts[locale];
      if (!dict) continue;
      for (const [k, v] of Object.entries(texts)) if (!Object.hasOwn(dict, k)) dict[k] = v;
    }
  }
}

/** What a module receives to write a screen or a view: the data of the person and its own data, never anything of the session. */
export function moduleCtx(x: Ctx, module: string, resolve: (key: string) => unknown = () => null): ModuleCtx {
  return { ...x, data: x.s.ext?.[module], has: (key) => !!resolve(key) };
}

export function moduleView(
  x: Ctx,
  kind: string,
  arg: string,
  resolve: (key: string) => DetailView | null,
): DetailView | null {
  const d = details.get(kind);
  if (!d) return null;
  try {
    return d.build(moduleCtx(x, d.module, resolve), arg);
  } catch (e) {
    console.error(`Module "${d.module}", view "${kind}":`, e);
    return null;
  }
}
