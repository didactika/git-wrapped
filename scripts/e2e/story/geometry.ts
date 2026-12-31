/** What fits where: the side panel, the moving background, the strip of screens and the content of each screen. */
import { join } from 'node:path';
import { sleep } from '../../utils/wait.ts';
import { fail, note } from './report.ts';
import type { View } from './view.types.ts';

export function geometryChecks({ page, cfg, dir }: View) {
    /** Elements of the screen that end up under the side panel. */
    const covered = () =>
      page.evaluate(() => {
        const sheet = document.querySelector<HTMLElement>('.dt-side .dt-sheet')!;
        if (!sheet) return [];
        const q = sheet.getBoundingClientRect();
        const slide = document.querySelector<HTMLElement>('.stage .slide.on')!;
        const out = [];
        for (const el of slide.querySelectorAll<HTMLElement>('.pane *')) {
          if (el.closest('.odo') || el.tagName === 'defs') continue;
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          const r = el.getBoundingClientRect();
          // The print keeps turning: the box of the turned square grows, what is drawn on it is a circle as wide as the canvas.
          const stage = document.querySelector<HTMLElement>('.stage')!;
          const scale = stage.getBoundingClientRect().width / stage.offsetWidth;
          const right = el.matches('canvas.print') ? r.left + r.width / 2 + (el.offsetWidth * scale) / 2 : r.right;
          if (r.width && r.height && right > q.left + 1)
            out.push(
              `${el.tagName.toLowerCase()}.${String((el.className as unknown as Partial<SVGAnimatedString>)?.baseVal ?? el.className).split(' ')[0]} ${Math.round(right - q.left)}px`,
            );
        }
        return out.slice(0, 4);
      });
    const info = (i: number) =>
      page.evaluate((i) => {
        const s = document.querySelectorAll<HTMLElement>('.stage .slide')[i];
        const stage = document.querySelector<HTMLElement>('.stage')!.getBoundingClientRect();
        const bad = [];
        const mode = document.querySelector<HTMLElement>('.stage')!.dataset.mode;
        // The visible part of an element: what is left after clipping it with the ancestors that hide overflow (up to the screen, not including it).
        const visible = (el: Element) => {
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
        for (const el of s.querySelectorAll<HTMLElement>('*')) {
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
              `${el.tagName.toLowerCase()}.${String((el.className as unknown as Partial<SVGAnimatedString>)?.baseVal ?? el.className).split(' ')[0]} outside the stage (${Math.round(v.l - stage.left)},${Math.round(v.t - stage.top)} ${Math.round(v.r - v.l)}x${Math.round(v.b - v.t)})`,
            );
        }
        // cut text: an element with text whose content is wider than its box and is not seen whole
        for (const el of s.querySelectorAll<HTMLElement>('.say,.mega,.h2,.arch,.huge,.unit,.foot,.k')) {
          if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow !== 'visible')
            bad.push(`cut text in ${el.className}`);
        }
        let fill = null;
        if (mode === 'wide') {
          const pv = s.querySelector<HTMLElement>('.pv')!;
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
    const edgesCovered = async (name: string) => {
      const st = (await page.locator('.stage').boundingBox())!;
      for (const [fx, fy] of [
        [0.005, 0.005],
        [0.995, 0.005],
        [0.005, 0.995],
        [0.995, 0.995],
      ]) {
        await page.mouse.move(st.x + st.width * fx, st.y + st.height * fy);
        await sleep(500);
        const gap = await page.evaluate(() => {
          const s = document.querySelector<HTMLElement>('.stage .slide.on')!;
          const a = s.getBoundingClientRect();
          const b = s.querySelector<HTMLElement>('.bgfx')!.getBoundingClientRect();
          return Math.max(b.left - a.left, b.top - a.top, a.right - b.right, a.bottom - b.bottom);
        });
        if (gap > 0) {
          fail(cfg, `${name}: the background leaves a strip of ${gap.toFixed(1)}px with the pointer at ${fx},${fy}`);
          break;
        }
      }
    };
    /** The screen strip: every segment fits without scrolling, can be clicked and shows its name without moving the strip. */
    const strip = async () => {
      const r = await page.evaluate(() => {
        const rail = document.querySelector<HTMLElement>('.rail')!;
        const box = rail.querySelector<HTMLElement>('.rail-in')!;
        const q = box.getBoundingClientRect();
        const st = document.querySelector<HTMLElement>('.stage')!.getBoundingClientRect();
        const th = [...box.querySelectorAll<HTMLElement>('.th')].map((e) => ({
          r: e.getBoundingClientRect(),
          bar: e.querySelector<HTMLElement>('.tb')!.getBoundingClientRect().height,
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
        const before = (await th.boundingBox())!;
        await th.hover();
        await sleep(250);
        const tip = await th.locator('.tt').evaluate((e) => {
          const q = e.getBoundingClientRect();
          return { shown: getComputedStyle(e).visibility === 'visible', in: q.left >= 0 && q.right <= innerWidth };
        });
        const after = (await th.boundingBox())!;
        if (!tip.shown || !tip.in) fail(cfg, `strip: the label of segment ${k} is not fully visible`);
        if (Math.abs(after.y - before.y) > 0.5 || Math.abs(after.x - before.x) > 0.5)
          fail(cfg, 'strip: something moves on hover');
        if (k === 0) await page.screenshot({ path: join(dir, 'strip.png') });
      }
      await page.mouse.move(0, 0);
    };
  return { covered, info, edgesCovered, strip };
}
