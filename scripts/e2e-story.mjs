#!/usr/bin/env node
// Prueba de extremo a extremo del reproductor de la historia con Playwright (Chromium): recorre todas las pantallas, sus detalles
// y la hoja de compartir a varios anchos, en claro y en oscuro, y falla si hay errores de consola, violaciones de la política de
// seguridad (CSP), peticiones fallidas, scroll horizontal o contenido fuera del escenario. In the panels the close button
// overlaps neither the scroll bar (shown, as in a real browser) nor the title; on computers the screen strip fits whole and
// the stage takes at least 75 % of the window height. Guarda una captura de cada paso.
//
//   node scripts/serve.mjs dist-demo 8080 &
//   PW_MODULE=/ruta/a/node_modules/playwright node scripts/e2e-story.mjs http://localhost:8080 salida
//
// Opciones (variables de entorno): LOCALE=es-ES  VP=1440,420  SCHEME=light,dark  STEPS=slides,detail,share  SLIDES=0,3,5  HASH=#/demo/person/wrapped/2026
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [base, out = 'e2e-out'] = process.argv.slice(2);
if (!base) { console.error('Uso: node scripts/e2e-story.mjs <url> [carpeta]'); process.exit(2); }
const pwDir = process.env.PW_MODULE ?? '/usr/local/lib/node_modules/playwright';
const pw = await import(pathToFileURL(join(pwDir, 'index.mjs')).href);
const { chromium } = pw.default ?? pw;

const env = (k, d) => (process.env[k] ?? d).split(',').map((s) => s.trim()).filter(Boolean);
const VIEWPORTS = { 2560: [2560, 1440], 1920: [1920, 1080], 1440: [1440, 900], 1366: [1366, 768], 1280: [1280, 720], 1024: [1024, 768], 768: [768, 1024], 420: [420, 880], 360: [360, 740] };
/** Computer windows where the stage must use the height, and the share of it that it must take. */
const PC = [1024, 1280, 1366, 1440, 1920, 2560]; const STAGE_SHARE = 0.75;
const vps = env('VP', '1440,1024,768,420,360'); const schemes = env('SCHEME', 'light,dark'); const steps = env('STEPS', 'slides,detail,share');
const only = process.env.SLIDES ? env('SLIDES', '').map(Number) : null;
const hash = process.env.HASH ?? '#/demo/person/wrapped/2026';
const FORMATS = { story: [1080, 1920], post: [1080, 1350], square: [1080, 1080] };

