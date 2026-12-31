import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
rmSync(resolve(here, 'dist'), { recursive: true, force: true });
await build({
  entryPoints: [resolve(here, 'src/cli.ts')],
  outfile: resolve(here, 'dist/cli.js'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  // esbuild compiles the modules at run time and needs its own binary: it cannot be bundled.
  external: ['esbuild'],
  banner: {
    js: '#!/usr/bin/env node\nimport { createRequire as __cr } from "node:module"; const require = __cr(import.meta.url);',
  },
});
// The API that modules import: compiled next to the tool, so a module only needs the engine.
await build({
  entryPoints: [resolve(here, '../module-api/src/index.ts')],
  outfile: resolve(here, 'dist/module-api.js'),
  bundle: true,
  platform: 'neutral',
  format: 'esm',
  target: 'es2022',
});
const web = resolve(here, '../web/dist');
if (existsSync(web)) {
  mkdirSync(resolve(here, 'dist/web'), { recursive: true });
  cpSync(web, resolve(here, 'dist/web'), { recursive: true });
  console.log('web copied to dist/web');
} else {
  console.log('warning: there is no packages/web/dist; build the web first to include it');
}
