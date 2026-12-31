#!/usr/bin/env node
// Measures the layout of every screen of the story, design by design: no text is covered or crossed by a figure, a card,
// a control or another text, nothing leaves the stage, and from 900 px the side panel, opened on every screen, covers nothing
// and leaves a screen that measures as well as the whole one. Runs on the demonstration site, in which the years it has no data
// for are its last one under another number.
//
//   node scripts/dev/serve.mjs dist-demo 8080 &
//   PW_MODULE=/path/to/node_modules/playwright node scripts/e2e/layout/layout.mjs http://localhost:8080 --design classic
//
// Each design is walked with three sets of data: full (the demonstration), sparse (much of it missing) and stress (big
// figures, long names, 40 badges, half of them not earned).
// Options (environment): YEARS=2026  VP=360,390,420,768,1024,1440,800x360,667x375  LOCALES=en-GB,es-ES  DATA=full,sparse,stress
// JOBS=3  OUT=folder for a screenshot of each screen with problems. A width alone takes its usual height; a height of 500 or less is a phone on its side.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [base, flag, design = 'classic'] = process.argv.slice(2);
if (!base || (flag && flag !== '--design') || !/^[a-z][a-z0-9-]*$/.test(design)) {
  console.error('Usage: node scripts/e2e/layout/layout.mjs <url> [--design <name>]');
  process.exit(2);
}
const pw = await import(
  pathToFileURL(join(process.env.PW_MODULE ?? '/usr/local/lib/node_modules/playwright', 'index.mjs')).href
);
const { chromium } = pw.default ?? pw;

const list = (k, d) =>
  (process.env[k] ?? d)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
const HEIGHTS = { 360: 740, 390: 844, 420: 844, 768: 1024, 1024: 768, 1440: 900 };
const DEMO = [2023, 2024, 2025, 2026];
const BADGE_IDS = [
  'palindrome',
  'sunday',
  'newyear',
  'zero-to-hundred',
  'novel',
  'no-wip',
  'tidy',
  'one-line',
  'green-guardian',
  'clean-pen',
  'lightning-review',
  'fire-streak',
  'thousand-nights',
  'twelve-months',
  'santa',
];

/** What is wrong on the screen that is on, measured in the page. */
function measure() {
  const stage = document.querySelector('.stage');
  const slide = stage.querySelector('.slide.on');
  const box = stage.getBoundingClientRect();
  const hidden = (el) => {
    for (let e = el; e && e !== stage; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) return true;
    }
    return false;
  };
  const name = (el) =>
    `${el.tagName.toLowerCase()}.${String(el.getAttribute('class') ?? '')
      .split(' ')
      .join('.')}`;
  const texts = [];
  /** The box outside which a text is not painted on purpose: that of its clamped lines or of its own scroll box. */
  const shown = (el) => {
    const c = { left: -Infinity, right: Infinity, top: -Infinity, bottom: Infinity };
    for (let e = el; e && e !== slide; e = e.parentElement) {
      const s = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      const clamp = s.webkitLineClamp !== 'none' || s.textOverflow === 'ellipsis';
      if (clamp || (/auto|scroll/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1)) {
        c.left = Math.max(c.left, r.left);
        c.right = Math.min(c.right, r.right);
      }
      if (s.webkitLineClamp !== 'none' || (/auto|scroll/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1)) {
        c.top = Math.max(c.top, r.top);
        c.bottom = Math.min(c.bottom, r.bottom);
      }
    }
    return c;
  };
  const walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!n.textContent.trim() || el.closest('.bgfx, .conf, .sr, svg, .odo') || hidden(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const clip = shown(el);
    for (const r of range.getClientRects()) {
      // The line box of tight display type is taller than what it paints.
      const cut = r.height * 0.2;
      // A line clamped or scrolled out of its box is not there to be covered.
      if ((r.top + r.bottom) / 2 < clip.top || (r.top + r.bottom) / 2 > clip.bottom) continue;
      const t = {
        el,
        left: Math.max(r.left, clip.left),
        right: Math.min(r.right, clip.right),
        top: r.top + cut,
        bottom: r.bottom - cut,
      };
      if (t.right - t.left > 1) texts.push(t);
    }
  }
  for (const el of slide.querySelectorAll('.odo')) {
    const r = el.getBoundingClientRect();
    texts.push({ el, left: r.left, right: r.right, top: r.top + r.height * 0.15, bottom: r.bottom - r.height * 0.1 });
  }
  const figures = [
    ...slide.querySelectorAll(
      '.emblem, canvas.print, .waffle, .net, .gauge, .dial, .mbars, .months, .venn, .term, .pipes, .streak',
    ),
  ].filter((el) => !hidden(el));
  const crosses = (a, b) =>
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
  const out = new Set();
  // A badge keeps its whole name, also in a box that scrolls: what is excused above for long texts is not excused here.
  const badges = slide.querySelectorAll('[data-d^="badge:"]');
  for (const b of badges) {
    const n = b.lastElementChild;
    if (n.offsetWidth <= 1) continue;
    const r = n.getBoundingClientRect();
    for (let e = n.parentElement; e && e !== slide; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      // Accepted: vinyl on a phone on its side scrolls its grid of picks once there are more than 18.
      if (e.matches('.vn-picks') && innerWidth === 800 && innerHeight === 360 && badges.length > 18) continue;
      const q = e.getBoundingClientRect();
      if (r.top < q.top - 1.5 || r.bottom > q.bottom + 1.5) out.add(`${name(n)} cut by ${name(e)}`);
    }
  }
  for (const t of texts) {
    const what = `${name(t.el)} "${t.el.textContent.trim().slice(0, 24)}"`;
    if (t.left < box.left - 1 || t.right > box.right + 1 || t.top < box.top - 1 || t.bottom > box.bottom + 1)
      out.add(`${what} leaves the stage`);
    for (const f of figures)
      if (!f.contains(t.el) && !t.el.closest('.dial, .venn, .months, .net') && crosses(t, f.getBoundingClientRect()))
        out.add(`${what} crossed by ${name(f)}`);
    for (const f of figures)
      if (
        f !== t.el &&
        !f.contains(t.el) &&
        t.el.closest('.dial, .venn, .months, .net') &&
        !f.matches('.dial, .venn, .months, .net') &&
        crosses(t, f.getBoundingClientRect())
      )
        out.add(`${what} crossed by ${name(f)}`);
    const y = (t.top + t.bottom) / 2;
    for (const x of [t.left + 2, (t.left + t.right) / 2, t.right - 2]) {
      const top = document.elementFromPoint(x, y);
      // The card or control the text is written on may be hit; anything else is over it. Outside its own box a "see more"
      // button is only its unseen touch area.
      const b = top?.matches('.dtl, button[data-more]') ? top.getBoundingClientRect() : null;
      if (b && (x < b.left || x > b.right || y < b.top || y > b.bottom)) continue;
      if (top && !top.contains(t.el) && !t.el.contains(top)) out.add(`${what} covered by ${name(top)}`);
    }
  }
  for (let i = 0; i < texts.length; i++)
    for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i];
      const b = texts[j];
      if (a.el !== b.el && !a.el.contains(b.el) && !b.el.contains(a.el) && crosses(a, b))
        out.add(`"${a.el.textContent.trim().slice(0, 20)}" over "${b.el.textContent.trim().slice(0, 20)}"`);
    }
  for (const f of figures) {
    const r = f.getBoundingClientRect();
    if (r.left < box.left - 1 || r.right > box.right + 1 || r.bottom > box.bottom + 1 || r.top < box.top - 1)
      out.add(`${name(f)} leaves the stage`);
  }
  const wide = document.documentElement.scrollWidth - innerWidth;
  if (wide > 0) out.add(`${wide}px of sideways scroll`);
  return [...out].slice(0, 6);
}

