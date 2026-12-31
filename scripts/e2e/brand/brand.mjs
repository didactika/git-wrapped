#!/usr/bin/env node
// End-to-end test of the visual identity in a real browser: sign-in, personal link, language, theme, home and one view of each kind.
//   - Sign-in: no console or CSP errors, no horizontal scroll at 1440, 1024, 768, 420 and 360 px, no word of the headline split
//     and the sign-in card visible without scrolling on a phone.
//   - Personal link: modal dialog with managed focus, inline validation, paste from the clipboard, Escape and focus back.
//   - Language: a menu with full keyboard support. Theme: one button; it applies before the first paint, is remembered and follows the system.
//   - Screens: home, journey, story and administration in light and dark, without errors or horizontal scroll.
// Not part of continuous integration (it needs a browser). It runs in Docker with the Playwright image, on a built site:
//
//   docker run --rm -v "<repo>:/w" -v wrapped-pw:/pw -w /w mcr.microsoft.com/playwright:v1.49.0-noble node --experimental-strip-types scripts/e2e/brand/brand.ts [site-folder=dist-demo] [--shots folder]
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const shotsAt = args.includes('--shots') ? resolve(args[args.indexOf('--shots') + 1]) : null;
const site = resolve(args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--shots') ?? 'dist-demo');
const root = resolve(new URL('../../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', { paths: ['/pw', root] }));
if (shotsAt) mkdirSync(shotsAt, { recursive: true });

// A copy of the site as a real instance with an example person: its login also offers two providers and the personal link,
// which a demonstration site does not have.
const copy = mkdtempSync(join(tmpdir(), 'wrapped-site-'));
cpSync(site, copy, { recursive: true });
const cfgPath = join(copy, 'data', 'config.json');
const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
cfg.demo = false;
cfg.auth = {
  providers: [
    { type: 'github', clientId: 'x', proxy: 'https://proxy.example' },
    { type: 'gitlab', host: 'gitlab.example.com', clientId: 'y' },
  ],
};
writeFileSync(cfgPath, JSON.stringify(cfg));
// Outside a demonstration the page asks for the state of the credentials; this copy has none to report.
writeFileSync(join(copy, 'data', 'credentials.json'), 'null');

const port = 8098;
const base = `http://localhost:${port}/`;
const server = spawn(process.execPath, [join(root, 'scripts/dev/serve.ts'), copy, String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));

const failures = [];
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok   ' : 'FAIL '} ${msg}`);
  if (!cond) failures.push(msg);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
const SIZES = [
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [420, 860],
  [360, 640],
];
const log = [];
const watch = (page, tag) => {
  page.on('console', (m) => {
    if (tag.startsWith('link') && /status of 404/.test(m.text())) return;
    if (m.type() === 'error' || (m.type() === 'warning' && !/GL Driver|GPU stall|WebGL/.test(m.text())))
      log.push(`${tag} ${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => log.push(`${tag} pageerror: ${e.message}`));
  page.on('requestfailed', (r) => {
    if (!/theme-init|favicon/.test(r.url())) log.push(`${tag} request failed: ${r.url()}`);
  });
};
const hscroll = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const theme = (page) => page.evaluate(() => document.documentElement.dataset.theme);
const snap = async (page, name) => {
  if (shotsAt)
    await page.screenshot({ path: join(shotsAt, `${name}.png`), fullPage: !/^(login|link|menu)/.test(name) });
};
const fresh = async (opts = {}) => {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'es-ES',
    colorScheme: 'light',
    permissions: ['clipboard-read', 'clipboard-write'],
    ...opts,
  });
  const page = await ctx.newPage();
  watch(page, opts.tag ?? '');
  return { ctx, page };
};

// ---------- login at every width, in both themes
for (const scheme of ['light', 'dark']) {
  for (const [w, h] of SIZES) {
    const { ctx, page } = await fresh({
      viewport: { width: w, height: h },
      colorScheme: scheme,
      tag: `login ${scheme} ${w}`,
    });
    await page.goto(base + '#/login');
    await sleep(2600);
    ok((await hscroll(page)) <= 0, `sign-in ${scheme} ${w}px: no horizontal scroll`);
    ok((await theme(page)) === scheme, `sign-in ${scheme} ${w}px: the system theme applies`);
    const words = await page.$$eval('.login-intro h1 .word', (els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        const lh = parseFloat(getComputedStyle(e).lineHeight) || r.height;
        return {
          text: e.textContent,
          lines: Math.round(r.height / lh),
          w: r.width,
          cw: e.parentElement.getBoundingClientRect().width,
        };
      }),
    );
    ok(
      words.length >= 3 && words.every((x) => x.lines <= 2 && x.w <= x.cw + 1),
      `sign-in ${scheme} ${w}px: no word of the headline splits (${words.map((x) => x.text).join(' ')})`,
    );
    const wordBreaks = await page.$$eval('.login-intro h1 .word', (els) =>
      els.every((e) => {
        const s = getComputedStyle(e);
        return s.whiteSpace === 'nowrap' && s.overflowWrap === 'normal';
      }),
    );
    ok(wordBreaks, `sign-in ${scheme} ${w}px: the headline does not break words (nowrap, overflow-wrap normal)`);
    const card = await page.$eval('.login-card', (e) => {
      const r = e.getBoundingClientRect();
      const first = e.querySelector('.login-provider, .login-tile');
      const fr = first?.getBoundingClientRect();
      return { top: r.top, h: innerHeight, firstBottom: fr ? fr.bottom : 0 };
    });
    ok(
      card.top < card.h && card.firstBottom <= card.h,
      `sign-in ${scheme} ${w}px: the card and its first action show without scrolling`,
    );
    const deckWords = await page.$$eval('.dcard .d-word', (els) =>
      els.map((e) => ({ over: e.scrollWidth > e.parentElement.clientWidth + 1 })),
    );
    ok(
      deckWords.every((x) => !x.over),
      `sign-in ${scheme} ${w}px: the word of the archetype fits its screen`,
    );
    await snap(page, `login-${w}-${scheme}`);
    await ctx.close();
  }
}

// ---------- the personal link dialog
{
  const { ctx, page } = await fresh({ tag: 'link' });
  await page.goto(base + '#/login');
  await sleep(1500);
  const trigger = page.locator('.login-link');
  await trigger.focus();
  await page.keyboard.press('Enter');
  await sleep(400);
  ok((await page.locator('dialog.dlg[open]').count()) === 1, 'link: the button opens the modal dialog');
  ok(
    await page.evaluate(
      () => document.activeElement?.tagName === 'INPUT' && !!document.activeElement.closest('dialog'),
    ),
    'link: focus moves to the field',
  );
  ok(
    await page.evaluate(() => !!document.querySelector('dialog[open]')?.matches(':modal')),
    'link: it is truly modal (the rest of the page is inert)',
  );
  await snap(page, 'link-empty');
  const input = page.locator('dialog input');
  await input.fill('hola');
  await sleep(900);
  ok(
    (await page.locator('dialog .form-error').count()) === 1,
    'link: “hola” is flagged as invalid inline, without sending',
  );
  await snap(page, 'link-invalid');
  await input.fill('https://x.example/#u=ana');
  await sleep(200);
  ok((await page.locator('dialog .form-error').innerText()).length > 20, 'link: a cut link has its own notice');
  await input.fill('https://x.example/#u=ana&k=abc123');
  await sleep(200);
  ok(
    (await page.locator('dialog .form-ok').count()) === 1 && (await page.locator('dialog .form-error').count()) === 0,
    'link: a complete one is marked as correct',
  );
  await snap(page, 'link-ok');
  await input.fill('');
  await page.evaluate(() => navigator.clipboard.writeText('https://x.example/#u=nobody&k=key'));
  await page.locator('dialog .link-paste').click();
  await sleep(300);
  ok(
    (await input.inputValue()) === 'https://x.example/#u=nobody&k=key',
    'link: “Pegar” brings the clipboard into the field',
  );
  await page.keyboard.press('Escape');
  await sleep(300);
  ok((await page.locator('dialog[open]').count()) === 0, 'link: Escape closes the dialog');
  ok(
    await page.evaluate(() => document.activeElement?.classList.contains('login-link')),
    'link: focus returns to the button that opened it',
  );
  await trigger.click();
  await sleep(300);
  await page.mouse.click(5, 5);
  await sleep(300);
  ok((await page.locator('dialog[open]').count()) === 0, 'link: pressing outside closes it');
  await trigger.click();
  await sleep(300);
  await page.locator('dialog input').fill('https://x.example/#u=nobody&k=key');
  await page.locator('dialog button[type=submit]').click();
  await sleep(1500);
  ok(
    (await page.locator('.alert-danger').count()) === 1 && (await page.locator('dialog[open]').count()) === 0,
    'link: a key that does not open leaves the notice on sign-in',
  );
  await page.locator('.alert-danger >> text=/otro enlace/i').click();
  await sleep(300);
  ok((await page.locator('dialog[open]').count()) === 1, 'link: the notice offers to try another link');
  ok((await hscroll(page)) <= 0, 'link: no horizontal scroll with the dialog open');
  await ctx.close();
  for (const [w, h] of [
    [360, 640],
    [768, 1024],
  ]) {
    const m = await fresh({ viewport: { width: w, height: h }, tag: `link ${w}` });
    await m.page.goto(base + '#/login');
    await sleep(1500);
    await m.page.locator('.login-link').click();
    await sleep(1000);
    const box = await m.page.locator('dialog .dlg-in').boundingBox();
    ok(
      box && box.x >= 0 && box.x + box.width <= w + 1 && box.y >= 0 && box.y + box.height <= h + 1,
      `link ${w}px: the dialog fits the screen`,
    );
    await snap(m.page, `link-${w}`);
    await m.ctx.close();
  }
}

// ---------- language menu
{
  const { ctx, page } = await fresh({ tag: 'language' });
  await page.goto(base + '#/login');
  await sleep(1200);
  const btn = page.locator('.login-tools .menu-btn[aria-label^="Idioma"]');
  ok((await btn.count()) === 1, 'language: button with the accessible name “Idioma: Español”');
  ok(/ES/.test(await btn.innerText()), 'language: the button shows the code ES');
  await btn.click();
  await sleep(250);
  ok(
    (await page.locator('[role=menu] [role=menuitemradio]').count()) === 2,
    'language: the menu offers the languages of the configuration',
  );
  const names = await page.$$eval('[role=menu] .menu-item-label', (e) => e.map((x) => x.textContent));
  ok(names.includes('Español') && names.includes('English'), `language: each with its own name (${names})`);
  ok(
    await page.evaluate(() => document.activeElement?.getAttribute('aria-checked') === 'true'),
    'language: focus falls on the active language',
  );
  ok(
    (await page.locator('[role=menuitemradio][aria-checked=true]').count()) === 1,
    'language: the active one is checked',
  );
  await snap(page, 'menu-lang');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('End');
  ok(
    await page.evaluate(() => document.activeElement?.textContent?.includes('Español')),
    'language: End goes to the last one (order of the configuration)',
  );
  await page.keyboard.press('Escape');
  await sleep(200);
  ok(
    (await page.locator('[role=menu]').count()) === 0 &&
      (await page.evaluate(() => document.activeElement?.classList.contains('menu-btn'))),
    'language: Escape closes and returns focus to the button',
  );
  await btn.click();
  await sleep(150);
  await page.mouse.click(10, 400);
  await sleep(150);
  ok((await page.locator('[role=menu]').count()) === 0, 'language: pressing outside closes it');
  await btn.focus();
  await page.keyboard.press('ArrowDown');
  await sleep(200);
  ok((await page.locator('[role=menu]').count()) === 1, 'language: the down arrow opens the menu from the button');
  await page.keyboard.type('E');
  await sleep(100);
  ok(
    await page.evaluate(() => document.activeElement?.textContent?.startsWith('English')),
    'language: typing a letter jumps to the language that starts with it',
  );
  await page.keyboard.press('Enter');
  await sleep(500);
  ok(
    (await page.evaluate(() => document.documentElement.lang)) === 'en' &&
      /year in code/i.test(await page.locator('.login-intro h1').getAttribute('aria-label')),
    'language: choosing English changes the page at once',
  );
  ok(
    (await page.evaluate(() => localStorage.getItem('git-wrapped:lang'))) === 'en',
    'language: the choice is remembered',
  );
  await page.reload();
  await sleep(1200);
  ok((await page.evaluate(() => document.documentElement.lang)) === 'en', 'language: still in English after reloading');
  await ctx.close();
}

// ---------- theme button
{
  const { ctx, page } = await fresh({ tag: 'theme' });
  // the theme is on the page before anything is painted
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      window.__themeAtLoad = document.documentElement.dataset.theme;
    });
  });
  await page.goto(base + '#/login');
  await sleep(1200);
  ok(
    (await page.evaluate(() => window.__themeAtLoad)) === 'light',
    'theme: the theme is already set when the page is read (no flash)',
  );
  const btn = page.locator('.login-tools .theme-btn');
  const stored = () => page.evaluate(() => localStorage.getItem('git-wrapped:theme'));
  const name = () => btn.getAttribute('aria-label');
  const box = await btn.boundingBox();
  ok(
    box.width >= 40 && box.height >= 40 && box.width === box.height,
    `theme: a round button of at least 40 px (${box.width}x${box.height})`,
  );
  ok(
    (await name()) === 'Cambiar a tema oscuro' && (await btn.getAttribute('title')) === 'Cambiar a tema oscuro',
    'theme: the button says what it does',
  );
  await btn.click();
  await sleep(400);
  ok(
    (await theme(page)) === 'dark' && (await stored()) === 'dark',
    'theme: one press changes to dark and remembers it',
  );
  ok((await name()) === 'Cambiar a tema claro', 'theme: the name follows the theme');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  ok(bg === 'rgb(29, 33, 37)', `theme: the background is the Didactika dark one (${bg})`);
  await page.reload();
  await sleep(1200);
  ok(
    (await theme(page)) === 'dark' && (await page.evaluate(() => window.__themeAtLoad)) === 'dark',
    'theme: after reloading it is dark from the first instant',
  );
  const other = await ctx.newPage();
  await other.goto(base + '#/login');
  await sleep(1200);
  await btn.click();
  await sleep(400);
  ok(
    (await theme(page)) === 'light' && (await stored()) === null,
    'theme: back to the one of the system, nothing stays stored',
  );
  ok((await theme(other)) === 'light', 'theme: the other tab follows');
  await other.close();
  await page.emulateMedia({ colorScheme: 'dark' });
  await page
    .waitForFunction(() => document.documentElement.dataset.theme === 'dark', null, { timeout: 4000 })
    .catch(() => {});
  await sleep(300);
  ok(
    (await theme(page)) === 'dark' && (await name()) === 'Cambiar a tema claro',
    'theme: with nothing stored it follows the system, and the button with it',
  );
  await btn.click();
  await sleep(300);
  await page.emulateMedia({ colorScheme: 'light' });
  await sleep(300);
  await page.emulateMedia({ colorScheme: 'dark' });
  await sleep(300);
  ok(
    (await theme(page)) === 'light' && (await stored()) === 'light',
    'theme: a choice against the system stays when the system changes',
  );
  await ctx.close();
}

// ---------- the app in both themes: cover, journey, story and admin
for (const scheme of ['light', 'dark']) {
  const { ctx, page } = await fresh({ colorScheme: scheme, tag: `app ${scheme}` });
  await page.goto(base + '#/demo/person');
  await sleep(2600);
  ok(
    (await page.locator('.topbar .theme-btn').count()) === 1 && (await page.locator('.topbar .menu').count()) === 1,
    `app ${scheme}: the top bar has the theme button and the language menu`,
  );
  ok((await page.locator('.topbar select').count()) === 0, `app ${scheme}: the native language select is gone`);
  const pages = [
    ['home', '#/home'],
    ['journey', '#/journey'],
    ['wrapped', '#/wrapped'],
    ['admin-overview', '#/demo/admin'],
    ['admin-data', '#/admin/data'],
    ['admin-studio', '#/admin/studio'],
    ['admin-signin', '#/admin/signin'],
    ['admin-sync', '#/admin/sync'],
  ];
  for (const [name, hash] of pages) {
    if (name === 'admin-overview') {
      await page.goto(base + hash);
    } else
      await page.evaluate((h) => {
        location.hash = h;
      }, hash);
    await sleep(2200);
    ok((await hscroll(page)) <= 0, `${name} ${scheme}: no horizontal scroll`);
    await snap(page, `${name}-${scheme}`);
  }
  // switching from the top bar works on a signed-in screen too
  await page.evaluate(() => {
    location.hash = '#/home';
  });
  await sleep(1200);
  await page.locator('.topbar .theme-btn').click();
  await sleep(400);
  ok(
    (await theme(page)) === (scheme === 'light' ? 'dark' : 'light'),
    `app ${scheme}: the button of the top bar changes the theme`,
  );
  await ctx.close();
}
for (const [w, h] of SIZES) {
  const { ctx, page } = await fresh({ viewport: { width: w, height: h }, tag: `home ${w}` });
  await page.goto(base + '#/demo/person');
  await sleep(2400);
  ok((await hscroll(page)) <= 0, `home ${w}px: no horizontal scroll`);
  const top = await page.$eval('.topbar-in', (e) => ({ over: e.scrollWidth > e.clientWidth + 1 }));
  ok(!top.over, `home ${w}px: the top bar fits`);
  await snap(page, `home-${w}`);
  await ctx.close();
}

ok(
  log.length === 0,
  `no console or CSP errors and no failed requests${log.length ? '\n  ' + [...new Set(log)].join('\n  ') : ''}`,
);
await browser.close();
server.kill();
console.log(failures.length ? `\n${failures.length} checks fail` : '\nAll correct');
process.exit(failures.length ? 1 : 0);