const problems = []; const notes = [];
const fail = (cfg, msg) => { problems.push(`[${cfg}] ${msg}`); console.log(`  FALLA ${msg}`); };
const note = (cfg, msg) => { notes.push(`[${cfg}] ${msg}`); console.log(`  nota  ${msg}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Espera a que una función de la página devuelva algo verdadero, sin evaluar texto en la página (la política de seguridad no lo permite). */
async function waitFn(page, fn, _arg, { timeout = 15000 } = {}) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { if (await page.evaluate(fn, _arg)) return; await sleep(150); }
  throw new Error('tiempo agotado');
}
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'], ignoreDefaultArgs: ['--hide-scrollbars'] });

for (const vp of vps) for (const scheme of schemes) {
  const [width, height] = VIEWPORTS[vp] ?? [Number(vp), 800];
  const cfg = `${vp}-${scheme}`; const dir = join(out, cfg); mkdirSync(dir, { recursive: true });
  console.log(`\n== ${cfg} (${width}x${height})`);
  const mobile = width < 600;
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, acceptDownloads: true, ...(process.env.LOCALE ? { locale: process.env.LOCALE } : {}), permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage(); { const orig = page.screenshot.bind(page); page.screenshot = (o) => orig({ caret: 'initial', ...o }); }
  await page.addInitScript(() => {
    window.__csp = [];
    addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI} ${e.sourceFile}:${e.lineNumber}:${e.columnNumber} ${String(e.sample).slice(0, 80)}`));
  });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /Refused|CSP|Content Security/i.test(m.text()))) errs.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errs.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => errs.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
  page.on('response', (r) => { if (r.status() >= 400) errs.push(`http ${r.status()}: ${r.url()}`); });
  const flush = (where) => { for (const e of errs.splice(0)) fail(cfg, `${where}: ${e}`); };

  await page.goto(`${base.replace(/\/$/, '')}/${hash}`, { waitUntil: 'load' });
  await page.waitForSelector('.stage .slide', { timeout: 20000 });
  await sleep(1200);
  // composición apaisada (tableta y escritorio) y paneles a un lado (solo escritorio)
  const wide = await page.evaluate(() => document.querySelector('.stage')?.dataset.mode === 'wide');
  const desk = await page.evaluate(() => document.querySelector('.stage')?.dataset.size === 'desk');
  const count = await page.evaluate(() => document.querySelectorAll('.stage .slide').length);
  console.log(`  modo ${desk ? 'escritorio' : wide ? 'tableta' : 'móvil'}, ${count} pantallas`);

  // La historia avanza sola: se mira dónde está tras cada paso y se comprueba al final, sin dar por hecho cuántos faltan.
  const current = () => page.evaluate(() => [...document.querySelectorAll('.stage .slide')].findIndex((s) => s.classList.contains('on')));
  const goto = async (i) => {
    // Si ya está en ella, su reloj puede estar a punto de vencer: se sale y se vuelve a entrar.
    if ((await current()) === i) { if (wide) await page.click(`.th[data-go="${i ? 0 : 1}"]`); else await page.click(`.ctrl [data-a="${i ? 'prev' : 'next'}"]`); await sleep(200); }
    for (let attempt = 0; attempt < 4; attempt++) {
      if (wide) await page.click(`.th[data-go="${i}"]`);
      else for (let n = 0, cur = await current(); cur !== i && n < 60; n++, cur = await current()) { await page.click(`.ctrl [data-a="${cur < i ? 'next' : 'prev'}"]`); await sleep(200); }
      await sleep(2500);
      if ((await current()) === i) break;
    }
    if ((await current()) !== i) fail(cfg, `no se pudo llegar a la pantalla ${i}`);
    // con el puntero encima la historia espera: no avanza a mitad de una captura o de un toque
    const box = await page.locator('.stage').boundingBox(); if (box) await page.mouse.move(box.x + 4, box.y + box.height / 2);
    // la transición entre pantallas ha terminado
    await waitFn(page, () => !document.querySelector('.stage .slide.prev') && !document.querySelector('.stage .slide.on')?.getAnimations().some((a) => /^(wipe|tr-)/.test(a.animationName ?? '') && a.playState === 'running'), null, { timeout: 8000 }).catch(() => {});
  };
  /** Elementos de la pantalla que quedan debajo del panel lateral. */
  const covered = () => page.evaluate(() => {
    const sheet = document.querySelector('.dt-side .dt-sheet'); if (!sheet) return [];
    const q = sheet.getBoundingClientRect(); const slide = document.querySelector('.stage .slide.on'); const out = [];
    for (const el of slide.querySelectorAll('.pane *')) {
      if (el.closest('.odo') || el.tagName === 'defs') continue;
      const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect(); if (r.width && r.height && r.right > q.left + 1) out.push(`${el.tagName.toLowerCase()}.${String(el.className?.baseVal ?? el.className).split(' ')[0]} ${Math.round(r.right - q.left)}px`);
    }
    return out.slice(0, 4);
  });
  /** Contraste entre el texto y el fondo del botón principal de la hoja, en reposo, con el puntero encima y con el foco. */
  const contrast = async (where) => {
    const btn = page.locator('.dt-sheet .sh-primary:visible').first(); if (!(await btn.count())) return;
    const read = () => btn.evaluate((b) => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 1; const g = cv.getContext('2d', { willReadFrequently: true });
      const px = (c) => { g.clearRect(0, 0, 1, 1); g.fillStyle = c; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3); };
      const lum = (c) => px(c).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
      const cs = getComputedStyle(b); const a = lum(cs.color); const c = lum(cs.backgroundColor);
      return (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05);
    });
    for (const [state, act] of [['reposo', async () => {}], ['puntero', () => btn.hover()], ['foco', () => btn.focus()]]) {
      await act(); await sleep(350); const k = await read(); if (k < 4.5) fail(cfg, `${where}: contraste del botón principal (${state}) ${k.toFixed(2)}`);
    }
  };
  const info = (i) => page.evaluate((i) => {
    const s = document.querySelectorAll('.stage .slide')[i]; const stage = document.querySelector('.stage').getBoundingClientRect();
    const bad = [];
    const mode = document.querySelector('.stage').dataset.mode;
    // La parte visible de un elemento: lo que queda tras recortarlo con los ancestros que ocultan el desbordamiento (hasta la pantalla, sin incluirla).
    const visible = (el) => {
      let r = el.getBoundingClientRect(); let l = r.left, t = r.top, rr = r.right, b = r.bottom;
      for (let p = el.parentElement; p && p !== s; p = p.parentElement) { const o = getComputedStyle(p); if (o.overflowX !== 'visible' || o.overflowY !== 'visible') { const q = p.getBoundingClientRect(); l = Math.max(l, q.left); t = Math.max(t, q.top); rr = Math.min(rr, q.right); b = Math.min(b, q.bottom); } }
      return rr > l && b > t ? { l, t, r: rr, b } : null;
    };
    for (const el of s.querySelectorAll('*')) {
      if (el.closest('.bgfx') || el.closest('.conf') || el.classList.contains('conf') || el.tagName === 'defs' || el.tagName === 'textPath' || el.closest('.odo')) continue;
      const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect(); if (r.width === 0 || r.height === 0) continue;
      if (el.closest('.ring') && s.classList.contains('sl-open') && mode === 'narrow') continue;
      const v = visible(el); if (!v) continue;
      if (v.l < stage.left - 2 || v.r > stage.right + 2 || v.t < stage.top - 2 || v.b > stage.bottom + 2) bad.push(`${el.tagName.toLowerCase()}.${String(el.className?.baseVal ?? el.className).split(' ')[0]} fuera del escenario (${Math.round(v.l - stage.left)},${Math.round(v.t - stage.top)} ${Math.round(v.r - v.l)}x${Math.round(v.b - v.t)})`);
    }
    // texto cortado: un elemento con texto cuyo contenido es más ancho que su caja y no se ve entero
    for (const el of s.querySelectorAll('.say,.mega,.h2,.arch,.huge,.unit,.foot,.k')) { if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow !== 'visible') bad.push(`texto cortado en ${el.className}`); }
    let fill = null;
    if (mode === 'wide') { const pv = s.querySelector('.pv'); if (pv) { const pr = pv.getBoundingClientRect(); let l = 1e9, t = 1e9, rr = -1e9, b = -1e9; for (const el of pv.children) { const r = el.getBoundingClientRect(); if (r.width && r.height) { l = Math.min(l, r.left); t = Math.min(t, r.top); rr = Math.max(rr, r.right); b = Math.max(b, r.bottom); } } fill = Math.round((((rr - l) * (b - t)) / (pr.width * pr.height)) * 100); } }
    return { bad, fill, scrollX: document.documentElement.scrollWidth - innerWidth, scrollY: document.documentElement.scrollHeight - innerHeight };
  }, i);

  /** El fondo en movimiento cubre la pantalla entera con el puntero en cada esquina del escenario. */
  const edgesCovered = async (name) => {
    const st = await page.locator('.stage').boundingBox();
    for (const [fx, fy] of [[0.005, 0.005], [0.995, 0.005], [0.005, 0.995], [0.995, 0.995]]) {
      await page.mouse.move(st.x + st.width * fx, st.y + st.height * fy); await sleep(500);
      const gap = await page.evaluate(() => { const s = document.querySelector('.stage .slide.on'); const a = s.getBoundingClientRect(); const b = s.querySelector('.bgfx').getBoundingClientRect(); return Math.max(b.left - a.left, b.top - a.top, a.right - b.right, a.bottom - b.bottom); });
      if (gap > 0) { fail(cfg, `${name}: el fondo deja una franja de ${gap.toFixed(1)}px con el puntero en ${fx},${fy}`); break; }
    }
  };
  /** En el móvil la pista va sobre la pantalla: fondo opaco y contraste AA. */
  const capContrast = async (name) => {
    const k = await page.evaluate(() => {
      const c = document.querySelector('.cap'); if (!c || !c.textContent) return null;
      const cv = document.createElement('canvas'); cv.width = cv.height = 1; const g = cv.getContext('2d', { willReadFrequently: true });
      const px = (v) => { g.clearRect(0, 0, 1, 1); g.fillStyle = v; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data]; };
      const lum = (d) => d.slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
      const cs = getComputedStyle(c); const bg = px(cs.backgroundColor); const a = lum(px(cs.color)); const b = lum(bg);
      return bg[3] < 255 ? 0 : (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
    if (k !== null && k < 4.5) fail(cfg, `${name}: contraste de la pista ${k.toFixed(2)}`);
  };
  /** Ninguna cifra de una hoja se parte en dos líneas ni se sale de su tarjeta. */
  const wholeNumbers = async (name) => {
    await sleep(900); /* el cambio de nivel desliza la vista y las cifras cuentan desde cero: se mide al terminar */
    const bad = await page.evaluate(() => [...document.querySelectorAll('.dt-sheet .dt-num,.dt-sheet .dt-rv,.dt-sheet .dt-pv')].filter((e) => { const r = document.createRange(); r.selectNodeContents(e); const tops = new Set([...r.getClientRects()].filter((q) => q.width).map((q) => Math.round(q.top / 6))); const box = (e.closest('.dt-m') ?? e.parentElement).getBoundingClientRect(); const q = e.getBoundingClientRect(); const sheet = e.closest('.dt-scroll').getBoundingClientRect(); return tops.size > 1 || e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 || q.right > box.right + 1 || box.right > sheet.right + 1; }).map((e) => e.textContent));
    if (bad.length) fail(cfg, `${name}: cifras partidas o fuera de su sitio: ${bad.slice(0, 4).join(' | ')}`);
  };

  /** The head is fixed: the close button overlaps neither the scrolling body (nor its bar) nor the title, and can be clicked. */
  const closeButton = async (name) => {
    const bad = await page.evaluate(() => {
      const x = document.querySelector('.dt-sheet .dt-x'); const sc = document.querySelector('.dt-sheet .dt-scroll'); const title = document.querySelector('.dt-sheet .dt-title');
      if (!x || !sc || !title) return ['the close button, the body or the title is missing'];
      const a = x.getBoundingClientRect(); const meets = (b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
      const out = []; const s = sc.getBoundingClientRect();
      if (meets(s)) out.push(`the close button overlaps the scrolling body (button ${Math.round(a.top)}-${Math.round(a.bottom)}, body from ${Math.round(s.top)})`);
      if (meets(title.getBoundingClientRect())) out.push('the close button overlaps the title');
      if (sc.contains(title)) out.push('the title scrolls with the body');
      if (document.elementFromPoint(a.left + a.width / 2, a.top + a.height / 2)?.closest('.dt-x') !== x) out.push('the close button is covered');
      return out;
    });
    for (const b of bad) fail(cfg, `${name}: ${b}`);
  };
  /** The screen strip: every segment fits without scrolling, can be clicked and shows its name without moving the strip. */
  const strip = async () => {
    const r = await page.evaluate(() => {
      const rail = document.querySelector('.rail'); const box = rail.querySelector('.rail-in'); const q = box.getBoundingClientRect(); const st = document.querySelector('.stage').getBoundingClientRect();
      const th = [...box.querySelectorAll('.th')].map((e) => ({ r: e.getBoundingClientRect(), bar: e.querySelector('.tb').getBoundingClientRect().height, on: e.classList.contains('on') }));
      return { over: box.scrollWidth - box.clientWidth, outside: th.filter((t) => t.r.left < q.left - 0.5 || t.r.right > q.right + 0.5).length, hit: Math.min(...th.map((t) => t.r.height)), width: Math.min(...th.map((t) => t.r.width)), bar: Math.min(...th.map((t) => t.bar)), maxBar: Math.max(...th.map((t) => t.bar)), inStage: q.left >= st.left - 1 && q.right <= st.right + 1, height: rail.getBoundingClientRect().height };
    });
    if (r.over > 0 || r.outside) fail(cfg, `strip does not fit: ${r.over}px over and ${r.outside} segments outside`);
    if (!r.inStage) fail(cfg, 'the strip is wider than the stage');
    if (r.hit < 24 || r.bar < 4 || r.maxBar > 10.5 || r.height > 32) fail(cfg, `strip: hit area ${r.hit}px, bar ${r.bar}-${r.maxBar}px, height ${r.height}px`);
    if (r.width < 24) note(cfg, `segments are ${r.width.toFixed(1)}px wide`);
    for (const k of [0, -1]) {
      const th = page.locator('.rail .th').nth(k); const before = await th.boundingBox(); await th.hover(); await sleep(250);
      const tip = await th.locator('.tt').evaluate((e) => { const q = e.getBoundingClientRect(); return { shown: getComputedStyle(e).visibility === 'visible', in: q.left >= 0 && q.right <= innerWidth }; });
      const after = await th.boundingBox();
      if (!tip.shown || !tip.in) fail(cfg, `strip: the label of segment ${k} is not fully visible`);
      if (Math.abs(after.y - before.y) > 0.5 || Math.abs(after.x - before.x) > 0.5) fail(cfg, 'strip: something moves on hover');
      if (k === 0) await page.screenshot({ path: join(dir, 'strip.png') });
    }
    await page.mouse.move(0, 0);
  };
  if (wide) await strip();

  const idxs = [...Array(count).keys()].filter((i) => !only || only.includes(i));
  if (steps.includes('slides')) {
    for (const i of idxs) {
      await goto(i);
      let r = await info(i); if (r.bad.length) { await sleep(2500); r = await info(i); } /* con la máquina cargada una animación puede tardar más: se vuelve a medir */
      const name = await page.evaluate((i) => document.querySelectorAll('.stage .slide')[i].className.match(/sl-(\w+)/)[1], i);
      await page.screenshot({ path: join(dir, `s${String(i).padStart(2, '0')}-${name}.png`) });
      if (r.scrollX > 0) fail(cfg, `${name}: scroll horizontal de ${r.scrollX}px`);
      if (wide && r.scrollY > 4) note(cfg, `${name}: la página desborda ${r.scrollY}px en vertical`);
      for (const b of r.bad) fail(cfg, `${name}: ${b}`);
      if (r.fill !== null && r.fill < 40) note(cfg, `${name}: lo visual ocupa solo el ${r.fill} % de su parte`);
      await edgesCovered(name); if (mobile) await capContrast(name);
      flush(`pantalla ${name}`);
    }
  }

  if (steps.includes('slides') && !only) {
    if (wide) { const small = await page.evaluate(() => [...document.querySelectorAll('.rail .rl,.rail .tt')].filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12).length); if (small) fail(cfg, `el índice tiene ${small} textos de menos de 12px`); }
    // la última pantalla se queda: la historia no vuelve a empezar sola
    await goto(count - 1); await page.mouse.move(0, 0); await sleep(9500);
    if ((await current()) !== count - 1) fail(cfg, 'la historia volvió a empezar sola al terminar');
  }

  if (steps.includes('detail')) {
    for (const i of idxs) {
      await goto(i);
      const name = await page.evaluate((i) => document.querySelectorAll('.stage .slide')[i].className.match(/sl-(\w+)/)[1], i);
      const keys = await page.evaluate((i) => [...new Set([...document.querySelectorAll('.stage .slide')[i].querySelectorAll('[data-d]')].map((e) => e.dataset.d))], i);
      if (!keys.length) continue;
      // el botón «ver más» si lo hay; si no, el primer elemento pulsable
      const pk = page.locator('.stage .slide.on [data-d].pk'); const el = (await pk.count()) ? pk.first() : page.locator('.stage .slide.on [data-d]').first(); const more = page.locator('.stage .slide.on .dtl[data-d]').first();
      const target = (await more.count()) ? more : el;
      await target.scrollIntoViewIfNeeded().catch(() => {}); await target.click({ force: true }).catch((e) => fail(cfg, `${name}: no se pudo pulsar: ${e.message.split('\n')[0]}`));
      await sleep(1100);
      const open = await page.locator('.dt-layer').count();
      if (!open) { fail(cfg, `${name}: el detalle no se abrió`); continue; }
      await page.screenshot({ path: join(dir, `d${String(i).padStart(2, '0')}-${name}.png`) });
      const geo = await page.evaluate(() => { const st = document.querySelector('.stage').getBoundingClientRect(); const sh = document.querySelector('.dt-sheet').getBoundingClientRect(); const side = !!document.querySelector('.dt-side'); return { side, inside: sh.left >= st.left - 1 && sh.right <= st.right + 1 && sh.top >= st.top - 1 && sh.bottom <= st.bottom + 1, sx: document.documentElement.scrollWidth - innerWidth, stageW: Math.round(st.width) }; });
      if (geo.side && !geo.inside) fail(cfg, `${name}: la hoja de detalle se sale del escenario`);
      if (desk && !geo.side) fail(cfg, `${name}: en escritorio el detalle debería ser un panel lateral`);
      if (!desk && geo.side) fail(cfg, `${name}: en móvil y tableta el detalle debería ser una hoja inferior`);
      if (desk) { for (const c of await covered()) fail(cfg, `${name}: el panel tapa ${c}`); }
      if (geo.sx > 0) fail(cfg, `${name}: scroll horizontal con el detalle abierto`);
      await closeButton(name); await wholeNumbers(name); if (desk) await edgesCovered(`${name} with panel`);
      // un nivel más: la primera fila pulsable del detalle
      const to = page.locator('.dt-sheet [data-to]').first();
      if (await to.count()) { await to.scrollIntoViewIfNeeded().catch(() => {}); await to.click({ force: true }); await sleep(700); await closeButton(`${name} (2)`); await wholeNumbers(`${name} (2)`); await page.screenshot({ path: join(dir, `d${String(i).padStart(2, '0')}-${name}-2.png`) }); }
      await page.keyboard.press("Escape"); await sleep(1300);
      if (await page.locator('.dt-layer').count()) fail(cfg, `${name}: Escape no cerró el detalle`);
      if (await page.locator('.stage.paneled').count()) fail(cfg, `${name}: la pantalla no vuelve a su ancho al cerrar`);
      flush(`detalle ${name}`);
    }
  }

  if (steps.includes('share')) {
    const shareIdx = only ?? [...Array(count).keys()].filter((i) => vp === '1440' || [0, 1, 11, 19, 21, count - 1].includes(i));
    for (const i of shareIdx) {
      await goto(i);
      const name = await page.evaluate((i) => document.querySelectorAll('.stage .slide')[i].className.match(/sl-(\w+)/)[1], i);
      await page.locator('.shr-btn').click();
      try { await waitFn(page, () => { const im = document.querySelector('.sh-img'); return im && !im.hidden && im.complete && im.naturalWidth > 0; }, null, { timeout: 25000 }); }
      catch { fail(cfg, `${name}: la imagen para compartir no llegó a crearse`); await page.screenshot({ path: join(dir, `h${String(i).padStart(2, '0')}-${name}-error.png`) }); flush(`compartir ${name}`); await page.keyboard.press('Escape'); await sleep(500); continue; }
      await sleep(600);
      const fmts = (vp === '1440' || only) ? ['story', 'post', 'square'] : ['story'];
      for (const f of fmts) {
        await page.click(`.sh-opt[data-fmt="${f}"]`).catch(() => {});
        try { await waitFn(page, (h) => { const im = document.querySelector('.sh-img'); return im && !im.hidden && im.complete && im.naturalHeight === h; }, FORMATS[f][1], { timeout: 25000 }); } catch { /* se informa abajo con la medida real */ }
        await sleep(400);
        const dims = await page.evaluate(() => { const im = document.querySelector('.sh-img'); return [im.naturalWidth, im.naturalHeight]; });
        if (dims[0] !== FORMATS[f][0] || dims[1] !== FORMATS[f][1]) fail(cfg, `${name}/${f}: la imagen mide ${dims.join('x')} y debería medir ${FORMATS[f].join('x')}`);
        await page.screenshot({ path: join(dir, `h${String(i).padStart(2, '0')}-${name}-${f}.png`) });
        if (vp === '1440' || only) { // guarda la imagen tal cual se compartiría
          const b64 = await page.evaluate(() => { const im = document.querySelector('.sh-img'); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0); return c.toDataURL('image/png').split(',')[1]; });
          writeFileSync(join(dir, `img${String(i).padStart(2, '0')}-${name}-${f}.png`), Buffer.from(b64, 'base64'));
        }
      }
      const geo = await page.evaluate(() => { const st = document.querySelector('.stage').getBoundingClientRect(); const sh = document.querySelector('.dt-sheet').getBoundingClientRect(); const side = !!document.querySelector('.dt-side'); return { side, inside: sh.left >= st.left - 1 && sh.right <= st.right + 1 && sh.top >= st.top - 1 && sh.bottom <= st.bottom + 1, sx: document.documentElement.scrollWidth - innerWidth }; });
      if (geo.side && !geo.inside) fail(cfg, `${name}: la hoja de compartir se sale del escenario`);
      if (desk) { for (const c of await covered()) fail(cfg, `${name}: la hoja de compartir tapa ${c}`); }
      await closeButton(`${name} (share)`); await contrast(name);
      if (geo.sx > 0) fail(cfg, `${name}: scroll horizontal con la hoja de compartir`);
      if (i === shareIdx[0]) {
        // enlaces: llevan el sitio y nada personal
        const links = await page.evaluate(() => [...document.querySelectorAll('.sh-net')].map((a) => a.href));
        if (links.length !== 6) fail(cfg, `se esperaban 6 redes y hay ${links.length}`);
        const site = await page.evaluate(() => location.origin + location.pathname);
        for (const l of links) { if (!decodeURIComponent(l).includes(site)) fail(cfg, `un enlace no lleva el sitio: ${l.slice(0, 80)}`); if (/#|demo/i.test(decodeURIComponent(l).replace(site, ''))) fail(cfg, `un enlace lleva datos personales: ${l.slice(0, 120)}`); }
        // descargar
        const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }).catch(() => null), page.locator('.sh-acts .sh-btn:has-text("PNG"), .sh-acts .sh-btn:has-text("Descargar")').first().click()]);
        if (!dl) fail(cfg, 'la descarga no se inició'); else { await dl.saveAs(join(dir, `dl-${dl.suggestedFilename()}`)); if (!/^git-wrapped-.+\.png$/.test(dl.suggestedFilename())) fail(cfg, `nombre de descarga raro: ${dl.suggestedFilename()}`); }
        // copiar al portapapeles
        if (await page.locator('.sh-acts .sh-btn:has-text("Copy"), .sh-acts .sh-btn:has-text("Copiar")').count()) {
          await page.locator('.sh-acts .sh-btn:has-text("Copy"), .sh-acts .sh-btn:has-text("Copiar")').first().click(); await sleep(900);
          const clip = await page.evaluate(async () => { try { const items = await navigator.clipboard.read(); return items.map((it) => it.types.join('+')).join(','); } catch (e) { return 'error ' + e.message; } });
          if (!/image\/png/.test(clip)) fail(cfg, `el portapapeles no tiene la imagen: ${clip}`);
        } else note(cfg, 'sin botón de copiar (el navegador no soporta ClipboardItem)');
        await page.screenshot({ path: join(dir, `h${String(i).padStart(2, '0')}-${name}-acciones.png`) });
      }
      await page.keyboard.press('Escape'); await sleep(1300);
      const open = await page.evaluate(() => [...document.querySelectorAll('.dt-layer')].map((l) => `${l.className}; foco ${document.activeElement?.tagName}.${document.activeElement?.className}`));
      if (open.length) fail(cfg, `${name}: Escape no cerró la hoja de compartir: ${open.join()}`);
      flush(`compartir ${name}`);
    }
    // sin esperar: abrir y cerrar rápido no deja nada colgado
    await page.keyboard.press('s'); await sleep(150); await page.keyboard.press("Escape"); await page.locator('.dt-layer').waitFor({ state: 'detached', timeout: 8000 }).catch(() => {}); /* con la máquina cargada el cierre tarda más */
    const left = await page.evaluate(() => [...document.querySelectorAll('.dt-layer')].map((l) => l.className + ' foco=' + document.activeElement?.tagName + '.' + document.activeElement?.className));
    if (left.length) fail(cfg, `abrir y cerrar enseguida deja la hoja abierta: ${left.join()}`);
    const csp = (await page.evaluate(() => window.__csp)).filter((c) => !/^script-src eval \S+:\d+:\d+ *$/.test(c)); /* la sonda de zod (new Function) se captura y no ejecuta nada */ for (const c of csp) fail(cfg, `violación de CSP: ${c}`);
  }
  await ctx.close();
}

