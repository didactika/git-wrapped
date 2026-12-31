/** The manifest, the service worker and the offline shell; and no personal data in the cache, also after signing out. */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { base } from './config.ts';
import { cacheEntries, cacheNames, csp, demo, ok, open, PRIVATE, ready, setQuiet, shot, SIGNOUT } from './context.ts';
import { dirs, start, stop } from './server.ts';
import { sleep } from '../../utils/wait.ts';

/** Manifest, service worker, offline. */
export async function manifestAndOffline(): Promise<void> {
  const { ctx, page } = await open({}, 'main');
  await page.goto(base);
  await page.waitForSelector('#app *', { timeout: 15000 });
  const link = await page.$eval('link[rel="manifest"]', (l) => l.getAttribute('href'));
  ok(link === './manifest.webmanifest', `the HTML links the manifest with a relative path (${link})`);
  const cdp = await ctx.newCDPSession(page);
  const m = await cdp.send('Page.getAppManifest');
  ok(
    m.errors.length === 0,
    `Chromium accepts the manifest without errors${m.errors.length ? `: ${JSON.stringify(m.errors)}` : ''}`,
  );
  const data = JSON.parse(m.data);
  ok(m.url === `${base}manifest.webmanifest`, `the manifest is served from ${m.url}`);
  ok(
    data.start_url === './' && data.scope === './' && data.display === 'standalone',
    'start_url, scope and display as expected',
  );
  const inst = await cdp.send('Page.getInstallabilityErrors');
  ok(
    inst.installabilityErrors.length === 0,
    `Chromium sees nothing that prevents installing${inst.installabilityErrors.length ? `: ${JSON.stringify(inst.installabilityErrors)}` : ''}`,
  );
  for (const s of data.shortcuts) {
    const r = await page.request.get(new URL(s.url, base).href);
    ok(r.ok(), `the shortcut “${s.name}” (${s.url}) resolves inside the site`);
  }
  for (const i of data.icons) {
    const r = await page.request.get(new URL(i.src, base).href);
    ok(r.ok(), `the icon ${i.src} exists`);
  }

  const scope = await ready(page);
  ok(scope === base, `the service worker registers with the scope ${scope}`);
  await page.evaluate(() => {
    window.__marker = 1;
  });
  await sleep(1500);
  ok(await page.evaluate(() => window.__marker === 1), 'the first install does not reload the page by surprise');
  await page.reload();
  await page.waitForSelector('#app *');
  ok(await page.evaluate(() => !!navigator.serviceWorker.controller), 'after reloading, the worker controls the page');
  const names = await cacheNames(page);
  ok(
    names.length === 1 && /^gw-[0-9a-z]+-[0-9a-f]{12}$/.test(names[0]),
    `a single versioned cache: ${names.join(', ')}`,
  );
  const entries = (await cacheEntries(page)).map((e) => e[1]);
  ok(
    entries.includes('/index.html') &&
      entries.includes('/offline.html') &&
      entries.some((e) => e.startsWith('/assets/') && e.endsWith('.js')),
    `the shell is stored (${entries.length} files)`,
  );
  ok(!entries.some((e) => PRIVATE.test(e)), 'no data file in the shell cache');
  await csp(page, 'start');

  // Offline: the server is really stopped (the browser can reach nothing) and the page still opens.
  setQuiet(true);
  await stop();
  await page.reload();
  await page.waitForSelector('#app *', { timeout: 15000 });
  const title = await page.title();
  ok(
    title === 'git-wrapped demo',
    `offline the page starts and the configuration comes from the cache (title “${title}”)`,
  );
  await ctx.setOffline(true);
  await sleep(300); // the browser reports there is no network
  ok(await page.isVisible('.pwa-offline'), 'offline a calm notice shows');
  await shot(page, 'offline-login');
  await ctx.setOffline(false);
  // If the cache had been lost, the friendly “offline” page takes its place.
  await page.evaluate(async () => {
    for (const n of await caches.keys()) {
      const c = await caches.open(n);
      await c.delete(new Request(new URL('index.html', location.href).href));
    }
  });
  await page.goto(`${base}?x=1`).catch(() => {});
  const off = await page.textContent('body');
  ok(
    /offline|Sin conexión/i.test(off ?? ''),
    'without a stored shell, a route that needs the network shows the “offline” page',
  );
  ok(
    await page.evaluate(
      () =>
        getComputedStyle(document.body).display === 'grid' &&
        document.images[0].complete &&
        document.images[0].naturalWidth > 0,
    ),
    'the “offline” page shows with its styles and icon from the cache',
  );
  await shot(page, 'offline-page');
  // what the page asked for while there was no server fails before there is one again, not after
  await page.waitForLoadState('networkidle');
  await start();
  setQuiet(false);
  await ctx.close();
}

