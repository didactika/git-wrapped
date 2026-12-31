// The database drivers are bundled into their own file, next to the command line one: only `export` loads it.
// It runs after the build of the command line package, which empties dist first.
import { build } from 'esbuild';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
await build({
  entryPoints: [resolve(here, 'src/index.ts')],
  outfile: resolve(here, '../cli/dist/analytics.js'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  // Optional add-ons of the drivers (native code, cloud sign-in, proxies): not installed and loaded only if present.
  external: [
    'pg-native',
    'cloudflare:sockets',
    'kerberos',
    '@mongodb-js/zstd',
    'snappy',
    'socks',
    'aws4',
    'gcp-metadata',
    'mongodb-client-encryption',
    '@aws-sdk/credential-providers',
    '@mongodb-js/saslprep-native',
  ],
  banner: { js: 'import { createRequire as __cr } from "node:module"; const require = __cr(import.meta.url);' },
});
