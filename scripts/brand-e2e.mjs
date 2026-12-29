#!/usr/bin/env node
// Prueba de extremo a extremo de la identidad visual en un navegador real: acceso, enlace personal, idioma, tema, portada y una vista de cada tipo.
//   - Acceso: sin errores de consola ni de CSP, sin scroll horizontal en 1440, 1024, 768, 420 y 360 px, ninguna palabra del titular partida
//     y la tarjeta de acceso a la vista sin desplazarse en el móvil.
//   - Enlace personal: ventana modal con foco gestionado, validación en línea, pegar desde el portapapeles, Escape y vuelta del foco.
//   - Idioma y tema: menús con teclado completo; el tema se aplica antes del primer pintado, se recuerda y sigue al sistema.
//   - Pantallas: portada, trayectoria, historia y administración en claro y en oscuro, sin errores ni scroll horizontal.
// No entra en la integración continua (necesita un navegador). Se ejecuta en Docker con la imagen de Playwright, sobre el sitio ya construido:
//
//   docker run --rm -v "<repo>:/w" -v wrapped-pw:/pw -w /w mcr.microsoft.com/playwright:v1.49.0-noble node scripts/brand-e2e.mjs [carpeta-del-sitio=dist-demo] [--shots carpeta]
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const shotsAt = args.includes('--shots') ? resolve(args[args.indexOf('--shots') + 1]) : null;
const site = resolve(args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--shots') ?? 'dist-demo');
const root = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', { paths: ['/pw', root] }));
if (shotsAt) mkdirSync(shotsAt, { recursive: true });

// A copy of the site whose login also offers the two providers (the demo alone offers only roles).
const copy = mkdtempSync(join(tmpdir(), 'wrapped-site-'));
cpSync(site, copy, { recursive: true });
const cfgPath = join(copy, 'data', 'config.json');
const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
cfg.auth = { providers: [{ type: 'github', clientId: 'x', proxy: 'https://proxy.example' }, { type: 'gitlab', host: 'gitlab.example.com', clientId: 'y' }] };
writeFileSync(cfgPath, JSON.stringify(cfg));

const port = 8098; const base = `http://localhost:${port}/`;
const server = spawn(process.execPath, [join(root, 'scripts/serve.mjs'), copy, String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));

const failures = []; const ok = (cond, msg) => { console.log(`${cond ? 'ok   ' : 'FALLA'} ${msg}`); if (!cond) failures.push(msg); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const SIZES = [[1440, 900], [1024, 768], [768, 1024], [420, 860], [360, 640]];
const log = [];
const watch = (page, tag) => {
  page.on('console', (m) => { if (tag.startsWith('enlace') && /status of 404/.test(m.text())) return; if (m.type() === 'error' || (m.type() === 'warning' && !/GL Driver|GPU stall|WebGL/.test(m.text()))) log.push(`${tag} ${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => log.push(`${tag} pageerror: ${e.message}`));
  page.on('requestfailed', (r) => { if (!/theme-init|favicon/.test(r.url())) log.push(`${tag} request failed: ${r.url()}`); });
};
const hscroll = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const theme = (page) => page.evaluate(() => document.documentElement.dataset.theme);
const snap = async (page, name) => { if (shotsAt) await page.screenshot({ path: join(shotsAt, `${name}.png`), fullPage: !/^(login|link|menu)/.test(name) }); };
const fresh = async (opts = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'es-ES', colorScheme: 'light', permissions: ['clipboard-read', 'clipboard-write'], ...opts });
  const page = await ctx.newPage(); watch(page, opts.tag ?? ''); return { ctx, page };
};

// ---------- login at every width, in both themes
for (const scheme of ['light', 'dark']) {
  for (const [w, h] of SIZES) {
    const { ctx, page } = await fresh({ viewport: { width: w, height: h }, colorScheme: scheme, tag: `login ${scheme} ${w}` });
    await page.goto(base + '#/login'); await sleep(2600);
    ok((await hscroll(page)) <= 0, `acceso ${scheme} ${w}px: sin scroll horizontal`);
    ok((await theme(page)) === scheme, `acceso ${scheme} ${w}px: el tema del sistema se aplica`);
    const words = await page.$$eval('.login-intro h1 .word', (els) => els.map((e) => { const r = e.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(e).lineHeight) || r.height; return { text: e.textContent, lines: Math.round(r.height / lh), w: r.width, cw: e.parentElement.getBoundingClientRect().width }; }));
    ok(words.length >= 3 && words.every((x) => x.lines <= 2 && x.w <= x.cw + 1), `acceso ${scheme} ${w}px: ninguna palabra del titular se parte (${words.map((x) => x.text).join(' ')})`);
    const wordBreaks = await page.$$eval('.login-intro h1 .word', (els) => els.every((e) => { const s = getComputedStyle(e); return s.whiteSpace === 'nowrap' && s.overflowWrap === 'normal'; }));
    ok(wordBreaks, `acceso ${scheme} ${w}px: el titular no parte palabras (nowrap, overflow-wrap normal)`);
    const card = await page.$eval('.login-card', (e) => { const r = e.getBoundingClientRect(); const first = e.querySelector('.login-provider, .login-tile'); const fr = first?.getBoundingClientRect(); return { top: r.top, h: innerHeight, firstBottom: fr ? fr.bottom : 0 }; });
    ok(card.top < card.h && card.firstBottom <= card.h, `acceso ${scheme} ${w}px: la tarjeta y su primera acción se ven sin desplazarse`);
    const deckWords = await page.$$eval('.dcard .d-word', (els) => els.map((e) => ({ over: e.scrollWidth > e.parentElement.clientWidth + 1 })));
    ok(deckWords.every((x) => !x.over), `acceso ${scheme} ${w}px: la palabra del arquetipo cabe en su pantalla`);
    await snap(page, `login-${w}-${scheme}`);
    await ctx.close();
  }
}

// ---------- the personal link dialog
{
  const { ctx, page } = await fresh({ tag: 'enlace' });
  await page.goto(base + '#/login'); await sleep(1500);
  const trigger = page.locator('.login-link');
  await trigger.focus(); await page.keyboard.press('Enter'); await sleep(400);
  ok(await page.locator('dialog.dlg[open]').count() === 1, 'enlace: el botón abre la ventana modal');
  ok(await page.evaluate(() => document.activeElement?.tagName === 'INPUT' && !!document.activeElement.closest('dialog')), 'enlace: el foco pasa al campo');
  ok(await page.evaluate(() => !!document.querySelector('dialog[open]')?.matches(':modal')), 'enlace: es modal de verdad (el resto de la página queda inerte)');
  await snap(page, 'link-empty');
  const input = page.locator('dialog input');
  await input.fill('hola'); await sleep(900);
  ok(await page.locator('dialog .form-error').count() === 1, 'enlace: «hola» se señala como no válido en línea, sin enviar');
  await snap(page, 'link-invalid');
  await input.fill('https://x.example/#u=ana'); await sleep(200);
  ok((await page.locator('dialog .form-error').innerText()).length > 20, 'enlace: un enlace cortado tiene su propio aviso');
  await input.fill('https://x.example/#u=ana&k=abc123'); await sleep(200);
  ok(await page.locator('dialog .form-ok').count() === 1 && await page.locator('dialog .form-error').count() === 0, 'enlace: uno completo se marca como correcto');
  await snap(page, 'link-ok');
  await input.fill('');
  await page.evaluate(() => navigator.clipboard.writeText('https://x.example/#u=nadie&k=clave'));
  await page.locator('dialog .link-paste').click(); await sleep(300);
  ok((await input.inputValue()) === 'https://x.example/#u=nadie&k=clave', 'enlace: «Pegar» trae el portapapeles al campo');
  await page.keyboard.press('Escape'); await sleep(300);
  ok(await page.locator('dialog[open]').count() === 0, 'enlace: Escape cierra la ventana');
  ok(await page.evaluate(() => document.activeElement?.classList.contains('login-link')), 'enlace: el foco vuelve al botón que la abrió');
  await trigger.click(); await sleep(300);
  await page.mouse.click(5, 5); await sleep(300);
  ok(await page.locator('dialog[open]').count() === 0, 'enlace: pulsar fuera la cierra');
  await trigger.click(); await sleep(300);
  await page.locator('dialog input').fill('https://x.example/#u=nadie&k=clave');
  await page.locator('dialog button[type=submit]').click(); await sleep(1500);
  ok(await page.locator('.alert-danger').count() === 1 && await page.locator('dialog[open]').count() === 0, 'enlace: una clave que no abre deja el aviso en el acceso');
  await page.locator('.alert-danger >> text=/otro enlace/i').click(); await sleep(300);
  ok(await page.locator('dialog[open]').count() === 1, 'enlace: el aviso ofrece probar con otro enlace');
  ok((await hscroll(page)) <= 0, 'enlace: sin scroll horizontal con la ventana abierta');
  await ctx.close();
  for (const [w, h] of [[360, 640], [768, 1024]]) {
    const m = await fresh({ viewport: { width: w, height: h }, tag: `enlace ${w}` });
    await m.page.goto(base + '#/login'); await sleep(1500); await m.page.locator('.login-link').click(); await sleep(1000);
    const box = await m.page.locator('dialog .dlg-in').boundingBox();
    ok(box && box.x >= 0 && box.x + box.width <= w + 1 && box.y >= 0 && box.y + box.height <= h + 1, `enlace ${w}px: la ventana cabe en la pantalla`);
    await snap(m.page, `link-${w}`);
    await m.ctx.close();
  }
}

// ---------- language menu
{
  const { ctx, page } = await fresh({ tag: 'idioma' });
  await page.goto(base + '#/login'); await sleep(1200);
  const btn = page.locator('.login-tools .menu-btn[aria-label^="Idioma"]');
  ok(await btn.count() === 1, 'idioma: botón con el nombre accesible «Idioma: Español»');
  ok(/ES/.test(await btn.innerText()), 'idioma: el botón muestra el código ES');
  await btn.click(); await sleep(250);
  ok(await page.locator('[role=menu] [role=menuitemradio]').count() === 2, 'idioma: el menú ofrece los idiomas de la configuración');
  const names = await page.$$eval('[role=menu] .menu-item-label', (e) => e.map((x) => x.textContent));
  ok(names.includes('Español') && names.includes('English'), `idioma: cada uno con su nombre propio (${names})`);
  ok(await page.evaluate(() => document.activeElement?.getAttribute('aria-checked') === 'true'), 'idioma: el foco cae en el idioma activo');
  ok(await page.locator('[role=menuitemradio][aria-checked=true]').count() === 1, 'idioma: el activo va marcado');
  await snap(page, 'menu-lang');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('End');
  ok(await page.evaluate(() => document.activeElement?.textContent?.includes('English')), 'idioma: Fin lleva al último (orden de la configuración)');
  await page.keyboard.press('Escape'); await sleep(200);
  ok(await page.locator('[role=menu]').count() === 0 && await page.evaluate(() => document.activeElement?.classList.contains('menu-btn')), 'idioma: Escape cierra y devuelve el foco al botón');
  await btn.click(); await sleep(150); await page.mouse.click(10, 400); await sleep(150);
  ok(await page.locator('[role=menu]').count() === 0, 'idioma: pulsar fuera lo cierra');
  await btn.focus(); await page.keyboard.press('ArrowDown'); await sleep(200);
  ok(await page.locator('[role=menu]').count() === 1, 'idioma: la flecha abajo abre el menú desde el botón');
  await page.keyboard.type('E'); await sleep(100);
  ok(await page.evaluate(() => document.activeElement?.textContent?.startsWith('English')), 'idioma: escribir una letra salta al idioma que empieza por ella');
  await page.keyboard.press('Enter'); await sleep(500);
  ok(await page.evaluate(() => document.documentElement.lang) === 'en' && /year in code/i.test(await page.locator('.login-intro h1').getAttribute('aria-label')), 'idioma: elegir English cambia la página al momento');
  ok(await page.evaluate(() => localStorage.getItem('git-wrapped:lang')) === 'en', 'idioma: se recuerda la elección');
  await page.reload(); await sleep(1200);
  ok(await page.evaluate(() => document.documentElement.lang) === 'en', 'idioma: sigue en inglés tras recargar');
  await ctx.close();
}

// ---------- theme menu
{
  const { ctx, page } = await fresh({ tag: 'tema' });
  // the theme is on the page before anything is painted
  await page.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { window.__themeAtLoad = document.documentElement.dataset.theme; }); });
  await page.goto(base + '#/login'); await sleep(1200);
  ok(await page.evaluate(() => window.__themeAtLoad) === 'light', 'tema: el tema ya está puesto cuando se lee la página (sin parpadeo)');
  const btn = page.locator('.login-tools .menu-btn[aria-label^="Tema"]');
  await btn.click(); await sleep(250);
  const labels = await page.$$eval('[role=menu] .menu-item-label', (e) => e.map((x) => x.textContent));
  ok(labels.join() === 'Claro,Oscuro,Sistema', `tema: claro, oscuro y sistema (${labels})`);
  ok(await page.locator('[role=menuitemradio][aria-checked=true]').innerText() === 'Sistema', 'tema: por defecto está marcado «Sistema»');
  await snap(page, 'menu-theme');
  await page.locator('[role=menuitemradio]', { hasText: 'Oscuro' }).click(); await sleep(400);
  ok((await theme(page)) === 'dark', 'tema: «Oscuro» se aplica al momento');
  ok(await page.evaluate(() => localStorage.getItem('git-wrapped:theme')) === 'dark', 'tema: se recuerda en localStorage');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  ok(bg === 'rgb(29, 33, 37)', `tema: el fondo es el oscuro de Didactika (${bg})`);
  await page.reload(); await sleep(1200);
  ok((await theme(page)) === 'dark' && await page.evaluate(() => window.__themeAtLoad) === 'dark', 'tema: tras recargar sigue oscuro desde el primer instante');
  await btn.click(); await sleep(150);
  await page.locator('[role=menuitemradio]', { hasText: 'Sistema' }).click(); await sleep(300);
  ok((await theme(page)) === 'light' && await page.evaluate(() => localStorage.getItem('git-wrapped:theme')) === null, 'tema: «Sistema» vuelve al del sistema y borra la elección');
  await page.emulateMedia({ colorScheme: 'dark' }); await sleep(400);
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark', null, { timeout: 4000 }).catch(() => {});
  ok((await theme(page)) === 'dark', 'tema: en «Sistema» sigue los cambios del sistema');
  await page.emulateMedia({ colorScheme: 'light' }); await sleep(300);
  await btn.click(); await sleep(150); await page.locator('[role=menuitemradio]', { hasText: 'Claro' }).click(); await sleep(300);
  await page.emulateMedia({ colorScheme: 'dark' }); await sleep(300);
  ok((await theme(page)) === 'light', 'tema: con «Claro» elegido el sistema ya no manda');
  await ctx.close();
}

// ---------- the app in both themes: cover, journey, story and admin
for (const scheme of ['light', 'dark']) {
  const { ctx, page } = await fresh({ colorScheme: scheme, tag: `app ${scheme}` });
  await page.goto(base + '#/demo/person'); await sleep(2600);
  ok(await page.locator('.topbar .menu-btn').count() === 2, `app ${scheme}: la barra superior tiene los menús de tema e idioma`);
  ok(await page.locator('.topbar select').count() === 0, `app ${scheme}: ya no queda el desplegable nativo de idioma`);
  const pages = [['home', '#/home'], ['journey', '#/journey'], ['wrapped', '#/wrapped'], ['admin-overview', '#/demo/admin'], ['admin-data', '#/admin/data'], ['admin-studio', '#/admin/studio'], ['admin-signin', '#/admin/signin'], ['admin-sync', '#/admin/sync']];
  for (const [name, hash] of pages) {
    if (name === 'admin-overview') { await page.goto(base + hash); } else await page.evaluate((h) => { location.hash = h; }, hash);
    await sleep(2200);
    ok((await hscroll(page)) <= 0, `${name} ${scheme}: sin scroll horizontal`);
    await snap(page, `${name}-${scheme}`);
  }
  // switching from the top bar works on a signed-in screen too
  await page.evaluate(() => { location.hash = '#/home'; }); await sleep(1200);
  await page.locator('.topbar .menu-btn[aria-label^="Tema"]').click(); await sleep(200);
  await page.locator('[role=menuitemradio]', { hasText: scheme === 'light' ? 'Oscuro' : 'Claro' }).click(); await sleep(400);
  ok((await theme(page)) === (scheme === 'light' ? 'dark' : 'light'), `app ${scheme}: el menú de la barra superior cambia el tema`);
  await ctx.close();
}
for (const [w, h] of SIZES) {
  const { ctx, page } = await fresh({ viewport: { width: w, height: h }, tag: `home ${w}` });
  await page.goto(base + '#/demo/person'); await sleep(2400);
  ok((await hscroll(page)) <= 0, `portada ${w}px: sin scroll horizontal`);
  const top = await page.$eval('.topbar-in', (e) => ({ over: e.scrollWidth > e.clientWidth + 1 }));
  ok(!top.over, `portada ${w}px: la barra superior cabe`);
  await snap(page, `home-${w}`);
  await ctx.close();
}

ok(log.length === 0, `sin errores de consola, de CSP ni peticiones fallidas${log.length ? '\n  ' + [...new Set(log)].join('\n  ') : ''}`);
await browser.close(); server.kill();
console.log(failures.length ? `\n${failures.length} comprobaciones fallan` : '\nTodo correcto');
process.exit(failures.length ? 1 : 0);
