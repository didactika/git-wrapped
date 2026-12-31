import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isInside, resolveInside } from '../site/harden';

/** Entry of the API that modules import. Next to the command line when it was built, or the source of the repository. */
export function moduleApiEntry(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  for (const c of [join(here, 'module-api.js'), join(here, '../../../module-api/src/index.ts')])
    if (existsSync(c)) return c;
  throw new Error('@git-wrapped/module-api is not found next to the command-line tool.');
}

function realInside(path: string, root: string): boolean {
  try {
    return isInside(realpathSync(path), realpathSync(root));
  } catch {
    return false;
  }
}

/** Entry file of a module given as a path (folder or file) or as the name of a package. */
export function resolveModuleEntry(ref: string, cwd: string): string {
  if (!ref.trim()) throw new Error('A module of the configuration has no path.');
  const pathLike = ref.startsWith('.') || isAbsolute(ref);
  if (!pathLike) {
    try {
      return createRequire(join(cwd, 'noop.js')).resolve(ref);
    } catch {
      throw new Error(
        `The module package “${ref}” is not found. Install it in the repository or use the path of a folder, for example “./modules/${ref}”.`,
      );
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
    } catch {
      /* unreadable package.json: try index */
    }
  }
  for (const n of ['index.ts', 'index.mts', 'index.js', 'index.mjs'])
    if (existsSync(join(full, n))) return join(full, n);
  throw new Error(`The folder of the module “${ref}” has no index.ts or index.js (nor “main” in its package.json).`);
}
