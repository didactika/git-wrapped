// Builds the service worker apart from the web: a single classic script (no imports) that goes in the site root as sw.js.
// The CLI then completes it with the files of each instance and the version (packages/cli/src/site/pwa.ts).
import { build } from 'esbuild';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = resolve(dirname(fileURLToPath(import.meta.url)), '..');
await build({
  entryPoints: [resolve(web, 'src/features/pwa/sw.ts')],
  outfile: resolve(web, 'dist/sw.js'),
  bundle: true,
  format: 'iife',
  target: 'es2022',
  platform: 'browser',
  minify: true,
  legalComments: 'none',
  allowOverwrite: true,
});
console.log('service worker built in dist/sw.js');
