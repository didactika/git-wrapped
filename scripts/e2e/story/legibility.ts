/** What can be read and pressed: contrast, whole figures and the close button of the sheets. */
import { sleep } from '../../utils/wait.ts';
import { fail } from './report.ts';
import type { View } from './view.types.ts';

export function legibilityChecks({ page, cfg }: View) {
    /** Contrast between text and background of the main button of the sheet, at rest, under the pointer and with focus. */
    const contrast = async (where: string) => {
      const btn = page.locator('.dt-sheet .sh-primary:visible').first();
      if (!(await btn.count())) return;
      const read = () =>
        btn.evaluate((b) => {
          const cv = document.createElement('canvas');
          cv.width = cv.height = 1;
          const g = cv.getContext('2d', { willReadFrequently: true })!;
          const px = (c: string) => {
            g.clearRect(0, 0, 1, 1);
            g.fillStyle = c;
            g.fillRect(0, 0, 1, 1);
            return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3);
          };
          const lum = (c: string) =>
            px(c)
              .map((v: number) => v / 255)
              .map((v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
              .reduce((t: number, v: number, i: number) => t + v * [0.2126, 0.7152, 0.0722][i]!, 0);
          const cs = getComputedStyle(b);
          const a = lum(cs.color);
          const c = lum(cs.backgroundColor);
          return (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05);
        });
      for (const [state, act] of [
        ['reposo', async () => {}],
        ['puntero', () => btn.hover()],
        ['foco', () => btn.focus()],
      ] as [string, () => Promise<void>][]) {
        await act();
        await sleep(350);
        const k = await read();
        if (k < 4.5) fail(cfg, `${where}: contrast of the main button (${state}) ${k.toFixed(2)}`);
      }
    };
    /** On phones the hint goes over the screen: opaque background and AA contrast. */
    const capContrast = async (name: string) => {
      const k = await page.evaluate(() => {
        const c = document.querySelector<HTMLElement>('.cap')!;
        if (!c || !c.textContent) return null;
        const cv = document.createElement('canvas');
        cv.width = cv.height = 1;
        const g = cv.getContext('2d', { willReadFrequently: true })!;
        const px = (v: string) => {
          g.clearRect(0, 0, 1, 1);
          g.fillStyle = v;
          g.fillRect(0, 0, 1, 1);
          return [...g.getImageData(0, 0, 1, 1).data];
        };
        const lum = (d: number[]) =>
          d
            .slice(0, 3)
            .map((v: number) => v / 255)
            .map((v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
            .reduce((t: number, v: number, i: number) => t + v * [0.2126, 0.7152, 0.0722][i]!, 0);
        const cs = getComputedStyle(c);
        const bg = px(cs.backgroundColor);
        const a = lum(px(cs.color));
        const b = lum(bg);
        return bg[3] < 255 ? 0 : (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      });
      if (k !== null && k < 4.5) fail(cfg, `${name}: contrast of the hint ${k.toFixed(2)}`);
    };
    /** No figure of a sheet breaks into two lines or leaves its card. */
    const wholeNumbers = async (name: string) => {
      await sleep(900); /* the change of level slides the view and the figures count from zero: measured when done */
      const bad = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.dt-sheet .dt-num,.dt-sheet .dt-rv,.dt-sheet .dt-pv')]
          .filter((e) => {
            const r = document.createRange();
            r.selectNodeContents(e);
            const tops = new Set([...r.getClientRects()].filter((q) => q.width).map((q) => Math.round(q.top / 6)));
            const box = (e.closest('.dt-m') ?? e.parentElement!).getBoundingClientRect();
            const q = e.getBoundingClientRect();
            const sheet = e.closest('.dt-scroll')!.getBoundingClientRect();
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
    const closeButton = async (name: string) => {
      const bad = await page.evaluate(() => {
        const x = document.querySelector<HTMLElement>('.dt-sheet .dt-x')!;
        const sc = document.querySelector<HTMLElement>('.dt-sheet .dt-scroll')!;
        const title = document.querySelector<HTMLElement>('.dt-sheet .dt-title')!;
        if (!x || !sc || !title) return ['the close button, the body or the title is missing'];
        const a = x.getBoundingClientRect();
        const meets = (b: DOMRect) =>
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
  return { contrast, capContrast, wholeNumbers, closeButton };
}
