// Compila el service worker aparte de la web: un único script clásico (sin importaciones) que va en la raíz del sitio como sw.js.
// El CLI lo completa después con los archivos de cada instancia y la versión (packages/cli/src/pwa.ts).
import { build } from 'esbuild';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
await build({
  entryPoints: [resolve(here, 'src/pwa/sw.ts')],
  outfile: resolve(here, 'dist/sw.js'),
  bundle: true,
  format: 'iife',
  target: 'es2022',
  platform: 'browser',
  minify: true,
  legalComments: 'none',
  allowOverwrite: true,
});
console.log('service worker compilado en dist/sw.js');