/** What the open side panel lies on: texts, controls and drawings of the screen that is on. */
function underPanel() {
  const stage = document.querySelector('.stage');
  const slide = stage.querySelector('.slide.on');
  const panel = document.querySelector('.dt-side .dt-sheet').getBoundingClientRect();
  const out = new Set();
  for (const el of slide.querySelectorAll('*')) {
    if (
      el.closest('.bgfx, .conf, .sr') ||
      (el.closest('svg') && el.localName !== 'svg') ||
      el.closest('[aria-hidden="true"]:not(svg)')
    )
      continue;
    const text = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
    if (!text && !el.matches('button, svg, canvas, img, [data-d]')) continue;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none') continue;
    let r = el.getBoundingClientRect();
    if (text) {
      const range = document.createRange();
      range.selectNodeContents(el);
      r = range.getBoundingClientRect();
    }
    // Whatever a box of its own cuts away is not seen under the panel.
    let right = r.right;
    for (let e = text ? el : el.parentElement; e && e !== slide; e = e.parentElement)
      if (getComputedStyle(e).overflowX !== 'visible') right = Math.min(right, e.getBoundingClientRect().right);
    if (r.width > 1 && r.height > 1 && right - panel.left > 2 && r.left < panel.right)
      out.add(
        `${el.localName}.${String(el.getAttribute('class') ?? '')
          .split(' ')
          .join('.')} is ${Math.round(right - panel.left)}px under the side panel`,
      );
  }
  if (!stage.classList.contains('paneled')) out.add('the side panel did not recompose the stage');
  return [...out].slice(0, 6);
}

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const problems = [];
let seen = 0;
/** The demonstration data with much of it missing, or with far more of it than usual. */
function change(data, set) {
  const s = data.stats;
  if (set === 'sparse') {
    for (const k of ['collab.network', 'code.repos', 'text.words', 'code.languages']) if (s[k]) s[k] = s[k].slice(0, 1);
    data.profile.badges = data.profile.badges.slice(0, 1);
    data.profile.locked = [];
    data.profile.modifier = null;
    s['volume.commits'] = 1;
    data.slides = data.slides.filter((i) => !['reviews', 'pipes', 'growth'].includes(i));
    s['code.languagesEstimated'] = false;
    s['collab.avgFirstReviewHours'] = null;
    s['delivery.fixed'] = 0;
  }
  if (set === 'stress') {
    const badge = (i) => ({ id: BADGE_IDS[i % BADGE_IDS.length], icon: 'star', rarity: 0 });
    data.profile.badges = Array.from({ length: 20 }, (_, i) => badge(i));
    data.profile.locked = Array.from({ length: 20 }, (_, i) => badge(i + 20));
    s['volume.commits'] = 12888;
    s['volume.additions'] = 98765432;
    s['volume.deletions'] = 45678901;
    s['code.repos'] = (s['code.repos'] ?? []).map((r, i) => ({
      name: `platform-integration-service-${i}`,
      commits: 4888 - i * 700,
    }));
    s['collab.network'] = (s['collab.network'] ?? []).map((n, i) => ({
      login: `maximiliana-alexandra-${i}`,
      count: 900 - i,
    }));
  }
}

