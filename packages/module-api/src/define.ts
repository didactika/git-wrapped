import type { ModuleDefinition } from './types';
import { validateModule } from './validate';

/** Where the definitions are collected: the script of the modules (browser) and the isolated context (build). */
export const REGISTRY_KEY = '__gitWrappedModules';

/**
 * Declares a module. The definition is checked at once (a mistake stops the build with a clear message) and added to the list
 * that the engine reads. Returns the same definition, so it can also be exported and tested.
 */
export function defineModule<T extends ModuleDefinition>(def: T): T {
  const problems = validateModule(def);
  if (problems.length)
    throw new Error(
      `The module “${String((def as { id?: unknown } | null)?.id ?? '?')}” is not valid:\n${problems.map((p) => `  - ${p}`).join('\n')}`,
    );
  const g = globalThis as unknown as Record<string, unknown[] | undefined>;
  (g[REGISTRY_KEY] ??= []).push(def);
  return def;
}