// The stage uses the window at every computer size, and the page does not have to scroll.
if (steps.includes('slides') && !process.env.NO_SIZES) {
  console.log('\n== stage size');
  for (const vp of PC) {
    const [width, height] = VIEWPORTS[vp]; const cfg = `${width}x${height}`;
    const ctx = await browser.newContext({ viewport: { width, height }, ...(process.env.LOCALE ? { locale: process.env.LOCALE } : {}) });
    const page = await ctx.newPage(); await page.goto(`${base.replace(/\/$/, '')}/${hash}`, { waitUntil: 'load' }); await page.waitForSelector('.stage .slide', { timeout: 20000 }); await sleep(2500);
    const g = await page.evaluate(() => { const st = document.querySelector('.stage').getBoundingClientRect(); return { w: Math.round(st.width), h: Math.round(st.height), share: st.height / innerHeight, sx: document.documentElement.scrollWidth - innerWidth, sy: document.documentElement.scrollHeight - innerHeight, over: document.querySelector('.rail-in').scrollWidth - document.querySelector('.rail-in').clientWidth }; });
    console.log(`  ${cfg}: stage ${g.w}x${g.h}, ${(g.share * 100).toFixed(1)} % of the height`);
    if (g.share < STAGE_SHARE) fail(cfg, `the stage takes ${(g.share * 100).toFixed(1)} % of the height (at least ${STAGE_SHARE * 100} %)`);
    if (g.sx > 0 || g.sy > 0 || g.over > 0) fail(cfg, `overflow: horizontal ${g.sx}px, vertical ${g.sy}px, strip ${g.over}px`);
    await page.screenshot({ path: join(out, `size-${cfg}.png`) });
    await ctx.close();
  }
}

