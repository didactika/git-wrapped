#!/usr/bin/env node
// End-to-end test of the music in a real browser: it only plays inside the story (Wrapped).
//   - Sign-in, home, journey and administration: not even a click creates an AudioContext.
//   - Story: after a gesture one is created, it really sounds (measured with an analyser), drops on pause, goes on between screens and,
//     on leaving, closes. Coming back, it plays again.
// Not part of continuous integration (it needs a browser). It runs in Docker with the Playwright image, on a built site:
//
//   docker run --rm -v "<repo>:/w" -v wrapped-nm-audio:/w/node_modules -v wrapped-pw:/pw -w /w \
//     mcr.microsoft.com/playwright:v1.49.0-noble node --experimental-strip-types scripts/audio/audio-e2e.ts [site-folder=dist-demo] [--designs]
//
// With --designs it only checks that the design of the year reaches the music, which takes a few seconds.
import { resolve } from 'node:path';
import { chromiumFromVolume } from '../utils/playwright.ts';
import { spyOnAudio } from './spy.ts';
import { checkList } from '../utils/report.ts';
import { startServer } from '../utils/server.ts';
import { sleep } from '../utils/wait.ts';

const site = resolve(process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'dist-demo');
const chromium = chromiumFromVolume();
const port = 8099;
const base = `http://localhost:${port}/`;
const server = startServer(site, port);
await sleep(800);

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
await ctx.addInitScript(spyOnAudio);
const { failures, ok } = checkList();
const finish = async () => {
  await browser.close();
  server.kill();
  console.log(failures.length ? `\n${failures.length} failures` : '\nAll correct');
  process.exit(failures.length ? 1 : 0);
};

if (process.argv.includes('--designs')) {
  // The hum of the terminal has a line at 151 Hz that nothing of the first design plays.
  await ctx.addInitScript(() => {
    window.__hz = new Set();
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...a) {
      window.__hz.add(Math.round(this.frequency.value));
      return start.apply(this, a);
    };
  });
  for (const design of ['terminal', 'classic']) {
    const p = await ctx.newPage();
    const errs: string[] = [];
    p.on('pageerror', (e) => errs.push(String(e)));
    p.on('console', (m) => {
      if (m.type() === 'error') errs.push(m.text());
    });
    await p.goto(`${base}?design=${design}#/demo/person`);
    await p.waitForSelector('#main', { timeout: 15000 });
    await p.mouse.click(640, 120);
    await p.evaluate(() => {
      location.hash = '#/wrapped/2026';
    });
    await p.waitForSelector('.player', { timeout: 15000 });
    await sleep(400);
    await p.mouse.click(640, 430);
    await sleep(4000);
    const r = await p.evaluate(() => ({
      design: document.querySelector('[data-design]')?.getAttribute('data-design'),
      state: window.__ac.ctx?.state,
      peak: window.__ac.peak,
      hum: window.__hz.has(151),
    }));
    ok(
      r.design === design && r.state === 'running' && r.peak > 0.005,
      `${design}: the story wears it and sounds (${r.design}, ${r.state}, peak ${r.peak.toFixed(3)})`,
    );
    ok(
      r.hum === (design === 'terminal'),
      `${design}: ${r.hum ? 'the sound of the terminal' : 'not the sound of the terminal'}`,
    );
    ok(errs.length === 0, `${design}: console without errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`);
    await p.close();
  }
  await finish();
}
const errors: string[] = [];
const page = await ctx.newPage();
page.on('console', (m) => {
  if (m.type() === 'error' || /Refused|CSP|violat/i.test(m.text())) errors.push(m.text());
});
page.on('pageerror', (e) => errors.push(String(e)));
const st = () =>
  page.evaluate(() => ({
    created: window.__ac.created,
    closed: window.__ac.closed,
    state: window.__ac.ctx?.state ?? null,
  }));
