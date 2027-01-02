import vm from 'node:vm';
import { FUNCTION_MARK } from '@git-wrapped/module-api';

const PROVIDER_TIMEOUT_MS = 20_000;

/** Runs the script in a context with no globals of the platform and returns what the modules registered, as plain JSON. */
export function open(parts: string[]): {
  defs: unknown[];
  owner: number[];
  call: (expr: string, vars: Record<string, string>) => string;
} {
  const sandbox = Object.create(null) as Record<string, unknown>;
  const ctx = vm.createContext(sandbox, {
    name: 'git-wrapped modules',
    codeGeneration: { strings: false, wasm: false },
  });
  const owner: number[] = [];
  parts.forEach((js, k) => {
    try {
      vm.runInContext(js, ctx, { filename: `modules-${k}.js`, timeout: PROVIDER_TIMEOUT_MS });
    } catch (e) {
      throw new Error(`The module failed to load: ${(e as Error).message}`);
    }
    const total = Number(vm.runInContext('(globalThis.__gitWrappedModules ?? []).length', ctx));
    while (owner.length < total) owner.push(k);
  });
  sandbox.__gwMark = FUNCTION_MARK;
  const dump = vm.runInContext(
    `JSON.stringify(globalThis.__gitWrappedModules ?? [], function (k, v) { return typeof v === 'function' ? globalThis.__gwMark : v; })`,
    ctx,
    { timeout: PROVIDER_TIMEOUT_MS },
  ) as string;
  let defs: unknown;
  try {
    defs = JSON.parse(dump);
  } catch {
    throw new Error('A module declared something that cannot be copied as JSON.');
  }
  if (!Array.isArray(defs)) throw new Error('The modules did not register with defineModule().');
  vm.runInContext(
    `globalThis.__gwCall = function (i, kind) { var m = globalThis.__gitWrappedModules[i]; var a = JSON.parse(globalThis.__gwIn); var r = kind === 'demo' ? m.data.demo(a) : m.data.provide(a); return JSON.stringify(r === undefined ? null : r); };`,
    ctx,
  );
  return {
    defs,
    owner,
    call: (expr, vars) => {
      for (const [k, v] of Object.entries(vars)) sandbox[k] = v; // strings only: nothing of this realm crosses
      return vm.runInContext(expr, ctx, { timeout: PROVIDER_TIMEOUT_MS }) as string;
    },
  };
}
