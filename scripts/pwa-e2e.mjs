#!/usr/bin/env node
// Prueba de extremo a extremo de la web como app, en un Chromium real y con la política de seguridad real del sitio:
//   manifiesto válido y enlazado, service worker que controla la página, esqueleto sin conexión, nada personal en Cache Storage
//   (también tras cerrar sesión), aviso y aplicación de una versión nueva, invitación a instalar (Chromium, iOS, Firefox, ya instalada),
//   la demostración Team bajo /team/, color de la barra, atrás con rutas hash y ausencia de errores de consola o de violaciones de la política.
// No entra en la integración continua (necesita un navegador). Se ejecuta en Docker con la imagen de Playwright, sobre el sitio ya construido:
//
//   docker run --rm -v "<repo>:/w" -v wrapped-pw:/pw -v "<carpeta de capturas>:/shots" -w /w \
//     mcr.microsoft.com/playwright:v1.49.0-noble node scripts/pwa-e2e.mjs [carpeta-del-sitio=dist-demo] [--shots /shots] [--docs /docs/_assets]
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const site = resolve(args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--'))) ?? 'dist-demo');
const root = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const shotsDir = flag('shots'); const docsDir = flag('docs');
if (shotsDir) mkdirSync(shotsDir, { recursive: true });
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', { paths: ['/pw', root] }));

/* ---- servidor: el sitio en «/» y una copia en «/team/», con las cabeceras de _headers como las pondría Netlify ---- */
const work = mkdtempSync(join(tmpdir(), 'gw-pwa-e2e-'));
const dirs = { root: join(work, 'root'), team: join(work, 'team') };
cpSync(site, dirs.root, { recursive: true }); cpSync(site, dirs.team, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.enc': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const headerBlocks = (() => {
  const f = join(site, '_headers'); if (!existsSync(f)) return [];
  const out = []; let cur = null;
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    if (!line.startsWith(' ')) { cur = { path: line.trim(), h: {} }; out.push(cur); } else if (cur) { const i = line.indexOf(':'); cur.h[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
  }
  return out;
})();
const headersFor = (rel) => Object.assign({}, ...headerBlocks.filter((b) => b.path === '/*' || b.path === `/${rel}` || (b.path.endsWith('/*') && `/${rel}`.startsWith(b.path.slice(0, -1)))).map((b) => b.h));
const port = 8098; const base = `http://localhost:${port}/`;
let server = null;
const hits = [];
function start() {
  return new Promise((ok) => {
    server = createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://x');
      hits.push(`${req.method} ${url.pathname}`);
      let p = decodeURIComponent(url.pathname); let dir = dirs.root;
      if (p === '/team') { res.writeHead(301, { location: '/team/' }).end(); return; }
      if (p.startsWith('/team/')) { dir = dirs.team; p = p.slice('/team'.length); }
      p = normalize(p).replace(/^(\.\.[/\\])+/, '');
      const rel = p.endsWith('/') ? `${p.slice(1)}index.html` : p.slice(1);
      try {
        const body = readFileSync(join(dir, rel));
        res.writeHead(200, { 'content-type': TYPES[extname(rel)] ?? 'application/octet-stream', ...headersFor(rel) }).end(body);
      } catch { res.writeHead(404).end('not found'); }
    }).listen(port, ok);
  });
}
const stop = () => new Promise((ok) => { server.closeAllConnections?.(); server.close(() => ok()); });
await start();

