/** A second site under /sub/, in the same origin. */
import { sleep } from '../../utils/wait.ts';
import { base } from './config.ts';
import { cacheNames, csp, demo, ok, open, ready, setQuiet } from './context.ts';
import { start, stop } from './server.ts';

/** A second site under /sub/. */
export async function subPath(): Promise<void> {
  const { ctx, page } = await open({}, 'sub');
  await page.goto(`${base}sub/`);
  await page.waitForSelector('#app *');
  const scope = await ready(page);
  ok(scope === `${base}sub/`, `under /sub/ the worker has the scope ${scope}`);
  const cdp = await ctx.newCDPSession(page);
  const m = await cdp.send('Page.getAppManifest');
  const data = JSON.parse(m.data);
  ok(m.url === `${base}sub/manifest.webmanifest` && m.errors.length === 0, `manifest under /sub/ (${m.url})`);
  ok(
    new URL(data.start_url, m.url).href === `${base}sub/` && new URL(data.scope, m.url).href === `${base}sub/`,
    'start_url and scope resolve to /sub/',
  );
  ok(new URL(data.shortcuts[0].url, m.url).href === `${base}sub/#/home`, 'the shortcuts stay under /sub/');
  await page.reload();
  await demo(page, `${base}sub/`);
  // The two sites of the same origin do not overwrite each other’s caches.
  const other = await ctx.newPage();
  await other.goto(base);
  await ready(other);
  await other.reload();
  await sleep(500);
  const both = await cacheNames(other);
  ok(
    both.length === 2 && both[0] !== both[1],
    `root and /sub/ coexist in the same origin, each with its cache (${both.join(', ')})`,
  );
  await other.close();
  ok((await cacheNames(page)).length === 2, 'installing the root one does not remove the cache of /sub/');
  setQuiet(true);
  await stop();
  await page.goto(`${base}sub/`);
  await page.waitForSelector('#app *', { timeout: 15000 });
  ok((await page.title()) === 'git-wrapped demo', 'under /sub/ the demo opens offline');
  // what the page asked for while there was no server fails before there is one again, not after
  await page.waitForLoadState('networkidle');
  await start();
  setQuiet(false);
  await csp(page, 'sub');
  await ctx.close();
}