/** Personal data out of the cache, also after signing out. */
export async function personalData(): Promise<void> {
  const { ctx, page } = await open({}, 'data');
  await page.goto(base);
  await ready(page);
  await page.reload();
  const seen: string[] = [];
  page.on('response', (r) => seen.push(new URL(r.url()).pathname));
  await demo(page);
  await page.evaluate(() => {
    location.hash = '#/wrapped';
  });
  await page.waitForSelector('.stage, [data-region], .player', { timeout: 15000 }).catch(() => {});
  await sleep(800);
  ok(
    seen.some((p) => p === '/data/people/demo.json'),
    'the Wrapped of the person really loaded (data/people/demo.json)',
  );
  let entries = (await cacheEntries(page)).map((e) => e[1]);
  ok(
    !entries.some((p) => PRIVATE.test(p)),
    `after seeing a Wrapped, Cache Storage keeps no personal data (${entries.length} files)`,
  );
  ok(entries.includes('/data/config.json'), 'the public configuration is stored (network first)');
  // An encrypted or credentialed answer does not get in either: a .enc and a request with Authorization are made.
  writeFileSync(join(dirs.root, 'data/people/fake0123.enc'), 'test-ciphertext');
  const got = await page.evaluate(async () => {
    const a = await fetch('./data/people/fake0123.enc');
    const b = await fetch('./data/people/demo.json', { headers: { Authorization: 'Bearer xyz' } });
    const c = await fetch('./data/index.json');
    return [a.status, b.status, c.status];
  });
  ok(
    got.every((s) => s === 200),
    `a .enc, a request with Authorization and the index were fetched (${got})`,
  );
  entries = (await cacheEntries(page)).map((e) => e[1]);
  ok(
    !entries.some((p) => PRIVATE.test(p)),
    'neither the .enc, the request with Authorization nor the index were stored',
  );
  // Signing out: tokens leave sessionStorage and, even if something private slipped into the cache, it is removed.
  await page.evaluate(async () => {
    const c = await caches.open((await caches.keys())[0]);
    await c.put(new URL('data/people/slipped.json', location.href).href, new Response('{"x":1}'));
  });
  ok(
    (await cacheEntries(page)).some((e) => /slipped/.test(e[1])),
    'private data slipped into the cache is simulated',
  );
  ok(
    await page.evaluate(() => Object.keys(sessionStorage).some((k) => k.startsWith('gw:session'))),
    'there is a session in sessionStorage',
  );
  await page.evaluate(() => {
    location.hash = '#/home';
  });
  await page.waitForSelector('#home-h');
  await page.click(SIGNOUT);
  await sleep(600);
  ok(
    await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('gw:')).length === 0),
    'signing out leaves sessionStorage without gw: keys',
  );
  entries = (await cacheEntries(page)).map((e) => e[1]);
  ok(!entries.some((p) => PRIVATE.test(p)), 'signing out leaves Cache Storage without private data');
  ok(entries.includes('/index.html'), 'the shell is kept after signing out');
  // Back after signing out shows nothing private.
  await page.goBack().catch(() => {});
  await sleep(600);
  ok(!(await page.isVisible('#home-h')), 'back after signing out does not show the home again');
  await csp(page, 'data');
  await ctx.close();
}