/* ---- utilidades ---- */
const failures = []; const ok = (cond, msg) => { console.log(`${cond ? 'ok   ' : 'FALLA'} ${msg}`); if (!cond) failures.push(msg); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const problems = [];
let quiet = false;
const SPY = `(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push([e.violatedDirective, e.blockedURI, e.sourceFile, e.lineNumber].join(' '))); })()`;

async function open(o = {}, label = 'page') {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'allow', ...o });
  await ctx.addInitScript(SPY);
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && !quiet) problems.push(`${label}: consola: ${m.text().slice(0, 200)}`); });
  page.on('pageerror', (e) => { if (!quiet) problems.push(`${label}: error de página: ${e.message.slice(0, 200)}`); });
  return { ctx, page };
}
const csp = async (page, label) => { const v = await page.evaluate(() => window.__csp ?? []).catch(() => []); ok(v.length === 0, `${label}: sin violaciones de la política de seguridad${v.length ? ` (${v.join(' | ')})` : ''}`); };
const cacheEntries = (page) => page.evaluate(async () => { const out = []; for (const n of await caches.keys()) { const c = await caches.open(n); for (const r of await c.keys()) out.push([n, new URL(r.url).pathname]); } return out; });
const cacheNames = (page) => page.evaluate(() => caches.keys());
const ready = (page) => page.evaluate(async () => { const r = await navigator.serviceWorker.ready; return r.scope; });
const demo = async (page, to = base) => { await page.goto(`${to}#/demo/person`); await page.waitForSelector('#home-h', { timeout: 15000 }); };
const SIGNOUT = 'button[aria-label="Sign out"], button[aria-label="Cerrar sesión"]';
const BIP = `(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = async () => { window.__prompted = (window.__prompted || 0) + 1; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); })()`;
const PRIVATE = /\/data\/(?!config\.json$)|\.enc$|\/data$/;

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const FIREFOX = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0';

async function toWebp(png) {
  const p = await (await browser.newContext()).newPage();
  const b64 = await p.evaluate(async (s) => { const img = new Image(); img.src = `data:image/png;base64,${s}`; await img.decode(); const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); return c.toDataURL('image/webp', 0.92).split(',')[1]; }, png.toString('base64'));
  await p.context().close();
  return Buffer.from(b64, 'base64');
}
async function shot(page, name, o = {}) {
  const png = await page.screenshot(o);
  if (shotsDir) writeFileSync(join(shotsDir, `${name}.png`), png);
  return png;
}

/* =========================================================================================================== */
console.log(`sitio ${site} servido en ${base} y ${base}team/`);