// Selector nativo (Web Share con archivo), emulado, en una ventana de móvil
if (steps.includes('share') && !process.env.NO_WEBSHARE) {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 880 }, isMobile: true, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage(); const errs = [];
  await page.addInitScript(() => {
    window.__shared = [];
    Object.defineProperty(navigator, 'canShare', { value: (d) => !d || !d.files || d.files.every((f) => f.type === 'image/png'), configurable: true });
    Object.defineProperty(navigator, 'share', { value: async (d) => { window.__shared.push({ files: (d.files || []).map((f) => ({ name: f.name, type: f.type, size: f.size })), text: d.text, title: d.title }); }, configurable: true });
  });
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(`${base.replace(/\/$/, '')}/${hash}`, { waitUntil: 'load' }); await page.waitForSelector('.stage .slide'); await sleep(1500);
  await page.locator('.shr-btn').click();
  await waitFn(page, () => { const im = document.querySelector('.sh-img'); return im && !im.hidden && im.naturalWidth > 0; }, null, { timeout: 25000 });
  await page.screenshot({ path: join(out, 'webshare-hoja.png') });
  await page.locator('.sh-acts .sh-primary').click(); await sleep(800);
  const shared = await page.evaluate(() => window.__shared);
  if (shared.length !== 1 || shared[0].files[0]?.type !== 'image/png' || !/git-wrapped-.+\.png/.test(shared[0].files[0]?.name ?? '')) problems.push(`[webshare] el selector nativo no recibió el PNG: ${JSON.stringify(shared)}`);
  else console.log(`\nWeb Share (emulado): ${shared[0].files[0].name} ${shared[0].files[0].size} bytes, texto «${shared[0].text}»`);
  if (/#/.test(shared[0]?.text ?? '')) problems.push('[webshare] el texto compartido lleva un hash');
  await page.locator('.sh-ig .sh-primary').click(); await sleep(500);
  if ((await page.evaluate(() => window.__shared.length)) !== 2) problems.push('[webshare] el botón de Instagram no abre el selector nativo');
  for (const e of errs) problems.push(`[webshare] ${e}`);
  await ctx.close();
}

await browser.close();
writeFileSync(join(out, 'informe.txt'), `PROBLEMAS (${problems.length})\n${problems.join('\n')}\n\nNOTAS (${notes.length})\n${notes.join('\n')}\n`);
console.log(`\n${problems.length ? 'FALLAN' : 'TODO BIEN'}: ${problems.length} problemas, ${notes.length} notas. Informe en ${join(out, 'informe.txt')}`);
process.exit(problems.length ? 1 : 0);
