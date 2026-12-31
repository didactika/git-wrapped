import {
  CodedError,
  DEFAULT_PACK,
  SLIDES,
  clearExtMetrics,
  mergeRulePack,
  registerExtMetric,
  type ExtraSlide,
  type ModuleRef,
  type RulePack,
  type Requirement,
} from '@git-wrapped/core';
import { MODULE_ID, validateModule } from '@git-wrapped/module-api';
import type { LoadedModule, Log, CompiledModules } from './modules.types';
import { resolveModuleEntry } from './resolve';
import { bundle, forbiddenApis } from './compile';
import { open } from './sandbox';

/**
 * Keyframes names are global across every sheet of the site, and modules.css is loaded last: a name the engine or another module
 * also uses would replace that animation. So each one has to start with the id of its module.
 */
function checkKeyframes(id: string, css: string): void {
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, ' ').matchAll(/@(?:-[a-z]+-)?keyframes\s+("[^"]*"|'[^']*'|[^\s{]+)/gi);
  for (const [, raw = ''] of rules) {
    const name = raw.replace(/^["']|["']$/g, '');
    if (!name.startsWith(`${id}-`)) throw new CodedError('module.keyframes', { id, name });
  }
}

/** Shape the engine needs from every module and the names that must not clash. */
function crossCheck(mods: LoadedModule[]): void {
  const ids = new Set<string>();
  const slides = new Set(SLIDES.map((s) => s.id));
  const kinds = new Set<string>();
  const metrics = new Set<string>();
  const rules = new Set<string>([
    ...DEFAULT_PACK.archetypes.map((a) => `a:${a.id}`),
    ...DEFAULT_PACK.modifiers.map((m) => `m:${m.id}`),
    ...DEFAULT_PACK.badges.map((b) => `b:${b.id}`),
  ]);
  const coreKinds = new Set([
    'day',
    'month',
    'hour',
    'lang',
    'langs',
    'repo',
    'commit',
    'commits',
    'lines',
    'streak',
    'word',
    'person',
    'reviews',
    'pipes',
    'growth',
    'trait',
    'badge',
  ]);
  for (const { id, def } of mods) {
    if (ids.has(id)) throw new Error(`The module “${id}” is loaded twice.`);
    ids.add(id);
    for (const s of def.slides ?? []) {
      if (slides.has(s.id))
        throw new Error(`Module “${id}”: the screen “${s.id}” already exists (in the engine or in another module).`);
      slides.add(s.id);
    }
    for (const k of Object.keys(def.details ?? {})) {
      if (coreKinds.has(k) || kinds.has(k)) throw new Error(`Module “${id}”: the view kind “${k}” already exists.`);
      kinds.add(k);
    }
    for (const k of Object.keys(def.rules?.metrics ?? {})) {
      if (metrics.has(k)) throw new Error(`Module “${id}”: the metric “${k}” already exists in another module.`);
      metrics.add(k);
    }
    const take = (prefix: string, list: { id: string }[] | undefined, what: string) => {
      for (const r of list ?? []) {
        if (rules.has(`${prefix}:${r.id}`))
          throw new Error(`Module “${id}”: ${what} “${r.id}” already exists (in the engine or in another module).`);
        rules.add(`${prefix}:${r.id}`);
      }
    };
    take('a', def.rules?.archetypes, 'the archetype');
    take('m', def.rules?.modifiers, 'the modifier');
    take('b', def.rules?.badges, 'the badge');
  }
}

/** Compiles and loads the modules of the configuration. Returns null when there are none. */
export async function loadModules(
  refs: ModuleRef[],
  o: { cwd?: string; baseDir?: string; log?: Log } = {},
): Promise<CompiledModules | null> {
  if (!refs.length) return null;
  const cwd = o.cwd ?? process.cwd();
  const log = o.log ?? (() => {});
  const entries = refs.map((r) => resolveModuleEntry(r.path, cwd));
  const parts: string[] = [];
  const inputs: string[] = [];
  for (const e of entries) {
    const b = await bundle(e, cwd);
    parts.push(b.js);
    inputs.push(...b.inputs);
  }
  const js = parts.join(';\n');
  const bad = forbiddenApis(js);
  if (bad.length)
    throw new Error(
      `The modules use APIs that are not allowed: ${bad.join(', ')}. A module receives data and returns text; it has no access to storage or the network and runs no dynamic code.`,
    );
  for (const f of inputs)
    if (/node_modules[\\/](?:esbuild|@esbuild)[\\/]/.test(f)) throw new Error('A module cannot import esbuild.');
  const { defs, owner, call } = open(parts);
  if (defs.length === 0)
    throw new Error('The configured modules registered nothing: each one must end with defineModule({ id, ... }).');
  const modules: LoadedModule[] = defs.map((d, i) => {
    const problems = validateModule(d);
    if (problems.length)
      throw new Error(
        `The module “${(d as { id?: string } | null)?.id ?? i}” is not valid:\n${problems.map((p) => `  - ${p}`).join('\n')}`,
      );
    const def = d as LoadedModule['def'];
    if (!MODULE_ID.test(def.id)) throw new Error(`Invalid module identifier: “${def.id}”.`);
    checkKeyframes(def.id, def.styles ?? '');
    return { id: def.id, def, ref: refs[owner[i] as number] as ModuleRef };
  });
  crossCheck(modules);
  const extraSlides: ExtraSlide[] = modules.flatMap((m) =>
    (m.def.slides ?? []).map((s) => ({
      id: s.id,
      act: s.act,
      ...(s.after ? { after: s.after } : {}),
      module: m.id,
      ...(s.when ? { when: s.when as Requirement[] } : {}),
    })),
  );
  const css = modules.map((m) => (m.def.styles ? `/* ${m.id} */\n${m.def.styles}\n` : '')).join('');
  const rules = {
    archetypes: modules.flatMap((m) => m.def.rules?.archetypes ?? []),
    modifiers: modules.flatMap((m) => m.def.rules?.modifiers ?? []),
    badges: modules.flatMap((m) => m.def.rules?.badges ?? []),
  };
  clearExtMetrics();
  for (const m of modules)
    for (const [id, def] of Object.entries(m.def.rules?.metrics ?? {})) registerExtMetric({ id, module: m.id, ...def });
  log(`modules loaded: ${modules.map((m) => m.id).join(', ')}`);
  return {
    js,
    css,
    modules,
    extraSlides,
    rules,
    provide: (index, input) =>
      JSON.parse(call(`globalThis.__gwCall(${index}, 'provide')`, { __gwIn: JSON.stringify(input) })),
    demo: (index, id, year) =>
      JSON.parse(call(`globalThis.__gwCall(${index}, 'demo')`, { __gwIn: JSON.stringify({ id, year }) })),
  };
}

/** Rule pack of the engine plus what the modules add. The rules file of the instance goes on top of it. */
export function modulePack(c: CompiledModules | null): RulePack {
  if (!c) return DEFAULT_PACK;
  return mergeRulePack(DEFAULT_PACK, c.rules);
}