async function walk([width, height], locale, year, set, only) {
  const mobile = width < 700 || height <= 500;
  // The policy of the site refuses added style tags; it is bypassed for the measuring sheet only.
  const context = await browser.newContext({
    viewport: { width, height },
    isMobile: mobile,
    hasTouch: mobile,
    locale,
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
    bypassCSP: true,
  });
  await context.route(/\/data\/people\/demo\/\d+\.json/, async (route) => {
    const res = await route.fetch({
      url: route
        .request()
        .url()
        .replace(`/${year}.json`, DEMO.includes(year) ? `/${year}.json` : '/2026.json'),
    });
    const data = JSON.parse(DEMO.includes(year) ? await res.text() : (await res.text()).replace(/2026/g, String(year)));
    change(data, set);
    await route.fulfill({ response: res, json: data });
  });
  const page = await context.newPage();
  await page.goto(`${base}/?design=${design}#/demo/person/wrapped/${year}`);
  await page.waitForSelector('.stage .slide', { timeout: 90000 });
  await page.addStyleTag({
    content:
      '.stage *{pointer-events:auto!important;transition:none!important}.stage::before,.stage::after,.stage .bgfx,.stage .bgfx *,.stage .pane,.stage .dial .mid{pointer-events:none!important}.stage .toast,.stage .cap{display:none}.stage .dt-side,.stage .dt-side *{pointer-events:none!important}',
  });
  await page.waitForTimeout(400);
  const ids = await page.evaluate(() =>
    [...document.querySelectorAll('.stage .slide')].map((s) =>
      [...s.classList].find((c) => c.startsWith('sl-')).slice(3),
    ),
  );
  await page.locator('.player').focus();
  for (const [i, id] of ids.entries()) {
    if (i) await page.keyboard.press('ArrowRight');
    if (only && id !== only) continue;
    await page.waitForTimeout(250);
    const on = await page.evaluate(() => document.querySelector('.stage .slide.on').className);
    if (!on.includes(`sl-${id}`)) {
      problems.push(`${year} ${width}x${height} ${locale}: could not reach ${id}`);
      break;
    }
    seen++;
    const found = await page.evaluate(measure);
    if (width >= 900 && !mobile) {
      await page.keyboard.press('s');
      await page.waitForSelector('.dt-side .dt-sheet', { timeout: 30000 });
      // The screen recomposes and its large texts are fitted again once the panel is in.
      await page.waitForTimeout(700);
      found.push(...(await page.evaluate(underPanel)));
      // The screen recomposed beside the panel is measured as the whole one was.
      found.push(...(await page.evaluate(measure)).map((p) => `with the side panel: ${p}`));
      await page.keyboard.press('Escape');
      await page.waitForSelector('.dt-side .dt-sheet', { state: 'detached', timeout: 30000 });
      await page.locator('.player').focus();
      await page.waitForTimeout(600);
    }
    if (found.length && process.env.OUT) {
      mkdirSync(process.env.OUT, { recursive: true });
      await page.screenshot({
        path: join(process.env.OUT, `${design}-${year}-${width}x${height}-${locale}-${set}-${id}.png`),
      });
    }
    for (const p of found) problems.push(`${year} ${width}x${height} ${locale} ${id} (${set}): ${p}`);
  }
  await context.close();
}

const jobs = [];
const sizes = list('VP', '360,390,420,768,1024,1440,800x360,667x375').map((v) => {
  const [w, h] = v.split('x').map(Number);
  return [w, h ?? HEIGHTS[w] ?? 900];
});
for (const locale of list('LOCALES', 'en-GB,es-ES'))
  for (const size of sizes) {
    for (const year of list('YEARS', '2026').map(Number))
      for (const set of list('DATA', 'full,sparse,stress')) jobs.push([size, locale, year, set]);
  }
// JOBS walks that many pages at once.
let next = 0;
await Promise.all(
  Array.from({ length: Number(process.env.JOBS ?? 3) }, async () => {
    while (next < jobs.length) {
      await walk(...jobs[next++]);
      console.log(`${next}/${jobs.length} walks: ${seen} screens, ${problems.length} problems`);
    }
  }),
);
await browser.close();
console.log(problems.join('\n') || 'no problems');
process.exit(problems.length ? 1 : 0);
