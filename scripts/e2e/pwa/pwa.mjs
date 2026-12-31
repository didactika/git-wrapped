#!/usr/bin/env node
// End-to-end test of the web as an app, in a real Chromium and with the real security policy of the site:
//   valid and linked manifest, service worker that controls the page, offline shell, nothing personal in Cache Storage
//   (also after signing out), notice and application of a new version, install invitation (Chromium, iOS, Firefox, already installed),
//   a second site under /sub/, colour of the bar, back with hash routes and no console errors or policy violations.
// Continuous integration runs it (scripts/e2e/suites.ts). By hand, in Docker with the Playwright image, on a built site:
//
//   docker run --rm -v "<repo>:/w" -v wrapped-pw:/pw -v "<screenshots folder>:/shots" -w /w \
//     mcr.microsoft.com/playwright:v1.49.0-noble node --experimental-strip-types scripts/e2e/pwa/pwa.ts [site-folder=dist-demo] [--shots /shots] [--docs /docs/_assets]
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const site = resolve(
  args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--'))) ?? 'dist-demo',
);
const root = resolve(new URL('../../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const shotsDir = flag('shots');
const docsDir = flag('docs');
if (shotsDir) mkdirSync(shotsDir, { recursive: true });
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', { paths: ['/pw', root] }));

/* ---- server: the site at “/” and a copy at “/sub/”, with the _headers headers as Netlify would set them ---- */
const work = mkdtempSync(join(tmpdir(), 'gw-pwa-e2e-'));
const dirs = { root: join(work, 'root'), sub: join(work, 'sub') };
cpSync(site, dirs.root, { recursive: true });
cpSync(site, dirs.sub, { recursive: true });
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.enc': 'text/plain',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};
const headerBlocks = (() => {
  const f = join(site, '_headers');
  if (!existsSync(f)) return [];
  const out = [];
  let cur = null;
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    if (!line.startsWith(' ')) {
      cur = { path: line.trim(), h: {} };
      out.push(cur);
    } else if (cur) {
      const i = line.indexOf(':');
      cur.h[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  return out;
})();
const headersFor = (rel) =>
  Object.assign(
    {},
    ...headerBlocks
      .filter(
        (b) =>
          b.path === '/*' ||
          b.path === `/${rel}` ||
          (b.path.endsWith('/*') && `/${rel}`.startsWith(b.path.slice(0, -1))),
      )
      .map((b) => b.h),
  );
const port = 8098;
const base = `http://localhost:${port}/`;
let server = null;
const hits = [];
function start() {
  return new Promise((ok) => {
    server = createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://x');
      hits.push(`${req.method} ${url.pathname}`);
      let p = decodeURIComponent(url.pathname);
      let dir = dirs.root;
      if (p === '/sub') {
        res.writeHead(301, { location: '/sub/' }).end();
        return;
      }
      if (p.startsWith('/sub/')) {
        dir = dirs.sub;
        p = p.slice('/sub'.length);
      }
      p = normalize(p).replace(/^(\.\.[/\\])+/, '');
      const rel = p.endsWith('/') ? `${p.slice(1)}index.html` : p.slice(1);
      try {
        const body = readFileSync(join(dir, rel));
        res
          .writeHead(200, { 'content-type': TYPES[extname(rel)] ?? 'application/octet-stream', ...headersFor(rel) })
          .end(body);
      } catch {
        res.writeHead(404).end('not found');
      }
    }).listen(port, ok);
  });
}
const stop = () =>
  new Promise((ok) => {
    server.closeAllConnections?.();
    server.close(() => ok());
  });
await start();

/* ---- helpers ---- */
const failures = [];
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok   ' : 'FAIL '} ${msg}`);
  if (!cond) failures.push(msg);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const problems = [];
let quiet = false;
const SPY = `(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push([e.violatedDirective, e.blockedURI, e.sourceFile, e.lineNumber].join(' '))); })()`;

async function open(o = {}, label = 'page') {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'allow', ...o });
  await ctx.addInitScript(SPY);
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error' && !quiet) problems.push(`${label}: console: ${m.text().slice(0, 200)}`);
  });
  page.on('pageerror', (e) => {
    if (!quiet) problems.push(`${label}: page error: ${e.message.slice(0, 200)}`);
  });
  return { ctx, page };
}
const csp = async (page, label) => {
  const v = await page.evaluate(() => window.__csp ?? []).catch(() => []);
  ok(v.length === 0, `${label}: no security policy violations${v.length ? ` (${v.join(' | ')})` : ''}`);
};
const cacheEntries = (page) =>
  page.evaluate(async () => {
    const out = [];
    for (const n of await caches.keys()) {
      const c = await caches.open(n);
      for (const r of await c.keys()) out.push([n, new URL(r.url).pathname]);
    }
    return out;
  });
