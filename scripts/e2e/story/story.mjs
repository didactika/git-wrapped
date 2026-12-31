#!/usr/bin/env node
// End-to-end test of the story player with Playwright (Chromium): walks every screen, its details
// and the share sheet at several widths, in light and dark, and fails on console errors, violations of the content
// security policy (CSP), failed requests, sideways scroll or content outside the stage. In the panels the close button
// overlaps neither the scroll bar (shown, as in a real browser) nor the title; on computers the screen strip fits whole and
// the stage takes at least 75 % of the window height. One page resized many times ends up like a page opened at each size.
// Keeps a screenshot of each step.
//
//   node scripts/dev/serve.mjs dist-demo 8080 &
//   PW_MODULE=/path/to/node_modules/playwright node scripts/e2e/story/story.mjs http://localhost:8080 out
//
// Options (environment variables): LOCALE=es-ES  VP=1440,420  SCHEME=light,dark  STEPS=slides,detail,share,touch,resize  DESIGNS=classic,magazine,terminal  SLIDES=0,3,5  TOUCH=360x640,800x360  SHARD=1/3 (the share step: one screen in three)  HASH=#/demo/person/wrapped/2026
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [base, out = 'e2e-out'] = process.argv.slice(2);
if (!base) {
  console.error('Usage: node scripts/e2e/story/story.mjs <url> [folder]');
  process.exit(2);
}
const pwDir = process.env.PW_MODULE ?? '/usr/local/lib/node_modules/playwright';
const pw = await import(pathToFileURL(join(pwDir, 'index.mjs')).href);
const { chromium } = pw.default ?? pw;

const env = (k, d) =>
  (process.env[k] ?? d)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
const VIEWPORTS = {
  2560: [2560, 1440],
  1920: [1920, 1080],
  1440: [1440, 900],
  1366: [1366, 768],
  1280: [1280, 720],
  1024: [1024, 768],
  768: [768, 1024],
  420: [420, 880],
  360: [360, 740],
};
/** Computer windows where the stage must use the height, and the share of it that it must take. */
const PC = [1024, 1280, 1366, 1440, 1920, 2560];
const STAGE_SHARE = 0.75;
const vps = env('VP', '1440,1024,768,420,360');
const schemes = env('SCHEME', 'light,dark');
const steps = env('STEPS', 'slides,detail,share,touch,resize');
const only = process.env.SLIDES ? env('SLIDES', '').map(Number) : null;
const [shard, shards] = (process.env.SHARD || '1/1').split('/').map(Number);
const hash = process.env.HASH ?? '#/demo/person/wrapped/2026';
const FORMATS = { story: [1080, 1920], post: [1080, 1350], square: [1080, 1080] };