/* ---- 1. manifiesto, service worker, sin conexión ---- */
{
  const { ctx, page } = await open({}, 'principal');
  await page.goto(base); await page.waitForSelector('#app *', { timeout: 15000 });
  const link = await page.$eval('link[rel="manifest"]', (l) => l.getAttribute('href'));
  ok(link === './manifest.webmanifest', `el HTML enlaza el manifiesto con ruta relativa (${link})`);
  const cdp = await ctx.newCDPSession(page);
  const m = await cdp.send('Page.getAppManifest');
  ok(m.errors.length === 0, `Chromium acepta el manifiesto sin errores${m.errors.length ? `: ${JSON.stringify(m.errors)}` : ''}`);
  const data = JSON.parse(m.data);
  ok(m.url === `${base}manifest.webmanifest`, `el manifiesto se sirve desde ${m.url}`);
  ok(data.start_url === './' && data.scope === './' && data.display === 'standalone', 'start_url, scope y display como se espera');
  const inst = await cdp.send('Page.getInstallabilityErrors');
  ok(inst.installabilityErrors.length === 0, `Chromium no ve obstáculos para instalar${inst.installabilityErrors.length ? `: ${JSON.stringify(inst.installabilityErrors)}` : ''}`);
  for (const s of data.shortcuts) { const r = await page.request.get(new URL(s.url, base).href); ok(r.ok(), `el atajo «${s.name}» (${s.url}) resuelve dentro del sitio`); }
  for (const i of data.icons) { const r = await page.request.get(new URL(i.src, base).href); ok(r.ok(), `el icono ${i.src} existe`); }

  const scope = await ready(page);
  ok(scope === base, `el service worker se registra con el alcance ${scope}`);
  await page.evaluate(() => { window.__marker = 1; });
  await sleep(1500);
  ok(await page.evaluate(() => window.__marker === 1), 'la primera instalación no recarga la página por sorpresa');
  await page.reload(); await page.waitForSelector('#app *');
  ok(await page.evaluate(() => !!navigator.serviceWorker.controller), 'tras recargar, el worker controla la página');
  const names = await cacheNames(page);
  ok(names.length === 1 && /^gw-[0-9a-z]+-[0-9a-f]{12}$/.test(names[0]), `una sola caché con versión: ${names.join(', ')}`);
  const entries = (await cacheEntries(page)).map((e) => e[1]);
  ok(entries.includes('/index.html') && entries.includes('/offline.html') && entries.some((e) => e.startsWith('/assets/') && e.endsWith('.js')), `el esqueleto está guardado (${entries.length} archivos)`);
  ok(!entries.some((e) => PRIVATE.test(e)), 'ningún archivo de datos en la caché del esqueleto');
  await csp(page, 'inicio');

  // Sin conexión: se detiene el servidor de verdad (el navegador no puede llegar a nada) y la página sigue abriéndose.
  quiet = true;
  await stop();
  await page.reload(); await page.waitForSelector('#app *', { timeout: 15000 });
  const title = await page.title();
  ok(title === 'git-wrapped demo', `sin conexión la página arranca y la configuración sale de la caché (título «${title}»)`);
  await ctx.setOffline(true); await sleep(300); // el navegador avisa de que no hay red
  ok(await page.isVisible('.pwa-offline'), 'sin conexión se avisa con calma');
  await shot(page, 'offline-login');
  await ctx.setOffline(false);
  // Si la caché se hubiera perdido, la página de «sin conexión» amable ocupa su lugar.
  await page.evaluate(async () => { for (const n of await caches.keys()) { const c = await caches.open(n); await c.delete(new Request(new URL('index.html', location.href).href)); } });
  await page.goto(`${base}?x=1`).catch(() => {});
  const off = await page.textContent('body');
  ok(/offline|Sin conexión/i.test(off ?? ''), 'sin esqueleto guardado, la ruta que necesita red muestra la página de «sin conexión»');
  ok(await page.evaluate(() => getComputedStyle(document.body).display === 'grid' && document.images[0].complete && document.images[0].naturalWidth > 0), 'la página de «sin conexión» sale con sus estilos y su icono desde la caché');
  await shot(page, 'offline-page');
  await start(); quiet = false;
  await ctx.close();
}

