import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** A site like the one the web build produces: page, hashed assets, icons, offline page and the worker with its placeholder. */
export function fakeWeb(dir = mkdtempSync(join(tmpdir(), 'gw-web-'))): string {
  mkdirSync(join(dir, 'assets'), { recursive: true });
  writeFileSync(join(dir, 'index.html'), '<!doctype html><html lang="en"><head><meta charset="utf-8" /><meta name="theme-color" content="#135ced" /><title>x</title><script type="module" src="./assets/index-AbC123.js"></script><link rel="stylesheet" href="./assets/index-AbC123.css"></head><body><div id="app"></div></body></html>');
  writeFileSync(join(dir, 'offline.html'), '<!doctype html><html><head><meta charset="utf-8" /><title>o</title><link rel="stylesheet" href="./offline.css" /></head><body><script src="./offline.js"></script></body></html>');
  for (const f of ['offline.css', 'offline.js', 'assets/index-AbC123.js', 'assets/index-AbC123.css', 'assets/inter-Xy.woff2', 'favicon.svg', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png']) writeFileSync(join(dir, f), `contenido de ${f}`);
  writeFileSync(join(dir, 'sw.js'), '(()=>{const e="__GW_BUILD__";self.RAW=e})();');
  return dir;
}
