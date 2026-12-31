/** The native picker (Web Share with a file), emulated, in a phone window. */
import { join } from 'node:path';
import { sleep, waitFn } from '../../utils/wait.ts';
import { base, hash, out } from './config.ts';
import { browser } from './page.ts';
import { problems } from './report.ts';

export async function webShare(): Promise<void> {
  const ctx = await browser.newContext({
    viewport: { width: 420, height: 880 },
    isMobile: true,
    hasTouch: true,
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const page = await ctx.newPage();
  const errs: string[] = [];
  await page.addInitScript(() => {
    window.__shared = [];
    Object.defineProperty(navigator, 'canShare', {
      value: (d?: ShareData) => !d || !d.files || d.files.every((f) => f.type === 'image/png'),
      configurable: true,
    });
    Object.defineProperty(navigator, 'share', {
      value: async (d: ShareData) => {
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
      const im = document.querySelector<HTMLImageElement>('.sh-img');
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