/* ---- 2. datos personales fuera de la caché, también tras cerrar sesión ---- */
{
  const { ctx, page } = await open({}, 'datos');
  await page.goto(base); await ready(page); await page.reload();
  const seen = []; page.on('response', (r) => seen.push(new URL(r.url()).pathname));
  await demo(page);
  await page.evaluate(() => { location.hash = '#/wrapped'; });
  await page.waitForSelector('.stage, [data-region], .player', { timeout: 15000 }).catch(() => {});
  await sleep(800);
  ok(seen.some((p) => p === '/data/people/demo.json'), 'el Wrapped de la persona se cargó de verdad (data/people/demo.json)');
  let entries = (await cacheEntries(page)).map((e) => e[1]);
  ok(!entries.some((p) => PRIVATE.test(p)), `tras ver un Wrapped, Cache Storage no guarda datos personales (${entries.length} archivos)`);
  ok(entries.includes('/data/config.json'), 'la configuración pública sí se guarda (red primero)');
  // Una respuesta cifrada o con credenciales tampoco entra: se pide un .enc y una petición con Authorization.
  writeFileSync(join(dirs.root, 'data/people/fake0123.enc'), 'cifrado-de-prueba');
  const got = await page.evaluate(async () => {
    const a = await fetch('./data/people/fake0123.enc'); const b = await fetch('./data/people/demo.json', { headers: { Authorization: 'Bearer xyz' } });
    const c = await fetch('./data/index.json');
    return [a.status, b.status, c.status];
  });
  ok(got.every((s) => s === 200), `se pidieron un .enc, una petición con Authorization y el índice (${got})`);
  entries = (await cacheEntries(page)).map((e) => e[1]);
  ok(!entries.some((p) => PRIVATE.test(p)), 'ni el .enc, ni la petición con Authorization, ni el índice se guardaron');
  // Cerrar sesión: tokens fuera de sessionStorage y, aunque algo privado se colara en la caché, se borra.
  await page.evaluate(async () => { const c = await caches.open((await caches.keys())[0]); await c.put(new URL('data/people/colado.json', location.href).href, new Response('{"x":1}')); });
  ok((await cacheEntries(page)).some((e) => /colado/.test(e[1])), 'se simula un dato privado colado en la caché');
  ok(await page.evaluate(() => Object.keys(sessionStorage).some((k) => k.startsWith('gw:session'))), 'hay una sesión en sessionStorage');
  await page.evaluate(() => { location.hash = '#/home'; }); await page.waitForSelector('#home-h');
  await page.click(SIGNOUT); await sleep(600);
  ok(await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('gw:')).length === 0), 'cerrar sesión deja sessionStorage sin claves gw:');
  entries = (await cacheEntries(page)).map((e) => e[1]);
  ok(!entries.some((p) => PRIVATE.test(p)), 'cerrar sesión deja Cache Storage sin datos privados');
  ok(entries.includes('/index.html'), 'el esqueleto se conserva tras cerrar sesión');
  // Atrás tras cerrar sesión no enseña nada privado.
  await page.goBack().catch(() => {}); await sleep(600);
  ok(!(await page.isVisible('#home-h')), 'atrás tras cerrar sesión no vuelve a enseñar la portada');
  await csp(page, 'datos');
  await ctx.close();
}

/* ---- 3. versión nueva ---- */
{
  const { ctx, page } = await open({}, 'versión');
  await page.goto(base); await ready(page); await page.reload();
  await demo(page);
  const before = await cacheNames(page);
  const swPath = join(dirs.root, 'sw.js');
  const src = readFileSync(swPath, 'utf8');
  writeFileSync(swPath, src.replace(/\\"version\\":\\"[\w.-]+\\"/, () => '\\"version\\":\\"nueva0000001\\"'));
  await page.evaluate(async () => { const r = await navigator.serviceWorker.ready; await r.update(); });
  await page.waitForSelector('[data-action="update"]', { timeout: 15000 });
  ok(true, 'aparece el aviso de versión nueva');
  ok((await cacheNames(page)).length === 2, 'mientras tanto conviven la caché vieja y la nueva (la página no cambia sola)');
  await shot(page, 'update-toast', { fullPage: false });
  await page.evaluate(() => { window.__marker = 1; });
  await sleep(500);
  ok(await page.evaluate(() => window.__marker === 1), 'no se recarga a la fuerza');
  await Promise.all([page.waitForEvent('load'), page.click('[data-action="update"]')]);
  await page.waitForSelector('#app *'); await sleep(500);
  const after = await cacheNames(page);
  ok(after.length === 1 && after[0].endsWith('-nueva0000001') && after[0] !== before[0], `tras actualizar solo queda la caché nueva (${after})`);
  ok(await page.evaluate(() => !!navigator.serviceWorker.controller), 'la versión nueva controla la página');
  await csp(page, 'versión');
  writeFileSync(swPath, src);
  await ctx.close();
}

