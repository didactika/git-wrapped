/** What must hold on any screen of any engine: nothing scrolls sideways and no control is out of the screen. */
import type { Page } from '../../utils/playwright.types.ts';

/** Problems of what is shown now. Controls inside a box that scrolls sideways on purpose (tabs, chips, tables) are its own. */
export function outside(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const de = document.documentElement;
    if (de.scrollWidth > de.clientWidth + 1) out.push(`sideways scroll (${de.scrollWidth} > ${de.clientWidth})`);
    const scrolls = de.scrollHeight > de.clientHeight + 1;
    const scroller = (el: Element): boolean => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const s = getComputedStyle(p);
        if (/auto|scroll/.test(s.overflowX + s.overflowY)) return true;
      }
      return false;
    };
    // With a dialog or a sheet open only what is in it can be used.
    const scope = document.querySelector('.modal, .drawer, .dt-sheet') ?? document.body;
    for (const el of scope.querySelectorAll<HTMLElement>('button,a[href],input,select,textarea,[role="button"]')) {
      if (el.closest('[inert]') || (el.closest('.slide') && !el.closest('.slide.on'))) continue;
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      // Not painted, or painted only for who reads the screen (1px boxes, the skip link).
      if (s.visibility === 'hidden' || s.opacity === '0' || r.width <= 1 || r.height <= 1 || scroller(el)) continue;
      if (el.matches('.skip,.skip-link,.sr,.nv')) continue;
      const side = r.left < -1 || r.right > innerWidth + 1;
      const tall = !scrolls && (r.top < -1 || r.bottom > innerHeight + 1);
      if (side || tall)
        out.push(
          `out of the screen: ${el.tagName.toLowerCase()}.${String(el.getAttribute('class')).split(' ')[0]} “${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}” at ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)} in ${innerWidth}x${innerHeight}`,
        );
    }
    return out;
  });
}
