import { existsSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import {
  CodedError, DEFAULT_PACK, SLIDES, clearExtMetrics, mergeRulePack, registerExtMetric,
  type ExtraSlide, type ModuleRef, type RulePack, type Requirement,
} from '@git-wrapped/core';
import { FUNCTION_MARK, MODULE_ID, validateModule, type ModuleDefinition, type PersonActivity, type PersonRef } from '@git-wrapped/module-api';
import { isInside, readLimited, resolveInside } from '../site/harden';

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

type Log = (m: string) => void;

/** Maximum size of the data of one module for one person, in bytes of JSON. */
export const MAX_PERSON_BYTES = 64 * 1024;
const DEFAULT_INPUT_BYTES = 4 * 1024 * 1024;
const PROVIDER_TIMEOUT_MS = 20_000;

/** What the build keeps of a module after loading it. Functions are only markers: they run in the browser. */
export interface LoadedModule { id: string; def: ModuleDefinition & Record<string, unknown>; ref: ModuleRef }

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

/** Entry of the API that modules import. Next to the command line when it was built, or the source of the repository. */
export function moduleApiEntry(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  for (const c of [join(here, 'module-api.js'), join(here, '../../module-api/src/index.ts')]) if (existsSync(c)) return c;
  throw new Error('@git-wrapped/module-api is not found next to the command-line tool.');
}

function realInside(path: string, root: string): boolean {
  try { return isInside(realpathSync(path), realpathSync(root)); } catch { return false; }
}

/** Entry file of a module given as a path (folder or file) or as the name of a package. */
export function resolveModuleEntry(ref: string, cwd: string): string {
  if (!ref.trim()) throw new Error('A module of the configuration has no path.');
  const pathLike = ref.startsWith('.') || isAbsolute(ref);
  if (!pathLike) {
    try { return createRequire(join(cwd, 'noop.js')).resolve(ref); } catch {
      throw new Error(`The module package “${ref}” is not found. Install it in the repository or use the path of a folder, for example “./modules/${ref}”.`);
    }
  }
  const full = resolveInside(cwd, ref, [cwd], 'The module');
  if (!existsSync(full)) throw new Error(`The module “${ref}” does not exist (looked for in ${full}).`);
  if (!realInside(full, cwd)) throw new Error(`The module “${ref}” points outside the working directory.`);
  if (!statSync(full).isDirectory()) return full;
  const pkg = join(full, 'package.json');
  if (existsSync(pkg)) {
    try {
      const j = JSON.parse(readFileSync(pkg, 'utf8')) as { module?: unknown; main?: unknown };
      const main = typeof j.module === 'string' ? j.module : typeof j.main === 'string' ? j.main : '';
      if (main && existsSync(resolve(full, main))) return resolve(full, main);
    } catch { /* unreadable package.json: try index */ }
  }
  for (const n of ['index.ts', 'index.mts', 'index.js', 'index.mjs']) if (existsSync(join(full, n))) return join(full, n);
  throw new Error(`The folder of the module “${ref}” has no index.ts or index.js (nor “main” in its package.json).`);
}

/**
 * APIs that a module must not use: storage of the browser, network, dynamic code and the clipboard of scripts.
 * It is a check on the compiled text, not a sandbox: the Content Security Policy of the site is the wall, this tells the author early.
 */
const FORBIDDEN: [RegExp, string][] = [
  [/\bsessionStorage\b/, 'sessionStorage'], [/\blocalStorage\b/, 'localStorage'], [/\bindexedDB\b/, 'indexedDB'], [/\bdocument\s*\.\s*cookie\b/, 'document.cookie'],
  [/\bfetch\s*\(/, 'fetch'], [/\bXMLHttpRequest\b/, 'XMLHttpRequest'], [/\bWebSocket\b/, 'WebSocket'], [/\bEventSource\b/, 'EventSource'], [/\bsendBeacon\b/, 'sendBeacon'],
  [/\bimportScripts\b/, 'importScripts'], [/(?<![\w.$])eval\s*\(/, 'eval'], [/\bnew\s+Function\b/, 'new Function'], [/(?<![\w.$])Function\s*\(/, 'Function'],
  [/\bserviceWorker\b/, 'serviceWorker'], [/\bimport\s*\(/, 'import()'],
];

export function forbiddenApis(code: string): string[] {
  return FORBIDDEN.filter(([re]) => re.test(code)).map(([, name]) => name);
}

async function bundle(entry: string, cwd: string): Promise<{ js: string; inputs: string[] }> {
  const { build } = await import('esbuild');
  const api = moduleApiEntry();
  let r;
  try {
    r = await build({
      stdin: { contents: `import ${JSON.stringify(entry)};`, resolveDir: cwd, sourcefile: 'modules-entry.js', loader: 'js' },
      bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2022', minify: true, legalComments: 'none', charset: 'utf8', logLevel: 'silent', metafile: true,
      alias: { '@git-wrapped/module-api': api },
      loader: { '.css': 'text', '.json': 'json', '.txt': 'text', '.svg': 'text', '.html': 'text' },
      define: { 'process.env.NODE_ENV': '"production"' },
    });
  } catch (e) {
    const errs = (e as { errors?: { text: string; location?: { file: string; line: number } | null }[] }).errors;
    const detail = errs?.length ? errs.map((x) => `${x.text}${x.location ? ` (${x.location.file}:${x.location.line})` : ''}`).join('\n  - ') : (e as Error).message;
    throw new Error(`The module could not be compiled:\n  - ${detail}`);
  }
  return { js: r.outputFiles[0]?.text ?? '', inputs: Object.keys(r.metafile.inputs) };
}

/** Runs the script in a context with no globals of the platform and returns what the modules registered, as plain JSON. */
function open(parts: string[]): { defs: unknown[]; owner: number[]; call: (expr: string, vars: Record<string, string>) => string } {
  const sandbox = Object.create(null) as Record<string, unknown>;
  const ctx = vm.createContext(sandbox, { name: 'git-wrapped modules', codeGeneration: { strings: false, wasm: false } });
  const owner: number[] = [];
  parts.forEach((js, k) => {
    try { vm.runInContext(js, ctx, { filename: `modules-${k}.js`, timeout: PROVIDER_TIMEOUT_MS }); } catch (e) {
      throw new Error(`The module failed to load: ${(e as Error).message}`);
    }
    const total = Number(vm.runInContext('(globalThis.__gitWrappedModules ?? []).length', ctx));
    while (owner.length < total) owner.push(k);
  });
  const dump = vm.runInContext(`JSON.stringify(globalThis.__gitWrappedModules ?? [], function (k, v) { return typeof v === 'function' ? ${JSON.stringify(FUNCTION_MARK)} : v; })`, ctx, { timeout: PROVIDER_TIMEOUT_MS }) as string;
  let defs: unknown;
  try { defs = JSON.parse(dump); } catch { throw new Error('A module declared something that cannot be copied as JSON.'); }
  if (!Array.isArray(defs)) throw new Error('The modules did not register with defineModule().');
  vm.runInContext(`globalThis.__gwCall = function (i, kind) { var m = globalThis.__gitWrappedModules[i]; var a = JSON.parse(globalThis.__gwIn); var r = kind === 'demo' ? m.data.demo(a) : m.data.provide(a); return JSON.stringify(r === undefined ? null : r); };`, ctx);
  return {
    defs, owner,
    call: (expr, vars) => {
      for (const [k, v] of Object.entries(vars)) sandbox[k] = v; // strings only: nothing of this realm crosses
      return vm.runInContext(expr, ctx, { timeout: PROVIDER_TIMEOUT_MS }) as string;
    },
  };
}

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
  const ids = new Set<string>(); const slides = new Set(SLIDES.map((s) => s.id)); const kinds = new Set<string>(); const metrics = new Set<string>();
  const rules = new Set<string>([...DEFAULT_PACK.archetypes.map((a) => `a:${a.id}`), ...DEFAULT_PACK.modifiers.map((m) => `m:${m.id}`), ...DEFAULT_PACK.badges.map((b) => `b:${b.id}`)]);
  const coreKinds = new Set(['day', 'month', 'hour', 'lang', 'langs', 'repo', 'commit', 'commits', 'lines', 'streak', 'word', 'person', 'reviews', 'pipes', 'growth', 'trait', 'badge']);
  for (const { id, def } of mods) {
    if (ids.has(id)) throw new Error(`The module “${id}” is loaded twice.`);
    ids.add(id);
    for (const s of def.slides ?? []) {
      if (slides.has(s.id)) throw new Error(`Module “${id}”: the screen “${s.id}” already exists (in the engine or in another module).`);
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
        if (rules.has(`${prefix}:${r.id}`)) throw new Error(`Module “${id}”: ${what} “${r.id}” already exists (in the engine or in another module).`);
        rules.add(`${prefix}:${r.id}`);
      }
    };
    take('a', def.rules?.archetypes, 'the archetype'); take('m', def.rules?.modifiers, 'the modifier'); take('b', def.rules?.badges, 'the badge');
  }
}

/** Compiles and loads the modules of the configuration. Returns null when there are none. */
export async function loadModules(refs: ModuleRef[], o: { cwd?: string; baseDir?: string; log?: Log } = {}): Promise<CompiledModules | null> {
  if (!refs.length) return null;
  const cwd = o.cwd ?? process.cwd(); const log = o.log ?? (() => {});
  const entries = refs.map((r) => resolveModuleEntry(r.path, cwd));
  const parts: string[] = []; const inputs: string[] = [];
  for (const e of entries) { const b = await bundle(e, cwd); parts.push(b.js); inputs.push(...b.inputs); }
  const js = parts.join(';\n');
  const bad = forbiddenApis(js);
  if (bad.length) throw new Error(`The modules use APIs that are not allowed: ${bad.join(', ')}. A module receives data and returns text; it has no access to storage or the network and runs no dynamic code.`);
  for (const f of inputs) if (/node_modules[\\/](?:esbuild|@esbuild)[\\/]/.test(f)) throw new Error('A module cannot import esbuild.');
  const { defs, owner, call } = open(parts);
  if (defs.length === 0) throw new Error('The configured modules registered nothing: each one must end with defineModule({ id, ... }).');
  const modules: LoadedModule[] = defs.map((d, i) => {
    const problems = validateModule(d);
    if (problems.length) throw new Error(`The module “${(d as { id?: string } | null)?.id ?? i}” is not valid:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    const def = d as LoadedModule['def'];
    if (!MODULE_ID.test(def.id)) throw new Error(`Invalid module identifier: “${def.id}”.`);
    checkKeyframes(def.id, def.styles ?? '');
    return { id: def.id, def, ref: refs[owner[i] as number] as ModuleRef };
  });
  crossCheck(modules);
  const extraSlides: ExtraSlide[] = modules.flatMap((m) => (m.def.slides ?? []).map((s) => ({ id: s.id, act: s.act, ...(s.after ? { after: s.after } : {}), module: m.id, ...(s.when ? { when: s.when as Requirement[] } : {}) })));
  const css = modules.map((m) => (m.def.styles ? `/* ${m.id} */\n${m.def.styles}\n` : '')).join('');
  const rules = {
    archetypes: modules.flatMap((m) => m.def.rules?.archetypes ?? []),
    modifiers: modules.flatMap((m) => m.def.rules?.modifiers ?? []),
    badges: modules.flatMap((m) => m.def.rules?.badges ?? []),
  };
  clearExtMetrics();
  for (const m of modules) for (const [id, def] of Object.entries(m.def.rules?.metrics ?? {})) registerExtMetric({ id, module: m.id, ...def });
  log(`modules loaded: ${modules.map((m) => m.id).join(', ')}`);
  return {
    js, css, modules, extraSlides, rules,
    provide: (index, input) => JSON.parse(call(`globalThis.__gwCall(${index}, 'provide')`, { __gwIn: JSON.stringify(input) })),
    demo: (index, id, year) => JSON.parse(call(`globalThis.__gwCall(${index}, 'demo')`, { __gwIn: JSON.stringify({ id, year }) })),
  };
}

/** Rule pack of the engine plus what the modules add. The rules file of the instance goes on top of it. */
export function modulePack(c: CompiledModules | null): RulePack {
  if (!c) return DEFAULT_PACK;
  return mergeRulePack(DEFAULT_PACK, c.rules);
}

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

type Period = { start: string; end: string; label: string };

/**
 * Reads the files that a module declared once and runs its provider once for each period. Returns the data by period, person
 * and module: what a provider returns for a period belongs to that period only.
 */
export function runProviders(c: CompiledModules, o: { cwd: string; baseDir: string; people: PersonRef[]; periods: Period[]; log: Log; activity?: ReadonlyMap<string, Record<string, PersonActivity>> }): Map<string, Map<string, Record<string, unknown>>> {
  const out = new Map<string, Map<string, Record<string, unknown>>>(o.periods.map((p) => [p.label, new Map()]));
  const known = new Set(o.people.map((p) => p.id));
  c.modules.forEach((m, index) => {
    const data = m.def.data as { inputs?: Record<string, { path: string; option?: string; optional?: boolean; maxBytes?: number }>; provide?: unknown } | undefined;
    if (!data?.provide) return;
    const inputs: Record<string, string | null> = {};
    for (const [name, spec] of Object.entries(data.inputs ?? {})) {
      const chosen = spec.option && typeof m.ref.options[spec.option] === 'string' ? (m.ref.options[spec.option] as string) : spec.path;
      const full = resolveInside(o.cwd, chosen, [o.cwd, o.baseDir], `The file “${name}” of the module ${m.id}`);
      if (!existsSync(full)) {
        if (!spec.optional) throw new Error(`The module “${m.id}” is missing the file ${chosen}.`);
        o.log(`warning: the module “${m.id}” does not find ${chosen}; its data are left out`);
        inputs[name] = null; continue;
      }
      inputs[name] = readLimited(full, spec.maxBytes ?? DEFAULT_INPUT_BYTES, `The file ${chosen}`);
    }
    // The same notice for every period is written once.
    const said = new Set<string>();
    const say = (line: string) => { if (!said.has(line)) { said.add(line); o.log(line); } };
    for (const period of o.periods) {
      let res: unknown;
      try { res = c.provide(index, { inputs, options: m.ref.options, people: o.people, period, activity: o.activity?.get(period.label) ?? {} }); } catch (e) {
        throw new Error(`The module “${m.id}” failed while preparing the data: ${(e as Error).message}`);
      }
      if (!isRecord(res) || !isRecord(res.data)) throw new Error(`The module “${m.id}” must return { data: { <person id>: ... } }.`);
      for (const w of Array.isArray(res.warnings) ? res.warnings : []) if (typeof w === 'string') say(`warning: module “${m.id}”: ${w.slice(0, 300)}`);
      let n = 0; let unknown = 0;
      for (const [pid, value] of Object.entries(res.data)) {
        if (value === null || value === undefined) continue;
        if (!known.has(pid)) { unknown++; continue; }
        const bytes = Buffer.byteLength(JSON.stringify(value));
        if (bytes > MAX_PERSON_BYTES) throw new Error(`The data of the module “${m.id}” for “${pid}” take ${bytes} bytes; the maximum is ${MAX_PERSON_BYTES}.`);
        const byPerson = out.get(period.label)!;
        const cur = byPerson.get(pid) ?? {}; cur[m.id] = value; byPerson.set(pid, cur); n++;
      }
      if (unknown) say(`warning: the module “${m.id}” includes ${unknown} identifiers that are not people of this instance`);
      o.log(`module “${m.id}”: data for ${n} people in ${period.label}`);
    }
  });
  return out;
}

/** Data of the demonstration person, for the modules that offer it. */
export function demoData(c: CompiledModules, id: string, year: number): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  c.modules.forEach((m, index) => {
    if (!(m.def.data as { demo?: unknown } | undefined)?.demo) return;
    const v = c.demo(index, id, year);
    if (v !== null && v !== undefined) {
      if (Buffer.byteLength(JSON.stringify(v)) > MAX_PERSON_BYTES) throw new Error(`The demonstration data of the module “${m.id}” are too large.`);
      out[m.id] = v;
    }
  });
  return out;
}

/** Writes modules.js and modules.css in the site and links them from the page (before the scripts of the app). */
export function writeModuleAssets(out: string, c: CompiledModules): void {
  writeFileSync(join(out, 'modules.js'), c.js);
  if (c.css) writeFileSync(join(out, 'modules.css'), c.css);
  const page = join(out, 'index.html');
  let html = readFileSync(page, 'utf8');
  const tags = `${c.css ? '    <link rel="stylesheet" href="./modules.css" />\n' : ''}    <script src="./modules.js"></script>\n`;
  if (!/<\/head>/i.test(html)) throw new Error('The index.html of the site has no </head>: the modules cannot be linked.');
  html = html.replace(/<\/head>/i, `${tags}  </head>`);
  writeFileSync(page, html);
}
