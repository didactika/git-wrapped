import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { StoredPerson, WrappedBundle } from '@git-wrapped/core';
import type { PersonFile } from '../src/pipeline';

/** A site like the one the web build produces: page, hashed assets, icons, offline page and the worker with its placeholder. */
export function fakeWeb(dir = mkdtempSync(join(tmpdir(), 'gw-web-'))): string {
  mkdirSync(join(dir, 'assets'), { recursive: true });
  writeFileSync(
    join(dir, 'index.html'),
    '<!doctype html><html lang="en"><head><meta charset="utf-8" /><meta name="theme-color" content="#135ced" /><title>x</title><script type="module" src="./assets/index-AbC123.js"></script><link rel="stylesheet" href="./assets/index-AbC123.css"></head><body><div id="app"></div></body></html>',
  );
  writeFileSync(
    join(dir, 'offline.html'),
    '<!doctype html><html><head><meta charset="utf-8" /><title>o</title><link rel="stylesheet" href="./offline.css" /></head><body><script src="./offline.js"></script></body></html>',
  );
  for (const f of [
    'offline.css',
    'offline.js',
    'assets/index-AbC123.js',
    'assets/index-AbC123.css',
    'assets/inter-Xy.woff2',
    'favicon.svg',
    'favicon-32.png',
    'apple-touch-icon.png',
    'icon-192.png',
    'icon-512.png',
    'icon-maskable-512.png',
  ])
    writeFileSync(join(dir, f), `contenido de ${f}`);
  writeFileSync(join(dir, 'sw.js'), '(()=>{const e="__GW_BUILD__";self.RAW=e})();');
  return dir;
}

const json = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;

/** A person of an open site with the Wrapped of every published year loaded: the light file and its year files. */
export function readPerson(out: string, id: string): PersonFile {
  const light = json<StoredPerson>(join(out, 'data/people', `${id}.json`));
  return {
    v: 1,
    id: light.id,
    name: light.name,
    login: light.login,
    current: light.current ?? '',
    bundles: Object.fromEntries(light.years.map((y) => [y.key, json<WrappedBundle>(join(out, 'data/people', y.file))])),
  };
}

/** The text of the files of a person of an open site: the light one and every year. */
export function personText(out: string, id: string): string {
  const light = json<StoredPerson>(join(out, 'data/people', `${id}.json`));
  return [`${id}.json`, ...light.years.map((y) => y.file)]
    .map((f) => readFileSync(join(out, 'data/people', f), 'utf8'))
    .join('\n');
}
