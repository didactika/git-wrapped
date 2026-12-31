/** The colour of the bar, the layout of the installed app and going back with hash routes. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sleep } from '../../utils/wait.ts';
import { base } from './config.ts';
import { demo, ok, open, shot } from './context.ts';
import { dirs } from './server.ts';

/** Colour of the bar and layout of the installed app. */
export async function appearance(): Promise<void> {
  for (const scheme of ['light', 'dark']) {
    const { ctx, page } = await open({ colorScheme: scheme }, 'color');
    await demo(page);
    await sleep(300);
    const r = await page.evaluate(() => ({
      metas: [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map((m) => [
        m.content,
        m.media,
      ]),
      card: getComputedStyle(document.documentElement).getPropertyValue('--bs-card-bg').trim(),
    }));
    ok(
      r.metas.length === 1 && r.metas[0][0] === r.card && !r.metas[0][1],
      `theme-color in ${scheme} follows the theme: ${JSON.stringify(r.metas)} (card ${r.card})`,
    );
    if (scheme === 'light') {
      await page.emulateMedia({ colorScheme: 'dark' });
      await sleep(400);
      const c = await page.evaluate(() => document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content);
      ok(c !== r.card && /^#/.test(c), `when the system turns dark, theme-color changes (${c})`);
    }
    await ctx.close();
  }
  {
    const { ctx, page } = await open(
      { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true },
      'story',
    );
    await demo(page);
    await page.evaluate(() => {
      location.hash = '#/wrapped';
    });
    await sleep(1200);
    const c = await page.evaluate(() => document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content);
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
    const before = await page.evaluate(
      () => getComputedStyle(document.querySelector<HTMLElement>('.container')!).maxWidth,
    );
    const rules = [
      ...assets.matchAll(
        /@media\s*\(display-mode:\s*standalone\)\s*and\s*\(min-width:\s*1200px\)[^{]*\{([^{}]*\{[^{}]*\})\}/g,
      ),
    ]
      .map((m) => m[1])
      .join('\n');
    ok(rules.includes('.container'), 'rule of the width of the installed window found in the style sheet');
    await page.addStyleTag({ content: rules });
    const after = await page.evaluate(
      () => getComputedStyle(document.querySelector<HTMLElement>('.container')!).maxWidth,
    );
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
}
