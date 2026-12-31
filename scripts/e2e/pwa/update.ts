/** A new version of the site: noticed, applied on request and replacing the old cache. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sleep } from '../../utils/wait.ts';
import { base } from './config.ts';
import { cacheNames, csp, demo, ok, open, ready, shot } from './context.ts';
import { dirs } from './server.ts';

/** New version. */
export async function newVersion(): Promise<void> {
  const { ctx, page } = await open({}, 'version');
  await page.goto(base);
  await ready(page);
  await page.reload();
  await demo(page);
  const before = await cacheNames(page);
  const swPath = join(dirs.root, 'sw.js');
  const src = readFileSync(swPath, 'utf8');
  writeFileSync(
    swPath,
    src.replace(/\\"version\\":\\"[\w.-]+\\"/, () => '\\"version\\":\\"newer0000001\\"'),
  );
  await page.evaluate(async () => {
    const r = await navigator.serviceWorker.ready;
    await r.update();
  });
  await page.waitForSelector('[data-action="update"]', { timeout: 15000 });
  ok(true, 'the new version notice appears');
  ok(
    (await cacheNames(page)).length === 2,
    'meanwhile the old and new caches coexist (the page does not change by itself)',
  );
  await shot(page, 'update-toast', { fullPage: false });
  await page.evaluate(() => {
    window.__marker = 1;
  });
  await sleep(500);
  ok(await page.evaluate(() => window.__marker === 1), 'no forced reload');
  await Promise.all([page.waitForEvent('load'), page.click('[data-action="update"]')]);
  await page.waitForSelector('#app *');
  await sleep(500);
  const after = await cacheNames(page);
  ok(
    after.length === 1 && after[0].endsWith('-newer0000001') && after[0] !== before[0],
    `after updating only the new cache remains (${after})`,
  );
  ok(await page.evaluate(() => !!navigator.serviceWorker.controller), 'the new version controls the page');
  await csp(page, 'version');
  writeFileSync(swPath, src);
  await ctx.close();
}