/* ---- 4. invitación a instalar ---- */
async function cover(o, scheme = 'light', locale = 'es-ES') {
  const r = await open({ colorScheme: scheme, locale, ...o }, 'instalar');
  await demo(r.page); return r;
}
{
  // Chromium: aviso del navegador, tarjeta tras la primera interacción, instalar.
  const { ctx, page } = await cover({}, 'light', 'es-ES');
  await page.evaluate(BIP);
  ok(await page.isVisible('[data-action="install-entry"]'), 'con el aviso del navegador aparece «Instalar app» en la barra superior');
  ok(!(await page.isVisible('[data-region="install-card"]')), 'la tarjeta no aparece antes de tocar la página');
  await page.keyboard.press('Shift'); await sleep(1700);
  ok(await page.isVisible('[data-region="install-card"]'), 'tras la primera interacción aparece la tarjeta en la portada');
  const txt = await page.textContent('[data-region="install-card"]');
  ok(/Instala git-wrapped demo y ábrelo como una app/.test(txt ?? ''), `texto de la tarjeta: «${(txt ?? '').slice(0, 70)}…»`);
  await shot(page, 'card-1280-light-es');
  await page.keyboard.press('Escape'); await sleep(300);
  ok(!(await page.isVisible('[data-region="install-card"]')), 'Escape descarta la tarjeta («Ahora no»)');
  ok(await page.evaluate(() => { const n = JSON.parse(localStorage.getItem('git-wrapped:install') || '{}'); return n.until > Date.now() + 6 * 86400000 && n.never === false; }), 'el descarte se recuerda unos días en localStorage');
  ok(await page.isVisible('[data-action="install-entry"]'), 'la entrada fija sigue ahí tras descartar');
  await page.reload(); await page.waitForSelector('#home-h'); await page.evaluate(BIP); await page.keyboard.press('Shift'); await sleep(1700);
  ok(!(await page.isVisible('[data-region="install-card"]')), 'tras recargar, la tarjeta descartada no vuelve');
  // El botón de la entrada instala con el aviso del navegador.
  await page.click('[data-action="install-entry"]'); await sleep(300);
  ok(await page.evaluate(() => window.__prompted === 1), 'el botón «Instalar app» lanza el aviso de instalación del navegador');
  ok(!(await page.isVisible('[data-action="install-entry"]')), 'tras instalar, la entrada desaparece');
  await ctx.close();
}
{
  // «No volver a mostrar», appinstalled y ya instalada.
  const { ctx, page } = await cover({}, 'light', 'en-US');
  await page.evaluate(BIP); await page.keyboard.press('Shift'); await sleep(1700);
  await page.click('[data-action="never"]'); await sleep(200);
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem('git-wrapped:install')).never === true), '«Don’t show this again» queda guardado');
  await page.reload(); await page.waitForSelector('#home-h'); await page.evaluate(BIP); await page.keyboard.press('Shift'); await sleep(1700);
  ok(!(await page.isVisible('[data-region="install-card"]')) && (await page.isVisible('[data-action="install-entry"]')), 'tras «no volver a mostrar» no hay tarjeta, pero la entrada sigue');
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled'))); await sleep(200);
  ok(!(await page.isVisible('[data-action="install-entry"]')), 'appinstalled oculta la entrada');
  await ctx.close();
}
{
  const { ctx, page } = await open({ locale: 'en-US' }, 'standalone');
  await page.addInitScript(() => { const mm = window.matchMedia.bind(window); window.matchMedia = (q) => (/display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false } : mm(q)); });
  await demo(page); await page.evaluate(BIP); await page.keyboard.press('Shift'); await sleep(1700);
  ok(!(await page.isVisible('[data-region="install-card"]')) && !(await page.isVisible('[data-action="install-entry"]')), 'ya instalada (display-mode: standalone) no se ofrece nada');
  await ctx.close();
}
{
  // No molestar en el acceso, ni dentro de la historia, ni el aviso de versión en la historia.
  const { ctx, page } = await open({ locale: 'es-ES' }, 'rutas');
  await page.goto(base); await page.waitForSelector('#app *'); await page.evaluate(BIP); await page.keyboard.press('Shift'); await sleep(1700);
  ok(!(await page.isVisible('[data-region="install-card"]')), 'en el acceso (login) no aparece la tarjeta');
  await demo(page); await page.evaluate(BIP); await page.keyboard.press('Shift'); await sleep(1700);
  ok(await page.isVisible('[data-region="install-card"]'), 'en la portada sí');
  await page.evaluate(() => { location.hash = '#/wrapped'; }); await sleep(800);
  ok(!(await page.isVisible('[data-region="install-card"]')), 'dentro de la historia desaparece');
  await page.evaluate(() => { location.hash = '#/journey'; }); await sleep(600);
  ok(!(await page.isVisible('[data-region="install-card"]')), 'en la trayectoria tampoco');
  await ctx.close();
}
{
  // iOS y Firefox.
  const { ctx, page } = await cover({ userAgent: IPHONE, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, 'light', 'es-ES');
  ok(await page.isVisible('[data-action="install-entry"]'), 'iOS: la entrada «Instalar app» está disponible sin aviso del navegador');
  await page.keyboard.press('Shift'); await page.touchscreen.tap(200, 500); await sleep(1700);
  ok(await page.isVisible('[data-region="install-card"] [data-action="how"]'), 'iOS: la tarjeta ofrece «Cómo instalar»');
  await page.click('[data-action="how"]');
  await page.waitForSelector('[data-region="install-sheet"]');
  const steps = await page.$$eval('.pwa-step', (n) => n.length); const arts = await page.$$eval('.pwa-step svg.pwa-art', (n) => n.length);
  ok(steps === 3 && arts === 3, `iOS: la hoja explica tres pasos con ilustración (${steps}/${arts})`);
  ok(await page.evaluate(() => document.activeElement?.getAttribute('data-action') === 'close'), 'iOS: el foco entra en la hoja');
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  ok(await page.evaluate(() => !!document.activeElement?.closest('[data-region="install-sheet"]')), 'iOS: el foco no sale de la hoja con Tab');
  await shot(page, 'ios-sheet-390-light-es');
  await page.keyboard.press('Escape'); await sleep(200);
  ok(!(await page.isVisible('[data-region="install-sheet"]')), 'iOS: Escape cierra la hoja');
  await ctx.close();
}
{
  const { ctx, page } = await cover({ userAgent: FIREFOX }, 'light', 'en-US');
  await page.click('[data-action="install-entry"]'); await page.waitForSelector('[data-region="install-sheet"]');
  const t = await page.textContent('[data-region="install-sheet"]');
  ok(/Firefox on a computer does not install web apps/.test(t ?? ''), 'Firefox de escritorio: mensaje de que no se puede instalar');
  await page.keyboard.press('Shift'); await sleep(1700); await page.keyboard.press('Escape'); await sleep(200);
  ok(!(await page.isVisible('[data-region="install-card"]')), 'Firefox de escritorio: la tarjeta nunca invita');
  await ctx.close();
}

/* ---- 5. capturas de la tarjeta y de la hoja de iOS: 1440, 420, 360, claro y oscuro ---- */
for (const scheme of ['light', 'dark']) for (const w of [1440, 420, 360]) {
  const mobile = w < 800;
  const vp = { width: w, height: mobile ? 800 : 900 };
  const a = await cover({ viewport: vp, hasTouch: mobile, isMobile: mobile }, scheme, 'es-ES');
  await a.page.evaluate(BIP); await a.page.keyboard.press('Shift'); await sleep(1700);
  ok(await a.page.isVisible('[data-region="install-card"]'), `tarjeta a ${w}px en ${scheme}`);
  const over = await a.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  ok(!over, `tarjeta a ${w}px en ${scheme}: sin desplazamiento horizontal`);
  await shot(a.page, `card-${w}-${scheme}`);
  await a.ctx.close();
  const b = await cover({ viewport: vp, userAgent: IPHONE, hasTouch: mobile, isMobile: mobile }, scheme, 'es-ES');
  await b.page.click('[data-action="install-entry"]'); await b.page.waitForSelector('[data-region="install-sheet"]'); await sleep(500);
  const fits = await b.page.evaluate(() => { const r = document.querySelector('.pwa-sheet').getBoundingClientRect(); return r.right <= innerWidth + 0.5 && r.left >= -0.5; });
  ok(fits, `hoja de iOS a ${w}px en ${scheme}: cabe en el ancho`);
  await shot(b.page, `ios-sheet-${w}-${scheme}`);
  await b.ctx.close();
}

/* ---- 6. color de la barra y diseño de la app instalada ---- */
for (const scheme of ['light', 'dark']) {
  const { ctx, page } = await open({ colorScheme: scheme }, 'color');
  await demo(page); await sleep(300);
  const r = await page.evaluate(() => ({ metas: [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => [m.content, m.media]), card: getComputedStyle(document.documentElement).getPropertyValue('--bs-card-bg').trim() }));
  ok(r.metas.length === 1 && r.metas[0][0] === r.card && !r.metas[0][1], `theme-color en ${scheme} sigue al tema: ${JSON.stringify(r.metas)} (tarjeta ${r.card})`);
  if (scheme === 'light') {
    await page.emulateMedia({ colorScheme: 'dark' }); await sleep(400);
    const c = await page.evaluate(() => document.querySelector('meta[name="theme-color"]').content);
    ok(c !== r.card && /^#/.test(c), `al cambiar el sistema a oscuro, theme-color cambia (${c})`);
  }
  await ctx.close();
}
{
  const { ctx, page } = await open({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true }, 'historia');
  await demo(page); await page.evaluate(() => { location.hash = '#/wrapped'; }); await sleep(1200);
  const c = await page.evaluate(() => document.querySelector('meta[name="theme-color"]').content);
  ok(c === '#10121c', `dentro de la historia en el móvil la barra toma el color de la historia (${c})`);
  await ctx.close();
}
{
  // Ventana de escritorio instalada: ancho real. Chromium no deja emular display-mode, así que se comprueba que la hoja de estilos
  // lleva las reglas y se aplica su contenido (con la condición cambiada por «all») para ver su efecto.
  const assets = readdirSync(join(dirs.root, 'assets')).filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(dirs.root, 'assets', f), 'utf8')).join('\n');
  ok(/@media[^{]*\(display-mode:\s*standalone\)[^{]*\{/.test(assets) && /overscroll-behavior-y:\s*none/.test(assets), 'la hoja de estilos lleva las reglas de la ventana instalada (display-mode: standalone)');
  const { ctx, page } = await open({ viewport: { width: 1600, height: 900 }, bypassCSP: true }, 'escritorio');
  await demo(page); await sleep(300);
  const before = await page.evaluate(() => getComputedStyle(document.querySelector('.container')).maxWidth);
  const rules = [...assets.matchAll(/@media\s*\(display-mode:\s*standalone\)\s*and\s*\(min-width:\s*1200px\)[^{]*\{([^{}]*\{[^{}]*\})\}/g)].map((m) => m[1]).join('\n');
  ok(rules.includes('.container'), 'regla del ancho de la ventana instalada encontrada en la hoja de estilos');
  await page.addStyleTag({ content: rules });
  const after = await page.evaluate(() => getComputedStyle(document.querySelector('.container')).maxWidth);
  ok(before === '1120px' && after === 'min(1536px, 100%)', `en la ventana instalada de escritorio el contenido pasa de ${before} a ${after}`);
  await shot(page, 'standalone-1600');
  await ctx.close();
}
{
  // Navegación atrás con rutas hash y atajos del manifiesto.
  const { ctx, page } = await open({}, 'rutas-hash');
  await demo(page);
  await page.evaluate(() => { location.hash = '#/journey'; }); await sleep(600);
  await page.goBack(); await sleep(500);
  ok(await page.evaluate(() => location.hash) === '#/home' && await page.isVisible('#home-h'), 'atrás desde la trayectoria vuelve a la portada');
  const m = JSON.parse(readFileSync(join(dirs.root, 'manifest.webmanifest'), 'utf8'));
  for (const s of m.shortcuts) {
    await page.goto(new URL(s.url, base).href); await sleep(900);
    const hash = await page.evaluate(() => location.hash);
    ok(hash === s.url.replace('./', ''), `el atajo «${s.name}» abre ${hash} con la sesión iniciada`);
  }
  await ctx.close();
}

/* ---- 7. la demostración Team bajo /team/ ---- */
{
  const { ctx, page } = await open({}, 'team');
  await page.goto(`${base}team/`); await page.waitForSelector('#app *');
  const scope = await ready(page);
  ok(scope === `${base}team/`, `bajo /team/ el worker tiene el alcance ${scope}`);
  const cdp = await ctx.newCDPSession(page);
  const m = await cdp.send('Page.getAppManifest');
  const data = JSON.parse(m.data);
  ok(m.url === `${base}team/manifest.webmanifest` && m.errors.length === 0, `manifiesto bajo /team/ (${m.url})`);
  ok(new URL(data.start_url, m.url).href === `${base}team/` && new URL(data.scope, m.url).href === `${base}team/`, 'start_url y scope se resuelven a /team/');
  ok(new URL(data.shortcuts[0].url, m.url).href === `${base}team/#/home`, 'los atajos quedan bajo /team/');
  await page.reload(); await demo(page, `${base}team/`);
  // Los dos sitios del mismo origen no se pisan las cachés.
  const other = await ctx.newPage();
  await other.goto(base); await ready(other); await other.reload(); await sleep(500);
  const both = await cacheNames(other);
  ok(both.length === 2 && both[0] !== both[1], `raíz y /team/ conviven en el mismo origen, cada uno con su caché (${both.join(', ')})`);
  await other.close();
  ok((await cacheNames(page)).length === 2, 'instalar el de la raíz no borra la caché de /team/');
  quiet = true; await stop();
  await page.goto(`${base}team/`); await page.waitForSelector('#app *', { timeout: 15000 });
  ok((await page.title()) === 'git-wrapped demo', 'bajo /team/ la demostración abre sin conexión');
  await start(); quiet = false;
  await csp(page, 'team');
  await ctx.close();
}

/* ---- 8. capturas para la documentación (WebP) ---- */
if (docsDir) {
  for (const lang of ['en', 'es']) {
    const out = join(docsDir, lang); mkdirSync(out, { recursive: true });
    const locale = lang === 'es' ? 'es-ES' : 'en-US';
    const a = await cover({ viewport: { width: 1280, height: 760 } }, 'light', locale);
    await a.page.evaluate(BIP); await a.page.keyboard.press('Shift'); await sleep(1700);
    writeFileSync(join(out, 'install-card.webp'), await toWebp(await a.page.screenshot()));
    await a.page.keyboard.press('Escape');
    writeFileSync(join(out, 'install-entry.webp'), await toWebp(await a.page.locator('.topbar').screenshot()));
    await a.ctx.close();
    const b = await cover({ viewport: { width: 420, height: 860 }, userAgent: IPHONE, hasTouch: true, isMobile: true }, 'light', locale);
    await b.page.click('[data-action="install-entry"]'); await b.page.waitForSelector('[data-region="install-sheet"]'); await sleep(500);
    writeFileSync(join(out, 'install-ios.webp'), await toWebp(await b.page.screenshot()));
    await b.ctx.close();
    const f = await cover({ userAgent: FIREFOX, viewport: { width: 1280, height: 760 } }, 'light', locale);
    await f.page.click('[data-action="install-entry"]'); await f.page.waitForSelector('[data-region="install-sheet"]'); await sleep(500);
    writeFileSync(join(out, 'install-firefox.webp'), await toWebp(await f.page.screenshot()));
    await f.ctx.close();
  }
  console.log(`capturas de la documentación en ${docsDir}`);
}

await browser.close(); await stop();
ok(problems.length === 0, `sin errores de consola ni de página en toda la prueba${problems.length ? `:\n  - ${[...new Set(problems)].join('\n  - ')}` : ''}`);
if (failures.length) { console.error(`\n${failures.length} comprobaciones fallan:\n- ${failures.join('\n- ')}`); process.exit(1); }
console.log('\nla web como app funciona de extremo a extremo');