const rms = () =>
  page.evaluate(() => {
    const w = window.__ac.window.slice(-40);
    return w.length ? w.reduce((a, b) => a + b, 0) / w.length : 0;
  });
const go = async (hash: string) => {
  await page.goto(`${base}${hash}`);
  await page.waitForSelector('#main', { timeout: 15000 });
  await sleep(600);
};

// 1) Outside the story: nothing, even with clicks and key presses.
for (const [name, hash] of [
  ['sign-in', '#/'],
  ['home', '#/demo/person'],
  ['journey', '#/demo/person/journey'],
  ['administration', '#/demo/admin'],
  ['administration (synchronisation)', '#/demo/admin/sync'],
]) {
  await go(hash);
  await page.mouse.click(640, 400);
  await page.keyboard.press('Space');
  await sleep(1500);
  const s = await st();
  ok(s.created === 0, `${name}: no AudioContext (created ${s.created})`);
}

// 2) Inside the story.
await go('#/demo/person');
await page.mouse.click(640, 120);
await sleep(300);
await page.evaluate(() => {
  location.hash = '#/wrapped/2026';
});
await page.waitForSelector('.player', { timeout: 15000 });
await sleep(400);
await page.mouse.click(640, 430);
await sleep(2500);
let s = await st();
ok(s.created === 1, `story: an AudioContext is created after a gesture (${s.created})`);
ok(s.state === 'running', `story: it is running (${s.state})`);
await sleep(2500);
const peak = await page.evaluate(() => window.__ac.peak);
ok(peak > 0.005, `story: it really sounds (analyser peak ${peak.toFixed(3)})`);
ok(peak < 0.7, `story: not too loud (peak ${peak.toFixed(3)} < 0.7)`);
const loud = await rms();
// It follows the screens, and keeps sounding through all of them.
const levels = [];
for (let i = 0; i < 6; i++) {
  await page.keyboard.press('ArrowRight');
  await sleep(2600);
  levels.push(await rms());
}
ok(
  levels.every((v) => v > 0.002),
  `story: it sounds on every screen (RMS ${levels.map((v) => v.toFixed(3)).join(' ')})`,
);
ok((await st()).created === 1, 'story: still a single AudioContext when the screen changes');
// Pause: the music sits low but does not stop.
await page.click('[data-a="pp"]');
await sleep(2200);
const lowered = await rms();
ok(lowered > 0.0005, `pause: it does not cut off (RMS ${lowered.toFixed(4)})`);
ok(
  lowered < loud * 0.75 || lowered < 0.02,
  `pause: the volume drops (before ${loud.toFixed(4)}, after ${lowered.toFixed(4)})`,
);
await page.click('[data-a="pp"]');
await sleep(1500);
// Leaving fades out and closes the context.
await page.evaluate(() => {
  location.hash = '#/home';
});
await sleep(2500);
s = await st();
ok(
  s.closed === 1 && s.state === 'closed',
  `on leaving: the AudioContext closes (closed ${s.closed}, state ${s.state})`,
);
const after = await rms();
ok(after < 0.0005, `on leaving: silence (RMS ${after.toFixed(5)})`);
await page.mouse.click(640, 400);
await sleep(800);
ok((await st()).created === 1, 'home after leaving: a click does not create audio again');
// Coming back plays again.
await page.evaluate(() => {
  location.hash = '#/wrapped/2026';
});
await page.waitForSelector('.player', { timeout: 15000 });
await sleep(300);
await page.mouse.click(640, 430);
await sleep(3000);
s = await st();
ok(s.created === 2 && s.state === 'running', `coming back: it plays again (created ${s.created}, ${s.state})`);
await page.evaluate(() => {
  location.hash = '#/admin';
});
await sleep(2500);
s = await st();
ok(s.closed === 2, `administration after the story: closed (${s.closed})`);
ok(
  errors.length === 0,
  `console without errors or CSP violations${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`,
);

await finish();
