/** Screenshots for the documentation (WebP). */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sleep } from '../../utils/wait.ts';
import { BIP, FIREFOX, IPHONE, toWebp } from './context.ts';
import { cover } from './install.ts';

export async function documentationScreens(docsDir: string): Promise<void> {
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
