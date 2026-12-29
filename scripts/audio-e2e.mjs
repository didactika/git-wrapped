#!/usr/bin/env node
// Prueba de extremo a extremo de la música en un navegador real: solo suena dentro de la historia (Wrapped).
//   - Acceso, portada, trayectoria y administración: ni siquiera con un clic se crea un AudioContext.
//   - Historia: tras un gesto se crea uno, suena de verdad (se mide con un analizador), baja con la pausa, sigue al cambiar de pantalla y,
//     al salir, se cierra. Al volver a entrar, vuelve a sonar.
// No entra en la integración continua (necesita un navegador). Se ejecuta en Docker con la imagen de Playwright, sobre el sitio ya construido:
//
//   docker run --rm -v "<repo>:/w" -v wrapped-nm-audio:/w/node_modules -v wrapped-pw:/pw -w /w \
//     mcr.microsoft.com/playwright:v1.49.0-noble node scripts/audio-e2e.mjs [carpeta-del-sitio=dist-demo]
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const site = resolve(process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'dist-demo');
const root = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', { paths: ['/pw', root] }));
const port = 8099; const base = `http://localhost:${port}/`;
const server = spawn(process.execPath, [join(root, 'scripts/serve.mjs'), site, String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));

// Counts the audio contexts and taps the sound that reaches the speakers, so "it plays" is measured, not assumed.
const SPY = `(() => {
  const Orig = window.AudioContext; const st = { created: 0, closed: 0, states: [], peak: 0, window: [] }; window.__ac = st;
  window.AudioContext = class extends Orig { constructor(...a) { super(...a); st.created++; st.ctx = this; }
    close() { st.closed++; return super.close(); } };
  const conn = AudioNode.prototype.connect; const tapped = new WeakSet();
  AudioNode.prototype.connect = function (dest, ...rest) {
    const r = conn.call(this, dest, ...rest);
    if (dest instanceof AudioDestinationNode && !tapped.has(this)) { tapped.add(this); const an = this.context.createAnalyser(); an.fftSize = 2048; conn.call(this, an); st.an = an; st.buf = new Float32Array(2048);
      setInterval(() => { try { an.getFloatTimeDomainData(st.buf); let p = 0, q = 0; for (const v of st.buf) { p = Math.max(p, Math.abs(v)); q += v * v; } st.peak = Math.max(st.peak, p); st.window.push(Math.sqrt(q / st.buf.length)); if (st.window.length > 400) st.window.shift(); } catch {} }, 25); }
    return r;
  };
})()`;

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
await ctx.addInitScript(SPY);
const failures = []; const ok = (cond, msg) => { console.log(`${cond ? 'ok   ' : 'FALLA'} ${msg}`); if (!cond) failures.push(msg); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error' || /Refused|CSP|violat/i.test(m.text())) errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const st = () => page.evaluate(() => ({ created: window.__ac.created, closed: window.__ac.closed, state: window.__ac.ctx?.state ?? null }));
const rms = () => page.evaluate(() => { const w = window.__ac.window.slice(-40); return w.length ? w.reduce((a, b) => a + b, 0) / w.length : 0; });
const go = async (hash) => { await page.goto(`${base}${hash}`); await page.waitForSelector('#main', { timeout: 15000 }); await sleep(600); };

// 1) Outside the story: nothing, even with clicks and key presses.
for (const [name, hash] of [['acceso', '#/'], ['portada', '#/demo/person'], ['trayectoria', '#/demo/person/journey'], ['administración', '#/demo/admin'], ['administración (sincronización)', '#/demo/admin/sync']]) {
  await go(hash); await page.mouse.click(640, 400); await page.keyboard.press('Space'); await sleep(1500);
  const s = await st(); ok(s.created === 0, `${name}: ningún AudioContext (creados ${s.created})`);
}

// 2) Inside the story.
await go('#/demo/person'); await page.mouse.click(640, 120); await sleep(300);
await page.evaluate(() => { location.hash = '#/wrapped/2026'; }); await page.waitForSelector('.player', { timeout: 15000 });
await sleep(400); await page.mouse.click(640, 430); await sleep(2500);
let s = await st(); ok(s.created === 1, `historia: se crea un AudioContext tras un gesto (${s.created})`); ok(s.state === 'running', `historia: está en marcha (${s.state})`);
await sleep(2500); const peak = await page.evaluate(() => window.__ac.peak); ok(peak > 0.005, `historia: suena de verdad (pico del analizador ${peak.toFixed(3)})`); ok(peak < 0.7, `historia: sin pasarse (pico ${peak.toFixed(3)} < 0.7)`);
const loud = await rms();
// It follows the screens, and keeps sounding through all of them.
const levels = [];
for (let i = 0; i < 6; i++) { await page.keyboard.press('ArrowRight'); await sleep(2600); levels.push(await rms()); }
ok(levels.every((v) => v > 0.002), `historia: suena en todas las pantallas (RMS ${levels.map((v) => v.toFixed(3)).join(' ')})`);
ok((await st()).created === 1, 'historia: sigue siendo un único AudioContext al cambiar de pantalla');
// Pause: the music sits low but does not stop.
await page.click('[data-a="pp"]'); await sleep(2200); const lowered = await rms();
ok(lowered > 0.0005, `pausa: no se corta (RMS ${lowered.toFixed(4)})`); ok(lowered < loud * 0.75 || lowered < 0.02, `pausa: baja el volumen (antes ${loud.toFixed(4)}, después ${lowered.toFixed(4)})`);
await page.click('[data-a="pp"]'); await sleep(1500);
// Leaving fades out and closes the context.
await page.evaluate(() => { location.hash = '#/home'; }); await sleep(2500);
s = await st(); ok(s.closed === 1 && s.state === 'closed', `al salir: el AudioContext se cierra (cerrados ${s.closed}, estado ${s.state})`);
const after = await rms(); ok(after < 0.0005, `al salir: silencio (RMS ${after.toFixed(5)})`);
await page.mouse.click(640, 400); await sleep(800); ok((await st()).created === 1, 'portada tras salir: un clic no vuelve a crear audio');
// Coming back plays again.
await page.evaluate(() => { location.hash = '#/wrapped/2026'; }); await page.waitForSelector('.player', { timeout: 15000 }); await sleep(300); await page.mouse.click(640, 430); await sleep(3000);
s = await st(); ok(s.created === 2 && s.state === 'running', `al volver: suena otra vez (creados ${s.created}, ${s.state})`);
await page.evaluate(() => { location.hash = '#/admin'; }); await sleep(2500); s = await st(); ok(s.closed === 2, `administración tras la historia: cerrado (${s.closed})`);
ok(errors.length === 0, `consola sin errores ni violaciones de CSP${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);

await browser.close(); server.kill();
console.log(failures.length ? `\n${failures.length} fallos` : '\nTodo correcto');
process.exit(failures.length ? 1 : 0);
