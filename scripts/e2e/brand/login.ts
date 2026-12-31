/** Sign-in at every width, in both themes. */
import { sleep } from '../../utils/wait.ts';
import { base, fresh, hscroll, ok, SIZES, snap, theme } from './context.ts';

export async function signIn(): Promise<void> {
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
            cw: e.parentElement!.getBoundingClientRect().width,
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
        const first = e.querySelector<HTMLElement>('.login-provider, .login-tile')!;
        const fr = first?.getBoundingClientRect();
        return { top: r.top, h: innerHeight, firstBottom: fr ? fr.bottom : 0 };
      });
      ok(
        card.top < card.h && card.firstBottom <= card.h,
        `sign-in ${scheme} ${w}px: the card and its first action show without scrolling`,
      );
      const deckWords = await page.$$eval('.dcard .d-word', (els) =>
        els.map((e) => ({ over: e.scrollWidth > e.parentElement!.clientWidth + 1 })),
      );
      ok(
        deckWords.every((x) => !x.over),
        `sign-in ${scheme} ${w}px: the word of the archetype fits its screen`,
      );
      await snap(page, `login-${w}-${scheme}`);
      await ctx.close();
    }
  }
}