const problems = [];
const notes = [];
const fail = (cfg, msg) => {
  problems.push(`[${cfg}] ${msg}`);
  console.log(`  FAIL ${msg}`);
};
const note = (cfg, msg) => {
  notes.push(`[${cfg}] ${msg}`);
  console.log(`  note ${msg}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Waits for a function of the page to return something truthy, without evaluating text in the page (the security policy does not allow it). */
async function waitFn(page, fn, _arg, { timeout = 15000 } = {}) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await page.evaluate(fn, _arg)) return;
    await sleep(150);
  }
  throw new Error('timed out');
}
/** Waits until nothing of the open sheet is still moving: its entrance and the change of level. */
const still = (page) =>
  waitFn(
    page,
    () =>
      !document
        .querySelector('.dt-layer')
        ?.getAnimations({ subtree: true })
        .some((a) => a.playState === 'running' && a.effect.getComputedTiming().endTime < 10000),
    null,
    { timeout: 8000 },
  ).catch(() => {});
/**
 * Presses with the endless animations of the screen held at their first frame. The pulsing ring of `net` crosses the closest
 * collaborator for part of each cycle and takes the press meant for it (a fault of the player, not of this test).
 */
async function press(page, target, cfg) {
  // Said in the log whenever it happens, so that the fault stays in sight.
  const over = await target.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return el.contains(top) ? null : top?.getAttribute('class');
  });
  if (over === 'pulse') note(cfg, 'net: the pulsing ring is over the closest collaborator and would take a press');
  const loops = (run) =>
    page.evaluate((run) => {
      for (const a of document.querySelector('.stage .slide.on').getAnimations({ subtree: true }))
        if (a.effect.getComputedTiming().iterations === Infinity) {
          if (run) a.play();
          else {
            a.pause();
            a.currentTime = 0;
          }
        }
    }, run);
  await loops(false);
  try {
    await target.click({ force: true });
  } finally {
    await loops(true);
  }
}
/** Whether whatever matches leaves the page. */
const gone = (page, selector) =>
  page
    .locator(selector)
    .first()
    .waitFor({ state: 'detached', timeout: 8000 })
    .then(
      () => true,
      () => false,
    );
const browser = await chromium.launch({
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--no-sandbox',
  ],
  ignoreDefaultArgs: ['--hide-scrollbars'],
});

for (const vp of vps)
  for (const scheme of schemes) {
    const [width, height] = VIEWPORTS[vp] ?? [Number(vp), 800];
    const cfg = `${vp}-${scheme}`;
    const dir = join(out, cfg);
    mkdirSync(dir, { recursive: true });
    console.log(`\n== ${cfg} (${width}x${height})`);
    const mobile = width < 600;
    const ctx = await browser.newContext({
      viewport: { width, height },
      colorScheme: scheme,
      deviceScaleFactor: 1,
      isMobile: mobile,
      hasTouch: mobile,
      acceptDownloads: true,
      ...(process.env.LOCALE ? { locale: process.env.LOCALE } : {}),
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    const page = await ctx.newPage();
    {
      const orig = page.screenshot.bind(page);
      page.screenshot = (o) => orig({ caret: 'initial', ...o });
    }
    await page.addInitScript(() => {
      window.__csp = [];
      addEventListener('securitypolicyviolation', (e) =>
        window.__csp.push(
          `${e.violatedDirective} ${e.blockedURI} ${e.sourceFile}:${e.lineNumber}:${e.columnNumber} ${String(e.sample).slice(0, 80)}`,
        ),
      );
    });
    const errs = [];
    page.on('console', (m) => {
      if (m.type() === 'error' || (m.type() === 'warning' && /Refused|CSP|Content Security/i.test(m.text())))
        errs.push(`${m.type()}: ${m.text()}`);
    });
    page.on('pageerror', (e) => errs.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => errs.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
    page.on('response', (r) => {
      if (r.status() >= 400) errs.push(`http ${r.status()}: ${r.url()}`);
    });
    const flush = (where) => {
      for (const e of errs.splice(0)) fail(cfg, `${where}: ${e}`);
    };

    await page.goto(`${base.replace(/\/$/, '')}/${hash}`, { waitUntil: 'load' });
    // A story that never comes says what the page was doing, not only that the wait ran out.
    await page.waitForSelector('.stage .slide', { timeout: 20000 }).catch(async (e) => {
      flush('load');
      console.log(
        `  the page at ${page.url()}: ${await page.evaluate(() => document.querySelector('#app')?.innerText.slice(0, 300))}`,
      );
      await page.screenshot({ path: join(dir, 'no-story.png') });
      throw e;
    });
    await sleep(1200);
    // landscape composition (tablet and desktop) and panels on one side (desktop only)
    const wide = await page.evaluate(() => document.querySelector('.stage')?.dataset.mode === 'wide');
    const desk = await page.evaluate(() => document.querySelector('.stage')?.dataset.size === 'desk');
    const count = await page.evaluate(() => document.querySelectorAll('.stage .slide').length);
    console.log(`  mode ${desk ? 'desktop' : wide ? 'tablet' : 'phone'}, ${count} screens`);

    // The story advances by itself: where it is gets checked after each step and at the end, without assuming how many remain.
    const current = () =>
      page.evaluate(() => [...document.querySelectorAll('.stage .slide')].findIndex((s) => s.classList.contains('on')));
    const goto = async (i) => {
      // If already on it, its clock may be about to expire: leave and come back.
      if ((await current()) === i) {
        if (wide) await page.click(`.th[data-go="${i ? 0 : 1}"]`);
        else await page.locator(`.ctrl [data-a="${i ? 'prev' : 'next'}"]`).dispatchEvent('click');
        await sleep(200);
      }
      for (let attempt = 0; attempt < 4; attempt++) {
        if (wide) await page.click(`.th[data-go="${i}"]`);
        else
          for (let n = 0, cur = await current(); cur !== i && n < 60; n++, cur = await current()) {
            await page.locator(`.ctrl [data-a="${cur < i ? 'next' : 'prev'}"]`).dispatchEvent('click');
            await sleep(200);
          }
        await sleep(2500);
        if ((await current()) === i) break;
      }
      if ((await current()) !== i) fail(cfg, `could not reach screen ${i}`);
      // with the pointer on it the story waits: it does not advance in the middle of a screenshot or a touch
      const box = await page.locator('.stage').boundingBox();
      if (box) await page.mouse.move(box.x + 4, box.y + box.height / 2);
      // the transition between screens has finished
      await waitFn(
        page,
        () =>
          !document.querySelector('.stage .slide.prev') &&
          !document
            .querySelector('.stage .slide.on')
            ?.getAnimations()
            .some((a) => /^(wipe|tr-)/.test(a.animationName ?? '') && a.playState === 'running'),
        null,
        { timeout: 8000 },
      ).catch(() => {});
    };
    /** Elements of the screen that end up under the side panel. */
    const covered = () =>
      page.evaluate(() => {
        const sheet = document.querySelector('.dt-side .dt-sheet');
        if (!sheet) return [];
        const q = sheet.getBoundingClientRect();
        const slide = document.querySelector('.stage .slide.on');
        const out = [];
        for (const el of slide.querySelectorAll('.pane *')) {
          if (el.closest('.odo') || el.tagName === 'defs') continue;
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          const r = el.getBoundingClientRect();
          // The print keeps turning: the box of the turned square grows, what is drawn on it is a circle as wide as the canvas.
          const stage = document.querySelector('.stage');
          const scale = stage.getBoundingClientRect().width / stage.offsetWidth;
          const right = el.matches('canvas.print') ? r.left + r.width / 2 + (el.offsetWidth * scale) / 2 : r.right;
          if (r.width && r.height && right > q.left + 1)
            out.push(
              `${el.tagName.toLowerCase()}.${String(el.className?.baseVal ?? el.className).split(' ')[0]} ${Math.round(right - q.left)}px`,
            );
        }
        return out.slice(0, 4);
      });
    /** Contrast between text and background of the main button of the sheet, at rest, under the pointer and with focus. */
    const contrast = async (where) => {
      const btn = page.locator('.dt-sheet .sh-primary:visible').first();
      if (!(await btn.count())) return;
      const read = () =>
        btn.evaluate((b) => {
          const cv = document.createElement('canvas');
          cv.width = cv.height = 1;
          const g = cv.getContext('2d', { willReadFrequently: true });
          const px = (c) => {
            g.clearRect(0, 0, 1, 1);
            g.fillStyle = c;
            g.fillRect(0, 0, 1, 1);
            return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3);
          };
          const lum = (c) =>
            px(c)
              .map((v) => v / 255)
              .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
              .reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
          const cs = getComputedStyle(b);
          const a = lum(cs.color);
          const c = lum(cs.backgroundColor);
          return (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05);
        });
      for (const [state, act] of [
        ['reposo', async () => {}],
        ['puntero', () => btn.hover()],
        ['foco', () => btn.focus()],
      ]) {
        await act();
        await sleep(350);
        const k = await read();
        if (k < 4.5) fail(cfg, `${where}: contrast of the main button (${state}) ${k.toFixed(2)}`);
      }
    };
    const info = (i) =>
      page.evaluate((i) => {
        const s = document.querySelectorAll('.stage .slide')[i];
        const stage = document.querySelector('.stage').getBoundingClientRect();
        const bad = [];
        const mode = document.querySelector('.stage').dataset.mode;
        // The visible part of an element: what is left after clipping it with the ancestors that hide overflow (up to the screen, not including it).
        const visible = (el) => {
          let r = el.getBoundingClientRect();
          let l = r.left,
            t = r.top,
            rr = r.right,
            b = r.bottom;
          for (let p = el.parentElement; p && p !== s; p = p.parentElement) {
            const o = getComputedStyle(p);
            if (o.overflowX !== 'visible' || o.overflowY !== 'visible') {
              const q = p.getBoundingClientRect();
              l = Math.max(l, q.left);
              t = Math.max(t, q.top);
              rr = Math.min(rr, q.right);
              b = Math.min(b, q.bottom);
            }
          }
          return rr > l && b > t ? { l, t, r: rr, b } : null;
        };
        for (const el of s.querySelectorAll('*')) {
          if (
            el.closest('.bgfx') ||
            el.closest('.conf') ||
            el.classList.contains('conf') ||
            el.tagName === 'defs' ||
            el.tagName === 'textPath' ||
            el.closest('.odo')
          )
            continue;
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          if (el.closest('.ring') && s.classList.contains('sl-open') && mode === 'narrow') continue;
          const v = visible(el);
          if (!v) continue;
          if (v.l < stage.left - 2 || v.r > stage.right + 2 || v.t < stage.top - 2 || v.b > stage.bottom + 2)
            bad.push(
              `${el.tagName.toLowerCase()}.${String(el.className?.baseVal ?? el.className).split(' ')[0]} outside the stage (${Math.round(v.l - stage.left)},${Math.round(v.t - stage.top)} ${Math.round(v.r - v.l)}x${Math.round(v.b - v.t)})`,
            );
        }
        // cut text: an element with text whose content is wider than its box and is not seen whole
        for (const el of s.querySelectorAll('.say,.mega,.h2,.arch,.huge,.unit,.foot,.k')) {
          if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow !== 'visible')
            bad.push(`cut text in ${el.className}`);
        }
        let fill = null;
        if (mode === 'wide') {
          const pv = s.querySelector('.pv');
          if (pv) {
            const pr = pv.getBoundingClientRect();
            let l = 1e9,
              t = 1e9,
              rr = -1e9,
              b = -1e9;
            for (const el of pv.children) {
              const r = el.getBoundingClientRect();
              if (r.width && r.height) {
                l = Math.min(l, r.left);
                t = Math.min(t, r.top);
                rr = Math.max(rr, r.right);
                b = Math.max(b, r.bottom);
              }
            }
            fill = Math.round((((rr - l) * (b - t)) / (pr.width * pr.height)) * 100);
          }
        }
        return {
          bad,
          fill,
          scrollX: document.documentElement.scrollWidth - innerWidth,
          scrollY: document.documentElement.scrollHeight - innerHeight,
        };
      }, i);

    /** The moving background covers the whole screen with the pointer in each corner of the stage. */
    const edgesCovered = async (name) => {
      const st = await page.locator('.stage').boundingBox();
      for (const [fx, fy] of [
        [0.005, 0.005],
        [0.995, 0.005],
        [0.005, 0.995],
        [0.995, 0.995],
      ]) {
        await page.mouse.move(st.x + st.width * fx, st.y + st.height * fy);
        await sleep(500);
        const gap = await page.evaluate(() => {
          const s = document.querySelector('.stage .slide.on');
          const a = s.getBoundingClientRect();
          const b = s.querySelector('.bgfx').getBoundingClientRect();
          return Math.max(b.left - a.left, b.top - a.top, a.right - b.right, a.bottom - b.bottom);
        });
        if (gap > 0) {
          fail(cfg, `${name}: the background leaves a strip of ${gap.toFixed(1)}px with the pointer at ${fx},${fy}`);
          break;
        }
      }
    };
    /** On phones the hint goes over the screen: opaque background and AA contrast. */
    const capContrast = async (name) => {
      const k = await page.evaluate(() => {
        const c = document.querySelector('.cap');
        if (!c || !c.textContent) return null;
        const cv = document.createElement('canvas');
        cv.width = cv.height = 1;
        const g = cv.getContext('2d', { willReadFrequently: true });
        const px = (v) => {
          g.clearRect(0, 0, 1, 1);
          g.fillStyle = v;
          g.fillRect(0, 0, 1, 1);
          return [...g.getImageData(0, 0, 1, 1).data];
        };
        const lum = (d) =>
          d
            .slice(0, 3)
            .map((v) => v / 255)
            .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
            .reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
        const cs = getComputedStyle(c);
        const bg = px(cs.backgroundColor);
        const a = lum(px(cs.color));
        const b = lum(bg);
        return bg[3] < 255 ? 0 : (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      });
      if (k !== null && k < 4.5) fail(cfg, `${name}: contrast of the hint ${k.toFixed(2)}`);
    };
    /** No figure of a sheet breaks into two lines or leaves its card. */
    const wholeNumbers = async (name) => {
      await sleep(900); /* the change of level slides the view and the figures count from zero: measured when done */
      const bad = await page.evaluate(() =>
        [...document.querySelectorAll('.dt-sheet .dt-num,.dt-sheet .dt-rv,.dt-sheet .dt-pv')]
          .filter((e) => {
            const r = document.createRange();
            r.selectNodeContents(e);
            const tops = new Set([...r.getClientRects()].filter((q) => q.width).map((q) => Math.round(q.top / 6)));
            const box = (e.closest('.dt-m') ?? e.parentElement).getBoundingClientRect();
            const q = e.getBoundingClientRect();
            const sheet = e.closest('.dt-scroll').getBoundingClientRect();
            return (
              tops.size > 1 ||
              (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0) ||
              q.right > box.right + 1 ||
              box.right > sheet.right + 1
            );
          })
          .map((e) => e.textContent),
      );
      if (bad.length) fail(cfg, `${name}: figures split or out of place: ${bad.slice(0, 4).join(' | ')}`);
    };

    /** The head is fixed: the close button overlaps neither the scrolling body (nor its bar) nor the title, and can be clicked. */
    const closeButton = async (name) => {
      const bad = await page.evaluate(() => {
        const x = document.querySelector('.dt-sheet .dt-x');
        const sc = document.querySelector('.dt-sheet .dt-scroll');
        const title = document.querySelector('.dt-sheet .dt-title');
        if (!x || !sc || !title) return ['the close button, the body or the title is missing'];
        const a = x.getBoundingClientRect();
        const meets = (b) =>
          a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
        const out = [];
        const s = sc.getBoundingClientRect();
        if (meets(s))
          out.push(
            `the close button overlaps the scrolling body (button ${Math.round(a.top)}-${Math.round(a.bottom)}, body from ${Math.round(s.top)})`,
          );
        if (meets(title.getBoundingClientRect())) out.push('the close button overlaps the title');
        if (sc.contains(title)) out.push('the title scrolls with the body');
        if (document.elementFromPoint(a.left + a.width / 2, a.top + a.height / 2)?.closest('.dt-x') !== x)
          out.push('the close button is covered');
        return out;
      });
      for (const b of bad) fail(cfg, `${name}: ${b}`);
    };
    /** The screen strip: every segment fits without scrolling, can be clicked and shows its name without moving the strip. */
    const strip = async () => {
      const r = await page.evaluate(() => {
        const rail = document.querySelector('.rail');
        const box = rail.querySelector('.rail-in');
        const q = box.getBoundingClientRect();
        const st = document.querySelector('.stage').getBoundingClientRect();
        const th = [...box.querySelectorAll('.th')].map((e) => ({
          r: e.getBoundingClientRect(),
          bar: e.querySelector('.tb').getBoundingClientRect().height,
          on: e.classList.contains('on'),
        }));
        return {
          over: box.scrollWidth - box.clientWidth,
          outside: th.filter((t) => t.r.left < q.left - 0.5 || t.r.right > q.right + 0.5).length,
          hit: Math.min(...th.map((t) => t.r.height)),
          width: Math.min(...th.map((t) => t.r.width)),
          bar: Math.min(...th.map((t) => t.bar)),
          maxBar: Math.max(...th.map((t) => t.bar)),
          inStage: q.left >= st.left - 1 && q.right <= st.right + 1,
          height: rail.getBoundingClientRect().height,
        };
      });
      if (r.over > 0 || r.outside) fail(cfg, `strip does not fit: ${r.over}px over and ${r.outside} segments outside`);
      if (!r.inStage) fail(cfg, 'the strip is wider than the stage');
      if (r.hit < 24 || r.bar < 4 || r.maxBar > 10.5 || r.height > 32)
        fail(cfg, `strip: hit area ${r.hit}px, bar ${r.bar}-${r.maxBar}px, height ${r.height}px`);
      if (r.width < 24) note(cfg, `segments are ${r.width.toFixed(1)}px wide`);
      for (const k of [0, -1]) {
        const th = page.locator('.rail .th').nth(k);
        const before = await th.boundingBox();
        await th.hover();
        await sleep(250);
        const tip = await th.locator('.tt').evaluate((e) => {
          const q = e.getBoundingClientRect();
          return { shown: getComputedStyle(e).visibility === 'visible', in: q.left >= 0 && q.right <= innerWidth };
        });
        const after = await th.boundingBox();
        if (!tip.shown || !tip.in) fail(cfg, `strip: the label of segment ${k} is not fully visible`);
        if (Math.abs(after.y - before.y) > 0.5 || Math.abs(after.x - before.x) > 0.5)
          fail(cfg, 'strip: something moves on hover');
        if (k === 0) await page.screenshot({ path: join(dir, 'strip.png') });
      }
      await page.mouse.move(0, 0);
    };
    if (wide) await strip();

    const idxs = [...Array(count).keys()].filter((i) => !only || only.includes(i));
    if (steps.includes('slides')) {
      for (const i of idxs) {
        await goto(i);
        let r = await info(i);
        if (r.bad.length) {
          await sleep(2500);
          r = await info(i);
        } /* on a loaded machine an animation may take longer: measured again */
        const name = await page.evaluate(
          (i) => document.querySelectorAll('.stage .slide')[i].className.match(/sl-(\w+)/)[1],
          i,
        );
        await page.screenshot({ path: join(dir, `s${String(i).padStart(2, '0')}-${name}.png`) });
        if (r.scrollX > 0) fail(cfg, `${name}: sideways scroll of ${r.scrollX}px`);
        if (wide && r.scrollY > 4) note(cfg, `${name}: the page overflows ${r.scrollY}px vertically`);
        for (const b of r.bad) fail(cfg, `${name}: ${b}`);
        if (r.fill !== null && r.fill < 40) note(cfg, `${name}: the visual takes only ${r.fill} % of its part`);
        await edgesCovered(name);
        if (mobile) await capContrast(name);
        flush(`screen ${name}`);
      }
    }

    if (steps.includes('slides') && !only) {
      if (wide) {
        const small = await page.evaluate(
          () =>
            [...document.querySelectorAll('.rail .rl,.rail .tt')].filter(
              (e) => parseFloat(getComputedStyle(e).fontSize) < 12,
            ).length,
        );
        if (small) fail(cfg, `the index has ${small} texts under 12px`);
      }
      // the last screen stays: the story does not start over by itself
      await goto(count - 1);
      await page.mouse.move(0, 0);
      await sleep(9500);
      if ((await current()) !== count - 1) fail(cfg, 'the story started over by itself at the end');
    }

    if (steps.includes('detail')) {
      for (const i of idxs) {
        await goto(i);
        const name = await page.evaluate(
          (i) => document.querySelectorAll('.stage .slide')[i].className.match(/sl-(\w+)/)[1],
          i,
        );
        const keys = await page.evaluate(
          (i) => [
            ...new Set(
              [...document.querySelectorAll('.stage .slide')[i].querySelectorAll('[data-d]')].map((e) => e.dataset.d),
            ),
          ],
          i,
        );
        if (!keys.length) continue;
        // the "see more" button if there is one; otherwise, the first pressable element
        const pk = page.locator('.stage .slide.on [data-d].pk');
        const el = (await pk.count()) ? pk.first() : page.locator('.stage .slide.on [data-d]').first();
        const more = page.locator('.stage .slide.on .dtl[data-d]').first();
        const target = (await more.count()) ? more : el;
        await target.scrollIntoViewIfNeeded().catch(() => {});
        await press(page, target, cfg).catch((e) => fail(cfg, `${name}: could not press: ${e.message.split('\n')[0]}`));
        if (
          !(await page
            .locator('.dt-layer')
            .waitFor({ timeout: 15000 })
            .then(
              () => true,
              () => false,
            ))
        ) {
          fail(cfg, `${name}: the detail did not open`);
          continue;
        }
        await still(page);
        await page.screenshot({ path: join(dir, `d${String(i).padStart(2, '0')}-${name}.png`) });
        const geo = await page.evaluate(() => {
          const st = document.querySelector('.stage').getBoundingClientRect();
          const sh = document.querySelector('.dt-sheet').getBoundingClientRect();
          const side = !!document.querySelector('.dt-side');
          return {
            side,
            inside:
              sh.left >= st.left - 1 && sh.right <= st.right + 1 && sh.top >= st.top - 1 && sh.bottom <= st.bottom + 1,
            sx: document.documentElement.scrollWidth - innerWidth,
            stageW: Math.round(st.width),
          };
        });
        if (geo.side && !geo.inside) fail(cfg, `${name}: the detail sheet leaves the stage`);
        if (desk && !geo.side) fail(cfg, `${name}: on desktop the detail should be a side panel`);
        if (!desk && geo.side) fail(cfg, `${name}: on phone and tablet the detail should be a bottom sheet`);
        if (desk) {
          for (const c of await covered()) fail(cfg, `${name}: the panel covers ${c}`);
        }
        if (geo.sx > 0) fail(cfg, `${name}: sideways scroll with the detail open`);
        await closeButton(name);
        await wholeNumbers(name);
        if (desk) await edgesCovered(`${name} with panel`);
        // one level more: the first pressable row of the detail
        const to = page.locator('.dt-sheet [data-to]').first();
        if (await to.count()) {
          await to.scrollIntoViewIfNeeded().catch(() => {});
          await to.click({ force: true });
          await still(page);
          await closeButton(`${name} (2)`);
          await wholeNumbers(`${name} (2)`);
          await page.screenshot({ path: join(dir, `d${String(i).padStart(2, '0')}-${name}-2.png`) });
        }
        await page.keyboard.press('Escape');
        if (!(await gone(page, '.dt-layer'))) fail(cfg, `${name}: Escape did not close the detail`);
        if (!(await gone(page, '.stage.paneled')))
          fail(cfg, `${name}: the screen does not get its width back on closing`);
        flush(`detail ${name}`);
      }
    }

    if (steps.includes('share')) {
      const shareIdx =
        only ?? [...Array(count).keys()].filter((i) => vp === '1440' || [0, 1, 11, 19, 21, count - 1].includes(i));
      const mine = shareIdx.filter((_, k) => k % shards === shard - 1);
      for (const i of mine) {
        await goto(i);
        const name = await page.evaluate(
          (i) => document.querySelectorAll('.stage .slide')[i].className.match(/sl-(\w+)/)[1],
          i,
        );
        await page.locator('.shr-btn[data-a="share"]').click();
        try {
          await waitFn(
            page,
            () => {
              const im = document.querySelector('.sh-img');
              return im && !im.hidden && im.complete && im.naturalWidth > 0;
            },
            null,
            { timeout: 25000 },
          );
        } catch {
          fail(cfg, `${name}: the image to share was never made`);
          await page.screenshot({ path: join(dir, `h${String(i).padStart(2, '0')}-${name}-error.png`) });
          flush(`share ${name}`);
          await page.keyboard.press('Escape');
          await sleep(500);
          continue;
        }
        await sleep(600);
        const fmts = vp === '1440' || only ? ['story', 'post', 'square'] : ['story'];
        for (const f of fmts) {
          await page.click(`.sh-opt[data-fmt="${f}"]`).catch(() => {});
          try {
            await waitFn(
              page,
              (h) => {
                const im = document.querySelector('.sh-img');
                return im && !im.hidden && im.complete && im.naturalHeight === h;
              },
              FORMATS[f][1],
              { timeout: 25000 },
            );
          } catch {
            /* reported below with the real measurement */
          }
          await sleep(400);
          const dims = await page.evaluate(() => {
            const im = document.querySelector('.sh-img');
            return [im.naturalWidth, im.naturalHeight];
          });
          if (dims[0] !== FORMATS[f][0] || dims[1] !== FORMATS[f][1])
            fail(cfg, `${name}/${f}: the image is ${dims.join('x')} and should be ${FORMATS[f].join('x')}`);
          await page.screenshot({ path: join(dir, `h${String(i).padStart(2, '0')}-${name}-${f}.png`) });
          if (vp === '1440' || only) {
            // keeps the image just as it would be shared
            const b64 = await page.evaluate(() => {
              const im = document.querySelector('.sh-img');
              const c = document.createElement('canvas');
              c.width = im.naturalWidth;
              c.height = im.naturalHeight;
              c.getContext('2d').drawImage(im, 0, 0);
              return c.toDataURL('image/png').split(',')[1];
            });
            writeFileSync(join(dir, `img${String(i).padStart(2, '0')}-${name}-${f}.png`), Buffer.from(b64, 'base64'));
          }
        }
        const geo = await page.evaluate(() => {
          const st = document.querySelector('.stage').getBoundingClientRect();
          const sh = document.querySelector('.dt-sheet').getBoundingClientRect();
          const side = !!document.querySelector('.dt-side');
          return {
            side,
            inside:
              sh.left >= st.left - 1 && sh.right <= st.right + 1 && sh.top >= st.top - 1 && sh.bottom <= st.bottom + 1,
            sx: document.documentElement.scrollWidth - innerWidth,
          };
        });
        if (geo.side && !geo.inside) fail(cfg, `${name}: the share sheet leaves the stage`);
        if (desk) {
          for (const c of await covered()) fail(cfg, `${name}: the share sheet covers ${c}`);
        }
        await closeButton(`${name} (share)`);
        await contrast(name);
        if (geo.sx > 0) fail(cfg, `${name}: sideways scroll with the share sheet`);
        if (i === mine[0]) {
          // links: they carry the site and nothing personal
          const links = await page.evaluate(() => [...document.querySelectorAll('.sh-net')].map((a) => a.href));
          if (links.length !== 6) fail(cfg, `expected 6 networks and found ${links.length}`);
          const site = await page.evaluate(() => location.origin + location.pathname);
          for (const l of links) {
            if (!decodeURIComponent(l).includes(site)) fail(cfg, `a link does not carry the site: ${l.slice(0, 80)}`);
            if (/#|demo/i.test(decodeURIComponent(l).replace(site, '')))
              fail(cfg, `a link carries personal data: ${l.slice(0, 120)}`);
          }
          // descargar
          const [dl] = await Promise.all([
            page.waitForEvent('download', { timeout: 15000 }).catch(() => null),
            page.locator('.sh-acts .sh-btn:has-text("PNG"), .sh-acts .sh-btn:has-text("Descargar")').first().click(),
          ]);
          if (!dl) fail(cfg, 'the download did not start');
          else {
            await dl.saveAs(join(dir, `dl-${dl.suggestedFilename()}`));
            if (!/^git-wrapped-.+\.png$/.test(dl.suggestedFilename()))
              fail(cfg, `odd download name: ${dl.suggestedFilename()}`);
          }
          // copiar al portapapeles
          if (await page.locator('.sh-acts .sh-btn:has-text("Copy"), .sh-acts .sh-btn:has-text("Copiar")').count()) {
            await page
              .locator('.sh-acts .sh-btn:has-text("Copy"), .sh-acts .sh-btn:has-text("Copiar")')
              .first()
              .click();
            await sleep(900);
            const clip = await page.evaluate(async () => {
              try {
                const items = await navigator.clipboard.read();
                return items.map((it) => it.types.join('+')).join(',');
              } catch (e) {
                return 'error ' + e.message;
              }
            });
            if (!/image\/png/.test(clip)) fail(cfg, `the clipboard does not have the image: ${clip}`);
          } else note(cfg, 'no copy button (the browser does not support ClipboardItem)');
          await page.screenshot({ path: join(dir, `h${String(i).padStart(2, '0')}-${name}-acciones.png`) });
        }
        await page.keyboard.press('Escape');
        await sleep(1300);
        const open = await page.evaluate(() =>
          [...document.querySelectorAll('.dt-layer')].map(
            (l) => `${l.className}; foco ${document.activeElement?.tagName}.${document.activeElement?.className}`,
          ),
        );
        if (open.length) fail(cfg, `${name}: Escape did not close the share sheet: ${open.join()}`);
        flush(`share ${name}`);
      }
      // without waiting: opening and closing fast leaves nothing hanging
      await page.keyboard.press('s');
      await sleep(150);
      await page.keyboard.press('Escape');
      await page
        .locator('.dt-layer')
        .waitFor({ state: 'detached', timeout: 8000 })
        .catch(() => {}); /* on a loaded machine closing takes longer */
      const left = await page.evaluate(() =>
        [...document.querySelectorAll('.dt-layer')].map(
          (l) => l.className + ' foco=' + document.activeElement?.tagName + '.' + document.activeElement?.className,
        ),
      );
      if (left.length) fail(cfg, `opening and closing at once leaves the sheet open: ${left.join()}`);
      const csp = (await page.evaluate(() => window.__csp)).filter((c) => !/^script-src eval \S+:\d+:\d+ *$/.test(c));
      /* the zod probe (new Function) is caught and runs nothing */ for (const c of csp)
        fail(cfg, `CSP violation: ${c}`);
    }
    await ctx.close();
  }

// The stage uses the window at every computer size, and the page does not have to scroll.
if (steps.includes('slides') && !process.env.NO_SIZES) {
  console.log('\n== stage size');
  for (const vp of PC) {
    const [width, height] = VIEWPORTS[vp];
    const cfg = `${width}x${height}`;
    const ctx = await browser.newContext({
      viewport: { width, height },
      ...(process.env.LOCALE ? { locale: process.env.LOCALE } : {}),
    });
    const page = await ctx.newPage();
    await page.goto(`${base.replace(/\/$/, '')}/${hash}`, { waitUntil: 'load' });
    await page.waitForSelector('.stage .slide', { timeout: 20000 });
    await sleep(2500);
    const g = await page.evaluate(() => {
      const st = document.querySelector('.stage').getBoundingClientRect();
      return {
        w: Math.round(st.width),
        h: Math.round(st.height),
        share: st.height / innerHeight,
        sx: document.documentElement.scrollWidth - innerWidth,
        sy: document.documentElement.scrollHeight - innerHeight,
        over: document.querySelector('.rail-in').scrollWidth - document.querySelector('.rail-in').clientWidth,
      };
    });
    console.log(`  ${cfg}: stage ${g.w}x${g.h}, ${(g.share * 100).toFixed(1)} % of the height`);
    if (g.share < STAGE_SHARE)
      fail(cfg, `the stage takes ${(g.share * 100).toFixed(1)} % of the height (at least ${STAGE_SHARE * 100} %)`);
    if (g.sx > 0 || g.sy > 0 || g.over > 0)
      fail(cfg, `overflow: horizontal ${g.sx}px, vertical ${g.sy}px, strip ${g.over}px`);
    await page.screenshot({ path: join(out, `size-${cfg}.png`) });
    await ctx.close();
  }
}

// One page, opened once and resized many times (narrower, wider, lower, zoomed, with a panel open, full screen), looks at every
// size like a page opened there: no sideways scroll, the stage inside the window with the same size, mode, lettering and canvases.
if (steps.includes('resize')) {
  console.log('\n== resize');
  const size = (width, height, scale = 1) => ({ width, height, scale });
  const DOWN = [1440, 1100, 900, 700, 641, 640, 500, 390].map((w) => size(w, 900));
  const WALK = [
    ...DOWN,
    ...DOWN.slice(0, -1).reverse(),
    size(1440, 500),
    size(1440, 900),
    size(700, 500),
    size(700, 900),
    size(500, 500),
    size(1440, 900),
    /* browser zoom: fewer CSS px, each one drawn larger */ size(960, 600, 1.5),
    size(720, 450, 2),
    size(576, 360, 2.5),
    size(1440, 900),
  ];
  const url = (design) => `${base.replace(/\/$/, '')}/?design=${design}${hash}`;
  const open = async (design, at) => {
    /* with reduced motion the story does not advance by itself: every page stands on the same screen */
    const ctx = await browser.newContext({
      viewport: { width: at.width, height: at.height },
      deviceScaleFactor: at.scale,
      reducedMotion: 'reduce',
      ...(process.env.LOCALE ? { locale: process.env.LOCALE } : {}),
    });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errs.push(m.text());
    });
    await page.goto(url(design), { waitUntil: 'load' });
    await page.waitForSelector('.stage .slide', { timeout: 20000 });
    await page.evaluate(() => document.fonts.ready);
    await sleep(900);
    return { ctx, page, errs };
  };
  const state = (page) =>
    page.evaluate(() => {
      const stage = document.querySelector('.stage');
      const r = stage.getBoundingClientRect();
      const on = stage.querySelector('.slide.on');
      const shown = (e) => {
        const q = e.getBoundingClientRect();
        return q.width > 1 && q.height > 1 && getComputedStyle(e).visibility !== 'hidden';
      };
      const controls = [...document.querySelectorAll('.nv,.ctrl button,.shr-btn,.cap,.rail')].filter(shown);
      const boxes = controls.map((e) => e.getBoundingClientRect());
      const sheet = document.querySelector('.dt-sheet')?.getBoundingClientRect();
      return {
        sx: document.documentElement.scrollWidth - innerWidth,
        x: r.left,
        y: r.top,
        right: r.right - innerWidth,
        bottom: r.bottom - innerHeight,
        w: r.width,
        h: r.height,
        mode: `${stage.dataset.mode} ${stage.dataset.size}`,
        text: [...on.querySelectorAll('.say,.mega,.h2,.arch,.huge,.k,.foot')].map((e) =>
          parseFloat(getComputedStyle(e).fontSize),
        ),
        canvases: [...stage.querySelectorAll('canvas')].filter(shown).map((c) => [c.width, c.height]),
        arrows: ['prev', 'next'].filter((a) => ![...document.querySelectorAll(`[data-a="${a}"]`)].some(shown)),
        over: boxes
          .flatMap((a, i) =>
            boxes.map((b, j) =>
              j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1
                ? `${controls[i].className} / ${controls[j].className}`
                : '',
            ),
          )
          .filter(Boolean),
        sheet: sheet ? Math.max(-sheet.left, sheet.right - innerWidth, -sheet.top, sheet.bottom - innerHeight) : 0,
      };
    });
  const label = (at) => `${at.width}x${at.height}${at.scale > 1 ? `@${at.scale}` : ''}`;
  const compare = (cfg, got, want, panel) => {
    if (got.sx > 0) fail(cfg, `sideways scroll of ${got.sx}px`);
    if (got.x < -1 || got.right > 1 || (want.bottom <= 1 && got.bottom > 1))
      fail(cfg, `the stage leaves the window: left ${got.x}, right +${got.right}, bottom +${got.bottom}`);
    if (Math.abs(got.w - want.w) > 2 || Math.abs(got.h - want.h) > 2)
      fail(
        cfg,
        `stage ${Math.round(got.w)}x${Math.round(got.h)}, opened at this size ${Math.round(want.w)}x${Math.round(want.h)}`,
      );
    if (got.mode !== want.mode) fail(cfg, `mode ${got.mode}, opened at this size ${want.mode}`);
    if (got.sheet > 1) fail(cfg, `the panel leaves the window by ${Math.round(got.sheet)}px`);
    if (panel) return; /* the panel narrows the screen and covers the controls */
    if (got.text.length !== want.text.length || got.text.some((v, i) => Math.abs(v - want.text[i]) > 1))
      fail(cfg, `lettering ${got.text.map(Math.round)}, opened at this size ${want.text.map(Math.round)}`);
    if (
      got.canvases.length !== want.canvases.length ||
      got.canvases.some((c, i) => Math.abs(c[0] - want.canvases[i][0]) > 4 || Math.abs(c[1] - want.canvases[i][1]) > 4)
    )
      fail(cfg, `canvases ${JSON.stringify(got.canvases)}, opened at this size ${JSON.stringify(want.canvases)}`);
    if (got.arrows.length) fail(cfg, `with a mouse there is no ${got.arrows.join(' nor ')} control`);
    if (got.over.length) fail(cfg, `controls overlap: ${got.over.join(', ')}`);
  };
  /** Resizes the open page; a zoomed one is a smaller window with more device pixels per px. */
  const resizer = async (ctx, page) => {
    const cdp = await ctx.newCDPSession(page);
    return async (at) => {
      await page.setViewportSize({
        width: at.width,
        height: at.height,
      }); /* Playwright's own, so that screenshots follow */
      if (at.scale > 1)
        await cdp.send('Emulation.setDeviceMetricsOverride', {
          width: at.width,
          height: at.height,
          deviceScaleFactor: at.scale,
          mobile: false,
        });
      await sleep(900);
    };
  };
  const dir = join(out, 'resize');
  mkdirSync(dir, { recursive: true });
  for (const design of env('DESIGNS', 'classic,magazine,terminal')) {
    const fresh = new Map();
    for (const at of WALK) {
      if (fresh.has(label(at))) continue;
      const o = await open(design, at);
      fresh.set(label(at), await state(o.page));
      await o.ctx.close();
    }
    const walk = async (name, sizes, before) => {
      const { ctx, page, errs } = await open(design, sizes[0]);
      const resize = await resizer(ctx, page);
      if (before) await before(page);
      let from = label(sizes[0]);
      for (const [i, at] of sizes.entries()) {
        if (i) await resize(at);
        const cfg = `resize ${design}${name} ${from} > ${label(at)}`;
        from = label(at);
        const got = await state(page);
        compare(cfg, got, fresh.get(label(at)), !!before);
        if (!before && [1100, 700, 500].includes(at.width) && at.height === 900 && i < DOWN.length)
          await page.screenshot({ path: join(dir, `${design}-${at.width}.png`) });
        if (before && at.width === 1100)
          await page.screenshot({ path: join(dir, `${design}${name.replace(/ /g, '-')}-${at.width}.png`) });
      }
      for (const e of errs) fail(`resize ${design}${name}`, e);
      await ctx.close();
    };
    await walk('', WALK);
    if (design === 'classic') {
      const panel = [size(1440, 900), size(1100, 900), size(900, 900), size(700, 900), size(500, 900), size(1440, 900)];
      await walk(' with the share panel', panel, async (page) => {
        await page.locator('.shr-btn[data-a="share"]').click();
        await page.waitForSelector('.dt-sheet');
        await sleep(900);
      });
      await walk(' with a detail', panel, async (page) => {
        for (let i = 1; i < 20 && !(await page.locator('.stage .slide.on [data-d]').count()); i++) {
          await page.locator(`.th[data-go="${i}"]`).click();
          await sleep(600);
        }
        await press(page, page.locator('.stage .slide.on [data-d]').first(), 'resize');
        await page.waitForSelector('.dt-sheet');
        await sleep(900);
      });
      /* full screen in and out, then narrower */
      const { ctx, page } = await open(design, size(1440, 900));
      const resize = await resizer(ctx, page);
      await page.locator('.stage-bar button').last().click();
      await sleep(1200);
      if (!(await page.evaluate(() => !!document.fullscreenElement)))
        note('resize', 'the browser did not go full screen');
      else {
        const full = await state(page);
        if (full.sx > 0 || full.x < -1 || full.right > 1 || full.bottom > 1)
          fail(`resize ${design} full screen`, `the stage does not fit: ${JSON.stringify(full)}`);
        await page.evaluate(() => document.exitFullscreen());
        await sleep(1200);
        compare(`resize ${design} out of full screen`, await state(page), fresh.get('1440x900'));
      }
      await resize(size(700, 900));
      compare(`resize ${design} after full screen > 700x900`, await state(page), fresh.get('700x900'));
      await ctx.close();
    }
    console.log(`  ${design}: ${WALK.length} sizes`);
  }
}

// Touch screens: no arrows on the screen, and a tap on an edge or a swipe moves through every screen.
// A phone on its side gives the whole screen to the stage, with its buttons beside it.
if (steps.includes('touch') && !process.env.NO_TOUCH) {
  console.log('\n== touch');
  for (const [width, height] of env('TOUCH', '360x640,390x844,420x880,800x360,667x375,1024x768').map((v) =>
    v.split('x').map(Number),
  )) {
    const cfg = `touch-${width}x${height}`;
    const ctx = await browser.newContext({
      viewport: { width, height },
      isMobile: true,
      hasTouch: true,
      ...(process.env.LOCALE ? { locale: process.env.LOCALE } : {}),
    });
    // The last things the page heard from the fingers, to be said when a gesture does not do what it should.
    await ctx.addInitScript(() => {
      window.__heard = [];
      for (const type of [
        'pointerdown',
        'pointercancel',
        'pointerup',
        'touchcancel',
        'contextmenu',
        'click',
        'scroll',
        'hashchange',
      ])
        addEventListener(
          type,
          (e) => {
            window.__heard.push(
              `${type} ${e.clientX === undefined ? '' : `${Math.round(e.clientX)},${Math.round(e.clientY)} `}${e.target?.getAttribute?.('class') ?? ''} at ${Math.round(e.timeStamp)}`,
            );
            window.__heard.splice(0, window.__heard.length - 16);
          },
          true,
        );
    });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    const heard = () => page.evaluate(() => window.__heard.join('; ') || 'nothing');
    await page.goto(`${base.replace(/\/$/, '')}/${hash}`, { waitUntil: 'load' });
    await page.waitForSelector('.stage .slide', { timeout: 20000 });
    await sleep(1500);
    await page.locator('.stage').scrollIntoViewIfNeeded();
    const current = () =>
      page.evaluate(() => [...document.querySelectorAll('.stage .slide')].findIndex((x) => x.classList.contains('on')));
    const count = await page.locator('.stage .slide').count();
    const shown = await page.evaluate(
      () =>
        [...document.querySelectorAll('.nv,.ctrl [data-a="prev"],.ctrl [data-a="next"]')].filter((b) => {
          const r = b.getBoundingClientRect();
          return r.width > 1 && r.height > 1;
        }).length,
    );
    if (shown) fail(cfg, `${shown} arrows are on the screen`);
    // The keyboard still reaches them, and sees where it is.
    const seen = await page.evaluate(() => {
      const b = [...document.querySelectorAll('.nv-next,.ctrl [data-a="next"]')].find(
        (x) => getComputedStyle(x).display !== 'none',
      );
      b?.focus({ focusVisible: true });
      const r = b?.getBoundingClientRect();
      b?.blur();
      return r?.width ?? 0;
    });
    if (seen < 40) fail(cfg, `the focused arrow is ${seen}px wide`);
    const over = await page.evaluate(() => {
      const box = [...document.querySelectorAll('.shr-btn,.stage-back-float,.ctrl button,.cap,.rail')]
        .map((e) => e.getBoundingClientRect())
        .filter((r) => r.width > 1 && r.height > 1);
      return box.filter((a, i) =>
        box.some(
          (b, j) =>
            j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1,
        ),
      ).length;
    });
    if (over) fail(cfg, 'controls overlap');
    // Leaving on a phone: a cross at the top right of the stage, beside the share button and like it, with a finger's worth of target each.
    const land = width > height && height <= 500;
    const phone = width <= 640 || land;
    if (land) {
      const g = await page.evaluate(() => {
        const st = document.querySelector('.stage').getBoundingClientRect();
        const controls = [...document.querySelectorAll('.shr-btn,.ctrl button[data-a="pp"]')].map((e) =>
          e.getBoundingClientRect(),
        );
        return {
          stage: st.left >= -0.5 && st.top >= -0.5 && st.right <= innerWidth + 0.5 && st.bottom <= innerHeight + 0.5,
          height: st.height / innerHeight,
          ratio: st.width / st.height,
          scroll: Math.max(
            document.documentElement.scrollWidth - innerWidth,
            document.documentElement.scrollHeight - innerHeight,
          ),
          controls: controls.length,
          bad: controls.filter(
            (r) =>
              r.width < 44 ||
              r.height < 44 ||
              r.left < 0 ||
              r.right > innerWidth ||
              r.bottom > innerHeight ||
              (r.right > st.left + 0.5 && r.left < st.right - 0.5),
          ).length,
          chrome: [...document.querySelectorAll('.topbar,.banner,.stage-bar,.rail,.cap')].filter(
            (e) => e.getClientRects().length,
          ).length,
          clock: document.querySelector('.stage .prog .seg.active i')?.getAnimations().length ?? 0,
        };
      });
      if (!g.stage || g.height < 0.95 || g.ratio < 1.3 || g.ratio > 1.8)
        fail(cfg, `the stage does not take the screen: ${JSON.stringify(g)}`);
      if (g.scroll > 0) fail(cfg, `the page scrolls ${g.scroll}px`);
      if (g.controls !== 3 || g.bad)
        fail(cfg, `${g.bad} of ${g.controls} controls are small, off the screen or over the stage`);
      if (g.chrome) fail(cfg, 'the bars of the page are still shown');
      if (!g.clock) fail(cfg, 'the clock of the screen does not run');
    }
    const exit = await page.evaluate(() => {
      const x = document.querySelector('.player .xit-btn');
      const share = document.querySelector('.player .shr-btn[data-a="share"]');
      if (!x || getComputedStyle(x).display === 'none') return null;
      const a = x.getBoundingClientRect();
      const b = share.getBoundingClientRect();
      const st = document.querySelector('.stage').getBoundingClientRect();
      const line = Math.max(
        ...[...document.querySelectorAll('.stage .prog .seg')].map((e) => e.getBoundingClientRect().bottom),
      );
      const range = document.createRange();
      range.selectNodeContents(document.querySelector('.stage .actl'));
      const act = range.getBoundingClientRect();
      const hit = (el, r) =>
        [
          [-21, 0],
          [21, 0],
          [0, -21],
          [0, 21],
        ].every(([dx, dy]) =>
          el.contains(document.elementFromPoint(r.left + r.width / 2 + dx, r.top + r.height / 2 + dy)),
        );
      return {
        name: x.getAttribute('aria-label'),
        same: Math.abs(a.width - b.width) < 0.5 && Math.abs(a.top - b.top) < 0.5,
        gap: a.left - b.right,
        right: st.right - a.right,
        below: a.top - line,
        act: b.left - act.right,
        hit: hit(x, a) && hit(share, b),
        inView: a.right <= innerWidth && a.bottom <= innerHeight,
      };
    });
    if (phone) {
      if (!exit) fail(cfg, 'there is no cross to leave with');
      // beside the stage the two buttons stand one under the other; on it, side by side under the bar of screens
      else if (
        !exit.name ||
        !exit.hit ||
        !exit.inView ||
        (!land && (!exit.same || exit.gap < 8 || exit.right > 32 || exit.below < 0 || exit.act < 0))
      )
        fail(cfg, `the cross: ${JSON.stringify(exit)}`);
    } else if (exit) fail(cfg, 'a cross outside the phone layout');
    await page.screenshot({ path: join(out, `${cfg}.png`) });
    /** A point near that edge where nothing pressable is. */
    const edge = (fx) =>
      page.evaluate((fx) => {
        const r = document.querySelector('.stage').getBoundingClientRect();
        for (let fy = 0.2; fy < 0.9; fy += 0.02) {
          const x = r.left + r.width * fx;
          const y = r.top + r.height * fy;
          const el = document.elementFromPoint(x, y);
          const byButton = [...document.querySelectorAll('.stage .shr-btn')].some((b) => {
            const q = b.getBoundingClientRect();
            return q.width && x > q.left - 24 && x < q.right + 24 && y > q.top - 24 && y < q.bottom + 24;
          });
          /* a touch that close to a button is taken as a touch on it */ const pressable =
            'button,a,input,[data-d],[role="button"],[data-drag],[data-replay]';
          const near = [-24, -12, 0, 12, 24];
          const byControl = near.some((dx) =>
            near.some((dy) => document.elementFromPoint(x + dx, y + dy)?.closest(pressable)),
          );
          if (!byButton && !byControl && el?.closest('.stage') && !el.closest(pressable)) return [x, y];
        }
        return null;
      }, fx);
    // On a phone a thumb swipes in an arc: it starts upwards and then goes across. Nothing may take that gesture away.
    const finger = async (x, y, dir, { arc = phone, ms = 0, every = 0 } = {}) => {
      // `every` stamps the touches that many milliseconds apart: the speed of a real finger, however busy the machine is
      const from = Date.now() / 1000 - (every * 7) / 1000;
      let n = 0;
      const touch = (type, px, py) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: px === undefined ? [] : [{ x: px, y: py }],
          ...(every ? { timestamp: from + (n++ * every) / 1000 } : {}),
        });
      const steps = [
        ['touchStart', x + dir * 60, y],
        ...[
          [0.02, 9],
          [0.07, 20],
          [0.25, 24],
          [0.5, 26],
          [0.75, 28],
          [1, 30],
        ].map(([f, up]) => ['touchMove', x + dir * 60 - dir * 140 * f, arc ? y - up : y]),
        ['touchEnd'],
      ];
      // a flick is sent in one go, so that a busy machine does not turn it into a drag; a drag takes its time
      if (!ms) await Promise.all(steps.map((step) => touch(...step)));
      else
        for (const step of steps) {
          await sleep(ms / (steps.length - 1));
          await touch(...step);
        }
    };
    const swipe = async (dir, every = 0) => {
      const at = await page.evaluate(() => {
        const r = document.querySelector('.stage').getBoundingClientRect();
        for (const fy of [0.5, 0.3, 0.7, 0.18, 0.85]) {
          const x = r.left + r.width / 2;
          const y = r.top + r.height * fy;
          const free = [-60, 0, 60].every((dx) => {
            const el = document.elementFromPoint(x + dx, y);
            return el?.closest('.stage') && !el.closest('[data-drag]');
          });
          if (free) return [x, y];
        }
        return null;
      });
      if (at) await finger(at[0], at[1], dir, { every });
      else {
        const held = await draggable();
        if (!held) return false;
        await finger(held[0], held[1], dir, { arc: false });
      } // all of it can be dragged: a flick still moves
      return true;
    };
    /**
     * Where to aim at what can be dragged on the screen being shown (the needle, the print), if anything can. The finger lands
     * 60 px to the right of the aim: the aim is chosen so that this point is really on the control, which on a small screen
     * is narrower than 120 px or partly under something else.
     */
    const draggable = () =>
      page.evaluate(() => {
        const el = document.querySelector('.stage .slide.on [data-drag]');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        for (let dx = 60; dx >= -60; dx -= 6)
          if (el.contains(document.elementFromPoint(x + dx, y))) return [x + dx - 60, y];
        return [x, y];
      });
    // A finger does not stop the clock of the story, and on a busy machine a slow gesture outlasts a screen: it is paused, as a
    // person would, so that only the gestures move it.
    await page.locator('.player [data-a="pp"]').first().dispatchEvent('click');
    if (!(await page.locator('.player.paused').count())) fail(cfg, 'the story does not pause');
    /** Waits until the screen has finished arriving: what is still moving could end up under, or out from under, the finger. */
    const arrived = () =>
      waitFn(
        page,
        () =>
          !document
            .querySelector('.stage .slide.on')
            .getAnimations({ subtree: true })
            .some((a) => a.playState === 'running' && a.effect.getComputedTiming().endTime !== Infinity),
        null,
        { timeout: 8000 },
      ).catch(() => {});
    for (let i = 0; i < count - 1; i++) {
      await sleep(500);
      if ((await current()) !== i) {
        fail(cfg, `screen ${i}: the walk is at ${await current()}`);
        break;
      }
      await arrived();
      const right = (await edge(0.95)) ?? (await edge(0.98)) ?? (await edge(0.9));
      if (!right)
        note(cfg, `screen ${i}: nowhere on the right edge to tap`); // all of it can be pressed: the swipe below moves on
      else {
        await page.touchscreen.tap(...right);
        await sleep(600);
        if ((await current()) !== i + 1) fail(cfg, `screen ${i}: a tap on the right edge did not move on`);
      }
      const left = (await edge(0.05)) ?? (await edge(0.02)) ?? (await edge(0.1));
      if ((await current()) === i + 1) {
        if (!(await swipe(-1))) fail(cfg, `screen ${i + 1}: nowhere to swipe from`);
        else {
          await sleep(600);
          if ((await current()) !== i) fail(cfg, `screen ${i + 1}: a swipe to the right did not go back`);
        }
      }
      if (!left && i > 0) note(cfg, `screen ${i}: nowhere on the left edge to tap`);
      await arrived(); // again: going back plays the entrance once more
      const held = (await current()) === i ? await draggable() : null;
      if (held) {
        // over what can be dragged a slow finger drags, and a flick moves on
        await finger(held[0], held[1], 1, { arc: false, ms: 700 });
        await sleep(600);
        if ((await current()) !== i) fail(cfg, `screen ${i}: a slow drag moved the story`);
        else {
          await finger(held[0], held[1], 1, { arc: false });
          await sleep(600);
          if ((await current()) !== i + 1) fail(cfg, `screen ${i}: a flick over what is dragged did not move on`);
        }
      }
      if ((await current()) === i) {
        await swipe(1);
        await sleep(600);
      }
      if ((await current()) !== i + 1) {
        fail(cfg, `screen ${i}: a swipe to the left did not move on; heard: ${await heard()}`);
        await page.locator('.nv-next,.ctrl [data-a="next"]').first().dispatchEvent('click');
      }
    }
    if (phone && exit) {
      // Right after a flick at the speed of a finger, which leaves an inertia in the browser: the tap is still a click.
      await arrived();
      await swipe(-1, 8);
      await sleep(100);
      await page.locator('.xit-btn').tap();
      await waitFn(page, () => !document.querySelector('.stage'), null, { timeout: 15000 }).catch(() => {});
      if (await page.locator('.stage').count()) {
        fail(cfg, `the cross did not leave the story; heard: ${await heard()}`);
        await page.screenshot({ path: join(out, `${cfg}-cross.png`) });
      }
    }
    console.log(`  ${cfg}: ${count} screens`);
    await ctx.close();
  }
}

// Native picker (Web Share with a file), emulated, in a phone window
if (steps.includes('share') && !process.env.NO_WEBSHARE) {
  const ctx = await browser.newContext({
    viewport: { width: 420, height: 880 },
    isMobile: true,
    hasTouch: true,
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const page = await ctx.newPage();
  const errs = [];
  await page.addInitScript(() => {
    window.__shared = [];
    Object.defineProperty(navigator, 'canShare', {
      value: (d) => !d || !d.files || d.files.every((f) => f.type === 'image/png'),
      configurable: true,
    });
    Object.defineProperty(navigator, 'share', {
      value: async (d) => {
        window.__shared.push({
          files: (d.files || []).map((f) => ({ name: f.name, type: f.type, size: f.size })),
          text: d.text,
          title: d.title,
        });
      },
      configurable: true,
    });
  });
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errs.push(m.text());
  });
  await page.goto(`${base.replace(/\/$/, '')}/${hash}`, { waitUntil: 'load' });
  await page.waitForSelector('.stage .slide');
  await sleep(1500);
  await page.locator('.shr-btn[data-a="share"]').click();
  await waitFn(
    page,
    () => {
      const im = document.querySelector('.sh-img');
      return im && !im.hidden && im.naturalWidth > 0;
    },
    null,
    { timeout: 25000 },
  );
  await page.screenshot({ path: join(out, 'webshare-sheet.png') });
  await page.locator('.sh-acts .sh-primary').click();
  await sleep(800);
  const shared = await page.evaluate(() => window.__shared);
  if (
    shared.length !== 1 ||
    shared[0].files[0]?.type !== 'image/png' ||
    !/git-wrapped-.+\.png/.test(shared[0].files[0]?.name ?? '')
  )
    problems.push(`[webshare] the native picker did not receive the PNG: ${JSON.stringify(shared)}`);
  else
    console.log(
      `\nWeb Share (emulated): ${shared[0].files[0].name} ${shared[0].files[0].size} bytes, text “${shared[0].text}”`,
    );
  if (/#/.test(shared[0]?.text ?? '')) problems.push('[webshare] the shared text carries a hash');
  await page.locator('.sh-ig .sh-primary').click();
  await sleep(500);
  if ((await page.evaluate(() => window.__shared.length)) !== 2)
    problems.push('[webshare] the Instagram button does not open the native picker');
  for (const e of errs) problems.push(`[webshare] ${e}`);
  await ctx.close();
}

await browser.close();
writeFileSync(
  join(out, 'report.txt'),
  `PROBLEMAS (${problems.length})\n${problems.join('\n')}\n\nNOTAS (${notes.length})\n${notes.join('\n')}\n`,
);
console.log(
  `\n${problems.length ? 'FAILED' : 'ALL GOOD'}: ${problems.length} problems, ${notes.length} notes. Report in ${join(out, 'report.txt')}`,
);
process.exit(problems.length ? 1 : 0);