const cacheNames = (page) => page.evaluate(() => caches.keys());
const ready = (page) =>
  page.evaluate(async () => {
    const r = await navigator.serviceWorker.ready;
    return r.scope;
  });
const demo = async (page, to = base) => {
  await page.goto(`${to}#/demo/person`);
  await page.waitForSelector('#home-h', { timeout: 15000 });
};
const SIGNOUT = 'button[aria-label="Sign out"], button[aria-label="Cerrar sesión"]';
const BIP = `(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = async () => { window.__prompted = (window.__prompted || 0) + 1; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); })()`;
const PRIVATE = /\/data\/(?!config\.json$)|\.enc$|\/data$/;

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const FIREFOX = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0';

async function toWebp(png) {
  const p = await (await browser.newContext()).newPage();
  const b64 = await p.evaluate(async (s) => {
    const img = new Image();
    img.src = `data:image/png;base64,${s}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/webp', 0.92).split(',')[1];
  }, png.toString('base64'));
  await p.context().close();
  return Buffer.from(b64, 'base64');
}
async function shot(page, name, o = {}) {
  const png = await page.screenshot(o);
  if (shotsDir) writeFileSync(join(shotsDir, `${name}.png`), png);
  return png;
}

/* =========================================================================================================== */
console.log(`site ${site} served at ${base} and ${base}sub/`);

/* ---- 1. manifest, service worker, offline ---- */
{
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
  quiet = true;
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
  quiet = false;
  await ctx.close();
}

/* ---- 2. personal data out of the cache, also after signing out ---- */
{
  const { ctx, page } = await open({}, 'data');
  await page.goto(base);
  await ready(page);
  await page.reload();
  const seen = [];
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

/* ---- 3. new version ---- */
{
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

/* ---- 4. install invitation ---- */
async function cover(o, scheme = 'light', locale = 'es-ES') {
  const r = await open({ colorScheme: scheme, locale, ...o }, 'install');
  await demo(r.page);
  return r;
}
{
  // Chromium: browser prompt, card after the first interaction, install.
  const { ctx, page } = await cover({}, 'light', 'es-ES');
  await page.evaluate(BIP);
  ok(
    await page.isVisible('[data-action="install-entry"]'),
    'with the browser prompt “Instalar app” appears in the top bar',
  );
  ok(!(await page.isVisible('[data-region="install-card"]')), 'the card does not appear before touching the page');
  await page.keyboard.press('Shift');
  await sleep(1700);
  ok(await page.isVisible('[data-region="install-card"]'), 'after the first interaction the card appears on the home');
  const txt = await page.textContent('[data-region="install-card"]');
  ok(
    /Instala git-wrapped demo y ábrelo como una app/.test(txt ?? ''),
    `text of the card: “${(txt ?? '').slice(0, 70)}…”`,
  );
  await shot(page, 'card-1280-light-es');
  await page.keyboard.press('Escape');
  await sleep(300);
  ok(!(await page.isVisible('[data-region="install-card"]')), 'Escape dismisses the card (“Ahora no”)');
  ok(
    await page.evaluate(() => {
      const n = JSON.parse(localStorage.getItem('git-wrapped:install') || '{}');
      return n.until > Date.now() + 6 * 86400000 && n.never === false;
    }),
    'the dismissal is remembered for some days in localStorage',
  );
  ok(await page.isVisible('[data-action="install-entry"]'), 'the fixed entry is still there after dismissing');
  await page.reload();
  await page.waitForSelector('#home-h');
  await page.evaluate(BIP);
  await page.keyboard.press('Shift');
  await sleep(1700);
  ok(!(await page.isVisible('[data-region="install-card"]')), 'after reloading, the dismissed card does not come back');
  // The button of the entry installs with the browser prompt.
  await page.click('[data-action="install-entry"]');
  await sleep(300);
  ok(await page.evaluate(() => window.__prompted === 1), 'the “Instalar app” button opens the browser install prompt');
  ok(!(await page.isVisible('[data-action="install-entry"]')), 'after installing, the entry disappears');
  await ctx.close();
}
{
  // “Do not show again”, appinstalled and already installed.
  const { ctx, page } = await cover({}, 'light', 'en-US');
  await page.evaluate(BIP);
  await page.keyboard.press('Shift');
  await sleep(1700);
  await page.click('[data-action="never"]');
  await sleep(200);
  ok(
    await page.evaluate(() => JSON.parse(localStorage.getItem('git-wrapped:install')).never === true),
    '“Don’t show this again” is stored',
  );
  await page.reload();
  await page.waitForSelector('#home-h');
  await page.evaluate(BIP);
  await page.keyboard.press('Shift');
  await sleep(1700);
  ok(
    !(await page.isVisible('[data-region="install-card"]')) && (await page.isVisible('[data-action="install-entry"]')),
    'after “do not show again” there is no card, but the entry stays',
  );
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  await sleep(200);
  ok(!(await page.isVisible('[data-action="install-entry"]')), 'appinstalled hides the entry');
  await ctx.close();
}
{
  const { ctx, page } = await open({ locale: 'en-US' }, 'standalone');
  await page.addInitScript(() => {
    const mm = window.matchMedia.bind(window);
    window.matchMedia = (q) =>
      /display-mode:\s*standalone/.test(q)
        ? {
            matches: true,
            media: q,
            addEventListener() {},
            removeEventListener() {},
            addListener() {},
            removeListener() {},
            onchange: null,
            dispatchEvent: () => false,
          }
        : mm(q);
  });
  await demo(page);
  await page.evaluate(BIP);
  await page.keyboard.press('Shift');
  await sleep(1700);
  ok(
    !(await page.isVisible('[data-region="install-card"]')) && !(await page.isVisible('[data-action="install-entry"]')),
    'already installed (display-mode: standalone) nothing is offered',
  );
  await ctx.close();
}
{
  // Do not disturb on sign-in or inside the story, nor with the version notice in the story.
  const { ctx, page } = await open({ locale: 'es-ES' }, 'routes');
  await page.goto(base);
  await page.waitForSelector('#app *');
  await page.evaluate(BIP);
  await page.keyboard.press('Shift');
  await sleep(1700);
  ok(!(await page.isVisible('[data-region="install-card"]')), 'the card does not appear on sign-in');
  await demo(page);
  await page.evaluate(BIP);
  await page.keyboard.press('Shift');
  await sleep(1700);
  ok(await page.isVisible('[data-region="install-card"]'), 'it does on the home');
  await page.evaluate(() => {
    location.hash = '#/wrapped';
  });
  await sleep(800);
  ok(!(await page.isVisible('[data-region="install-card"]')), 'it disappears inside the story');
  await page.evaluate(() => {
    location.hash = '#/journey';
  });
  await sleep(600);
  ok(!(await page.isVisible('[data-region="install-card"]')), 'nor on the journey');
  await ctx.close();
}
{
  // iOS and Firefox.
  const { ctx, page } = await cover(
    { userAgent: IPHONE, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    'light',
    'es-ES',
  );
  ok(
    await page.isVisible('[data-action="install-entry"]'),
    'iOS: the “Instalar app” entry is available without a browser prompt',
  );
  await page.keyboard.press('Shift');
  await page.touchscreen.tap(200, 500);
  await sleep(1700);
  ok(await page.isVisible('[data-region="install-card"] [data-action="how"]'), 'iOS: the card offers “Cómo instalar”');
  await page.click('[data-action="how"]');
  await page.waitForSelector('[data-region="install-sheet"]');
  const steps = await page.$$eval('.pwa-step', (n) => n.length);
  const arts = await page.$$eval('.pwa-step svg.pwa-art', (n) => n.length);
  ok(steps === 3 && arts === 3, `iOS: the sheet explains three illustrated steps (${steps}/${arts})`);
  ok(
    await page.evaluate(() => document.activeElement?.getAttribute('data-action') === 'close'),
    'iOS: focus moves into the sheet',
  );
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  ok(
    await page.evaluate(() => !!document.activeElement?.closest('[data-region="install-sheet"]')),
    'iOS: focus does not leave the sheet with Tab',
  );
  await shot(page, 'ios-sheet-390-light-es');
  await page.keyboard.press('Escape');
  await sleep(200);
  ok(!(await page.isVisible('[data-region="install-sheet"]')), 'iOS: Escape closes the sheet');
  await ctx.close();
}
{
  const { ctx, page } = await cover({ userAgent: FIREFOX }, 'light', 'en-US');
  await page.click('[data-action="install-entry"]');
  await page.waitForSelector('[data-region="install-sheet"]');
  const t = await page.textContent('[data-region="install-sheet"]');
  ok(/Firefox on a computer does not install web apps/.test(t ?? ''), 'desktop Firefox: says it cannot be installed');
  await page.keyboard.press('Shift');
  await sleep(1700);
  await page.keyboard.press('Escape');
  await sleep(200);
  ok(!(await page.isVisible('[data-region="install-card"]')), 'desktop Firefox: the card never invites');
  await ctx.close();
}

/* ---- 5. screenshots of the card and the iOS sheet: 1440, 420, 360, light and dark ---- */
for (const scheme of ['light', 'dark'])
  for (const w of [1440, 420, 360]) {
    const mobile = w < 800;
    const vp = { width: w, height: mobile ? 800 : 900 };
    const a = await cover({ viewport: vp, hasTouch: mobile, isMobile: mobile }, scheme, 'es-ES');
    await a.page.evaluate(BIP);
    await a.page.keyboard.press('Shift');
    await sleep(1700);
    ok(await a.page.isVisible('[data-region="install-card"]'), `card at ${w}px in ${scheme}`);
    const over = await a.page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    ok(!over, `card at ${w}px in ${scheme}: no horizontal scroll`);
    await shot(a.page, `card-${w}-${scheme}`);
    await a.ctx.close();
    const b = await cover({ viewport: vp, userAgent: IPHONE, hasTouch: mobile, isMobile: mobile }, scheme, 'es-ES');
    await b.page.click('[data-action="install-entry"]');
    await b.page.waitForSelector('[data-region="install-sheet"]');
    await sleep(500);
    const fits = await b.page.evaluate(() => {
      const r = document.querySelector('.pwa-sheet').getBoundingClientRect();
      return r.right <= innerWidth + 0.5 && r.left >= -0.5;
    });
    ok(fits, `iOS sheet at ${w}px in ${scheme}: fits the width`);
    await shot(b.page, `ios-sheet-${w}-${scheme}`);
    await b.ctx.close();
  }

/* ---- 6. colour of the bar and layout of the installed app ---- */
for (const scheme of ['light', 'dark']) {
  const { ctx, page } = await open({ colorScheme: scheme }, 'color');
  await demo(page);
  await sleep(300);
  const r = await page.evaluate(() => ({
    metas: [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => [m.content, m.media]),
    card: getComputedStyle(document.documentElement).getPropertyValue('--bs-card-bg').trim(),
  }));
  ok(
    r.metas.length === 1 && r.metas[0][0] === r.card && !r.metas[0][1],
    `theme-color in ${scheme} follows the theme: ${JSON.stringify(r.metas)} (card ${r.card})`,
  );
  if (scheme === 'light') {
    await page.emulateMedia({ colorScheme: 'dark' });
    await sleep(400);
    const c = await page.evaluate(() => document.querySelector('meta[name="theme-color"]').content);
    ok(c !== r.card && /^#/.test(c), `when the system turns dark, theme-color changes (${c})`);
  }
  await ctx.close();
}
{
  const { ctx, page } = await open({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true }, 'story');
  await demo(page);
  await page.evaluate(() => {
    location.hash = '#/wrapped';
  });
  await sleep(1200);
  const c = await page.evaluate(() => document.querySelector('meta[name="theme-color"]').content);
  ok(c === '#10121c', `inside the story on a phone the bar takes the colour of the story (${c})`);
  await ctx.close();
}
{
  // Installed desktop window: real width. Chromium does not let display-mode be emulated, so the style sheet is checked to
  // carry the rules, and their content is applied (with the condition replaced by “all”) to see their effect.
  const assets = readdirSync(join(dirs.root, 'assets'))
    .filter((f) => f.endsWith('.css'))
    .map((f) => readFileSync(join(dirs.root, 'assets', f), 'utf8'))
    .join('\n');
  ok(
    /@media[^{]*\(display-mode:\s*standalone\)[^{]*\{/.test(assets) && /overscroll-behavior-y:\s*none/.test(assets),
    'the style sheet carries the rules of the installed window (display-mode: standalone)',
  );
  const { ctx, page } = await open({ viewport: { width: 1600, height: 900 }, bypassCSP: true }, 'desktop');
  await demo(page);
  await sleep(300);
  const before = await page.evaluate(() => getComputedStyle(document.querySelector('.container')).maxWidth);
  const rules = [
    ...assets.matchAll(
      /@media\s*\(display-mode:\s*standalone\)\s*and\s*\(min-width:\s*1200px\)[^{]*\{([^{}]*\{[^{}]*\})\}/g,
    ),
  ]
    .map((m) => m[1])
    .join('\n');
  ok(rules.includes('.container'), 'rule of the width of the installed window found in the style sheet');
  await page.addStyleTag({ content: rules });
  const after = await page.evaluate(() => getComputedStyle(document.querySelector('.container')).maxWidth);
  ok(
    before === '1120px' && after === 'min(1536px, 100%)',
    `in the installed desktop window the content goes from ${before} to ${after}`,
  );
  await shot(page, 'standalone-1600');
  await ctx.close();
}
{
  // Back navigation with hash routes and shortcuts of the manifest.
  const { ctx, page } = await open({}, 'hash-routes');
  await demo(page);
  await page.evaluate(() => {
    location.hash = '#/journey';
  });
  await sleep(600);
  await page.goBack();
  await sleep(500);
  ok(
    (await page.evaluate(() => location.hash)) === '#/home' && (await page.isVisible('#home-h')),
    'back from the journey returns to the home',
  );
  const m = JSON.parse(readFileSync(join(dirs.root, 'manifest.webmanifest'), 'utf8'));
  for (const s of m.shortcuts) {
    await page.goto(new URL(s.url, base).href);
    await sleep(900);
    const hash = await page.evaluate(() => location.hash);
    ok(hash === s.url.replace('./', ''), `the shortcut “${s.name}” opens ${hash} signed in`);
  }
  await ctx.close();
}

/* ---- 7. a second site under /sub/ ---- */
{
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
  quiet = true;
  await stop();
  await page.goto(`${base}sub/`);
  await page.waitForSelector('#app *', { timeout: 15000 });
  ok((await page.title()) === 'git-wrapped demo', 'under /sub/ the demo opens offline');
  // what the page asked for while there was no server fails before there is one again, not after
  await page.waitForLoadState('networkidle');
  await start();
  quiet = false;
  await csp(page, 'sub');
  await ctx.close();
}

/* ---- 8. screenshots for the documentation (WebP) ---- */
if (docsDir) {
  for (const lang of ['en', 'es']) {
    const out = join(docsDir, lang);
    mkdirSync(out, { recursive: true });
    const locale = lang === 'es' ? 'es-ES' : 'en-US';
    const a = await cover({ viewport: { width: 1280, height: 760 } }, 'light', locale);
    await a.page.evaluate(BIP);
    await a.page.keyboard.press('Shift');
    await sleep(1700);
    writeFileSync(join(out, 'install-card.webp'), await toWebp(await a.page.screenshot()));
    await a.page.keyboard.press('Escape');
    writeFileSync(join(out, 'install-entry.webp'), await toWebp(await a.page.locator('.topbar').screenshot()));
    await a.ctx.close();
    const b = await cover(
      { viewport: { width: 420, height: 860 }, userAgent: IPHONE, hasTouch: true, isMobile: true },
      'light',
      locale,
    );
    await b.page.click('[data-action="install-entry"]');
    await b.page.waitForSelector('[data-region="install-sheet"]');
    await sleep(500);
    writeFileSync(join(out, 'install-ios.webp'), await toWebp(await b.page.screenshot()));
    await b.ctx.close();
    const f = await cover({ userAgent: FIREFOX, viewport: { width: 1280, height: 760 } }, 'light', locale);
    await f.page.click('[data-action="install-entry"]');
    await f.page.waitForSelector('[data-region="install-sheet"]');
    await sleep(500);
    writeFileSync(join(out, 'install-firefox.webp'), await toWebp(await f.page.screenshot()));
    await f.ctx.close();
  }
  console.log(`documentation screenshots in ${docsDir}`);
}

await browser.close();
await stop();
ok(
  problems.length === 0,
  `no console or page errors in the whole test${problems.length ? `:\n  - ${[...new Set(problems)].join('\n  - ')}` : ''}`,
);
if (failures.length) {
  console.error(`\n${failures.length} checks fail:\n-  ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log('\nthe web as an app works end to end');
