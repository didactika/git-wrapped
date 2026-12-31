import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';

const path = fileURLToPath(new URL('../../../scripts/checks/smoke.mjs', import.meta.url));
const load = async () =>
  (await import(/* @vite-ignore */ pathToFileURL(path).href)) as {
    consoleErrors: (s: string) => string[];
    rendered: (s: string) => boolean;
    findBrowser: (e: Record<string, string>, p: string) => string | null;
  };

describe('prueba de humo', () => {
  it('detects errors of the page and not those of extensions or normal messages', async () => {
    const { consoleErrors } = await load();
    const log = [
      '[1:2:1228/184458.550:INFO:CONSOLE:1] "plain-log", source: http://localhost:8091/ (1)',
      '[1:2:1228/184458.552:INFO:CONSOLE:1] "Uncaught TypeError: x is not a function", source: http://localhost:8091/assets/index.js (12)',
      '[1:2:1228/184458.552:INFO:CONSOLE:7341] "Uncaught Error: ruido", source: chrome-extension://abc/background.js (7341)',
      '[1:2:1228/184458.553:INFO:CONSOLE:0] "Refused to connect to https://x because it violates CSP", source: http://localhost:8091/ (0)',
      '[1:2:1228/184458.554:ERROR:components/named_mojo_ipc_server/x.cc:200] Failed to claim pipe name',
    ].join('\n');
    expect(consoleErrors(log)).toEqual([
      'Uncaught TypeError: x is not a function',
      'Refused to connect to https://x because it violates CSP',
    ]);
  });
  it('knows whether the application painted', async () => {
    const { rendered } = await load();
    expect(rendered('<div id="app"><main id="main" tabindex="-1"><h1>x</h1></main></div>')).toBe(true);
    expect(rendered('<div id="app"><div class="loading">…</div></div>')).toBe(false);
    expect(
      rendered('<div id="app"><main id="main"><p class="loading">No se pudieron cargar los datos.</p></main></div>'),
    ).toBe(false);
  });
  it('chooses the browser given in BROWSER', async () => {
    const { findBrowser } = await load();
    expect(findBrowser({ BROWSER: process.execPath }, 'linux')).toBe(process.execPath);
  });
});
