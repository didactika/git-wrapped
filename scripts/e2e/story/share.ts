/** The share sheet of the screens: the images in every format, the links, the download and the clipboard. */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sleep, waitFn } from '../../utils/wait.ts';
import { FORMATS, only, shard, shards } from './config.ts';
import type { geometryChecks } from './geometry.ts';
import type { legibilityChecks } from './legibility.ts';
import { fail, note } from './report.ts';
import type { View } from './view.types.ts';

export async function walkShares(
  view: View,
  { covered }: ReturnType<typeof geometryChecks>,
  { closeButton, contrast }: ReturnType<typeof legibilityChecks>,
): Promise<void> {
  const { page, cfg, dir, vp, desk, count, flush, goto } = view;
      const shareIdx =
        only ?? [...Array(count).keys()].filter((i) => vp === '1440' || [0, 1, 11, 19, 21, count - 1].includes(i));
      const mine = shareIdx.filter((_, k) => k % shards === shard - 1);
      for (const i of mine) {
        await goto(i);
        const name = await page.evaluate(
          (i) => document.querySelectorAll<HTMLElement>('.stage .slide')[i].className.match(/sl-(\w+)/)![1]!,
          i,
        );
        await page.locator('.shr-btn[data-a="share"]').click();
        try {
          await waitFn(
            page,
            () => {
              const im = document.querySelector<HTMLImageElement>('.sh-img');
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
                const im = document.querySelector<HTMLImageElement>('.sh-img');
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
            const im = document.querySelector<HTMLImageElement>('.sh-img');
            return [im!.naturalWidth, im!.naturalHeight];
          });
          if (dims[0] !== FORMATS[f][0] || dims[1] !== FORMATS[f][1])
            fail(cfg, `${name}/${f}: the image is ${dims.join('x')} and should be ${FORMATS[f].join('x')}`);
          await page.screenshot({ path: join(dir, `h${String(i).padStart(2, '0')}-${name}-${f}.png`) });
          if (vp === '1440' || only) {
            // keeps the image just as it would be shared
            const b64 = await page.evaluate(() => {
              const im = document.querySelector<HTMLImageElement>('.sh-img');
              const c = document.createElement('canvas');
              c.width = im!.naturalWidth;
              c.height = im!.naturalHeight;
              c.getContext('2d')!.drawImage(im!, 0, 0);
              return c.toDataURL('image/png').split(',')[1];
            });
            writeFileSync(join(dir, `img${String(i).padStart(2, '0')}-${name}-${f}.png`), Buffer.from(b64, 'base64'));
          }
        }
        const geo = await page.evaluate(() => {
          const st = document.querySelector<HTMLElement>('.stage')!.getBoundingClientRect();
          const sh = document.querySelector<HTMLElement>('.dt-sheet')!.getBoundingClientRect();
          const side = !!document.querySelector<HTMLElement>('.dt-side')!;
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
          const links = await page.evaluate(() => [...document.querySelectorAll<HTMLAnchorElement>('.sh-net')].map((a) => a.href));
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
                return 'error ' + (e as Error).message;
              }
            });
            if (!/image\/png/.test(clip)) fail(cfg, `the clipboard does not have the image: ${clip}`);
          } else note(cfg, 'no copy button (the browser does not support ClipboardItem)');
          await page.screenshot({ path: join(dir, `h${String(i).padStart(2, '0')}-${name}-acciones.png`) });
        }
        await page.keyboard.press('Escape');
        await sleep(1300);
        const open = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('.dt-layer')].map(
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
        [...document.querySelectorAll<HTMLElement>('.dt-layer')].map(
          (l) => l.className + ' foco=' + document.activeElement?.tagName + '.' + document.activeElement?.className,
        ),
      );
      if (left.length) fail(cfg, `opening and closing at once leaves the sheet open: ${left.join()}`);
      const csp = (await page.evaluate(() => window.__csp)).filter((c) => !/^script-src eval \S+:\d+:\d+ *$/.test(c));
      /* the zod probe (new Function) is caught and runs nothing */ for (const c of csp)
        fail(cfg, `CSP violation: ${c}`);
}
