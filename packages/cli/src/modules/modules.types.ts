import type { ExtraSlide, ModuleRef, RulePack } from '@git-wrapped/core';
import type { ModuleDefinition } from '@git-wrapped/module-api';

/*
 * Modules: capabilities added to the engine by a folder, a file or a package of the repository that runs the build.
 *
 * 1. The module is compiled with esbuild into one classic script (modules.js) and one style sheet (modules.css) that the site serves itself.
 * 2. The same script runs here, at build time, inside an isolated V8 context with nothing in it (no process, no environment, no files, no
 *    network, no eval) only to read what the module declares and to run its data provider with plain JSON in and plain JSON out.
 * 3. What a module returns is checked again here: the shape of the definition, the size of its data, the names it wants to use.
 *
 * The isolation protects secrets from honest mistakes and from code that is not careful; it is not a defence against a malicious module,
 * which is code that the owner of the repository chose to build into the site. A module is reviewed like any dependency.
 */

export type Log = (m: string) => void;

/** What the build keeps of a module after loading it. Functions are only markers: they run in the browser. */
export interface LoadedModule {
  id: string;
  def: ModuleDefinition & Record<string, unknown>;
  ref: ModuleRef;
}

export interface CompiledModules {
  js: string;
  css: string;
  modules: LoadedModule[];
  extraSlides: ExtraSlide[];
  rules: { archetypes: RulePack['archetypes']; modifiers: RulePack['modifiers']; badges: RulePack['badges'] };
  /** Runs the isolated context: the provider of a module (by index) and the demo data. */
  provide: (index: number, input: unknown) => unknown;
  demo: (index: number, id: string, year: number) => unknown;
}

export type Period = { start: string; end: string; label: string };
