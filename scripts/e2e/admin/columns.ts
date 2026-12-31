/** Number, sparkline and text of a row on one centre line, and columns that do not move. */
import type { Browser, Page } from '../../utils/playwright.types.ts';
import { bad, ok, REAL } from './config.ts';
import { mockGithub } from './github.ts';
import { go, shot } from './page.ts';
import { adminSession, session } from './session.ts';

/** Number, sparkline and text of a row sit on one centre line. */
export async function oneLine(page: Page, w: number): Promise<void> {
  const off = await page.evaluate(() => {
    const mid = (el: Element) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      const b = r.getBoundingClientRect();
      return b.top + b.height / 2;
    };
    const box = (el: Element) => {
      const b = el.getBoundingClientRect();
      return b.top + b.height / 2;
    };
    const shown = (el: Element) => el && el.getClientRects().length > 0;
    return [...document.querySelectorAll<HTMLElement>('.dtable tbody tr')].slice(0, 6).flatMap((tr) => {
      const n = tr.querySelector<HTMLElement>('.cell-spark b')!;
      const at = mid(n);
      const out = [];
      const svg = tr.querySelector<HTMLElement>('.cell-spark svg')!;
      if (shown(svg)) out.push(['sparkline', box(svg) - at]);
      const date = tr.querySelector<HTMLElement>('.cell-date')!;
      if (shown(date) && getComputedStyle(tr).display === 'table-row') out.push(['date', mid(date) - at]);
      out.push(['cell', box(n.closest('td')!) - at]);
      return (out as [string, number][]).filter(([, d]) => Math.abs(d) > 1).map(([k, d]) => `${k} ${d.toFixed(1)}px`);
    });
  });
  const cut = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.dtable .person-name b')]
      .filter((b) => b.scrollWidth > b.clientWidth)
      .map((b) => b.textContent),
  );
  if (cut.length) bad('names', `at ${w}px they are cut: ${cut.slice(0, 4).join(', ')}`);
  else ok(`names: whole at ${w}px`);
  if (off.length) bad('alignment', `at ${w}px: ${[...new Set(off)].slice(0, 4).join(', ')}`);
  else ok(`alignment: a single line at ${w}px`);
}

/** The columns do not move with a sort, a filter, a search or a page. */
export async function steadyColumns(browser: Browser): Promise<void> {
  for (const w of [1440, 1280, 1024]) {
    const s = await session(browser, { w, seed: adminSession() });
    const { page } = s;
    await mockGithub(page, {});
    const long = (i: number) =>
      i % 7 === 0 ? `Maximiliana-Alexandra Fernández de la Santísima Trinidad ${i}` : `Zed ${i}`;
    for (const file of ['index', 'summary']) {
      await page.route(`**/data/${file}.json`, async (route) => {
        const res = await route.fetch();
        const rows = await res.json();
        const more = Array.from({ length: 24 }, (_, i) => {
          const r = rows[i % rows.length];
          return {
            ...r,
            id: `more-${i}`,
            name: long(i),
            login: `zed${i}`,
            ...(file === 'index'
              ? {
                  accounts:
                    i % 7 === 0
                      ? [
                          {
                            platform: 'gitlab',
                            host: 'git.internal.engineering.example-company.test',
                            login: 'maximiliana.alexandra.fernandez',
                          },
                        ]
                      : r.accounts,
                }
              : {}),
          };
        });
        await route.fulfill({ response: res, json: [...rows, ...more] });
      });
    }
    await go(page, REAL, '#/admin/people');
    await page.waitForSelector('.dtable');
    await page.waitForTimeout(300);
    const read = () =>
      page.evaluate(() => {
        const heads = [...document.querySelectorAll<HTMLElement>('.dtable thead th')]
          .filter((h) => h.getClientRects().length)
          .map((h) => Math.round(h.getBoundingClientRect().left));
        const spill = [...document.querySelectorAll<HTMLElement>('.dtable tbody td')]
          .filter(
            (td) =>
              td.getClientRects().length &&
              [...td.querySelectorAll<HTMLElement>('*')].some(
                (c) =>
                  c.getClientRects().length &&
                  !c.closest('[popover]') &&
                  c.getBoundingClientRect().right > td.getBoundingClientRect().right + 1.5,
              ),
          )
          .map((td) => td.getAttribute('data-label'));
        const box = document.querySelector<HTMLElement>('.dtable .tablewrap')!;
        return {
          heads: heads.join(' '),
          spill: [...new Set(spill)].join(' '),
          over: box.scrollWidth - box.clientWidth,
        };
      });
    const first = await read();
    const moved: string[] = [];
    const spilled = new Set();
    const check = async (what: string) => {
      await page.waitForTimeout(150);
      const now = await read();
      if (now.heads !== first.heads) moved.push(`${what}: ${now.heads}`);
      if (now.spill) spilled.add(`${what}: ${now.spill}`);
      if (now.over > 1) spilled.add(`${what}: caja +${now.over}`);
    };
    await check('al abrir');
    await page.locator('.th-sort', { hasText: 'Person' }).click();
    await check('reverse sort');
    await page.locator('.th-sort', { hasText: 'Commits' }).click();
    await check('sort by commits');
    await page.getByRole('button', { name: 'Next page' }).click();
    await check('another page');
    const search = page.getByLabel('Search a person').first();
    await search.fill('Maximiliana');
    await check('buscar');
    await shot(page, `flow-${w}-columns-search`);
    await search.fill('nobody at all');
    await page.waitForTimeout(150);
    await search.fill('');
    await check('after the empty state');
    if (moved.length) bad('columns', `at ${w}px they move (${first.heads}) ${moved.join(' | ')}`);
    else ok(`columns: still at ${w}px`);
    if (spilled.size) bad('columns', `at ${w}px overflowing ${[...spilled].join(' | ')}`);
    else ok(`columns: nothing overflows at ${w}px`);
    await s.ctx.close();
  }
}
