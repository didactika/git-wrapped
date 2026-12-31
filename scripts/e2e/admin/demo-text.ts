/** The sign-in of an instance with an example person, and full names in the people list, in Spanish. */
import type { Browser } from '../../utils/playwright.types.ts';
import { bad, DEMO, ok, REAL } from './config.ts';
import { mockGithub } from './github.ts';
import { go, shot, shotFull } from './page.ts';
import { adminSession, session } from './session.ts';

/** Invented names of an ordinary length: they must be read whole on a desktop. */
const FULL_NAMES = [
  'Maximiliana Echevarrieta',
  'Leopoldo Villamarín Soto',
  'Bernardina Quintanilla R',
  'Evaristo Montemayor Luna',
];

/** The sign-in of an instance with an example person, and full names in the people list, in Spanish. */
export async function demoText(browser: Browser): Promise<void> {
  const notes = {
    public: 'La persona de ejemplo es ficticia; la administración muestra la actividad pública real del equipo.',
    mixed: 'La persona de ejemplo es ficticia; la administración muestra la actividad real del equipo.',
    demo: 'Datos ficticios. Eliges un rol, no una persona.',
  };
  for (const w of [1440, 1280, 360])
    for (const [kind, base, patch] of [
      ['public', REAL, { demoId: 'demo', publicData: true }],
      ['mixed', REAL, { demoId: 'demo' }],
      ['demo', DEMO, null],
    ] as [keyof typeof notes, string, Record<string, unknown> | null][]) {
      const s = await session(browser, { w, locale: 'es-ES' });
      const { page } = s;
      if (patch)
        await page.route('**/data/config.json', async (route) => {
          const res = await route.fetch();
          await route.fulfill({ response: res, json: { ...(await res.json()), ...patch } });
        });
      await go(page, base, '#/login');
      await page.waitForSelector('.login-demo');
      await page.waitForTimeout(600);
      if (kind === 'public') await shotFull(page, `demotext-${w}-signin`);
      const text = await page.locator('.login-card').innerText();
      if (!text.includes(notes[kind]) || (kind !== 'demo' && text.includes('datos ficticios')))
        bad('example text', `${kind} at ${w}px: ${text.replace(/\s+/g, ' ').slice(-260)}`);
      else ok(`example text: ${kind} at ${w}px`);
      await s.ctx.close();
    }
  for (const w of [1440, 1280, 1024, 360]) {
    const s = await session(browser, { w, locale: 'es-ES', seed: adminSession() });
    const { page } = s;
    await mockGithub(page, {});
    await page.route('**/data/index.json', async (route) => {
      const res = await route.fetch();
      const rows = await res.json();
      FULL_NAMES.forEach((name, i) => {
        rows[i] = { ...rows[i], name };
      });
      await route.fulfill({ response: res, json: rows });
    });
    await go(page, REAL, '#/admin/people');
    await page.waitForSelector('.dtable');
    await page.waitForTimeout(400);
    await shot(page, `demotext-${w}-people`);
    const read = () =>
      page.evaluate(() => ({
        cut: [...document.querySelectorAll<HTMLElement>('.dtable .person-name b')]
          .filter((b) => b.scrollWidth > b.clientWidth)
          .map((b) => b.textContent),
        untitled: [...document.querySelectorAll<HTMLElement>('.dtable .person-name b')].filter((b) => !b.title).length,
        over: Math.max(
          document.documentElement.scrollWidth - document.documentElement.clientWidth,
          document.querySelector<HTMLElement>('.dtable .tablewrap')!.scrollWidth -
            document.querySelector<HTMLElement>('.dtable .tablewrap')!.clientWidth,
        ),
        heads: [...document.querySelectorAll<HTMLElement>('.dtable thead th')]
          .map((h) => Math.round(h.getBoundingClientRect().left))
          .join(' '),
      }));
    const first = await read();
    if (first.over > 1) bad('long names', `at ${w}px there is sideways scroll: ${first.over}`);
    else ok(`long names: no scroll at ${w}px`);
    if (first.untitled || (w === 1440 && first.cut.length))
      bad('long names', `at ${w}px cut: ${first.cut.join(', ')}; without title ${first.untitled}`);
    else ok(`long names: ${w === 1440 ? 'whole' : 'with title'} at ${w}px`);
    if (w >= 1024) {
      await page.locator('.th-sort', { hasText: 'Persona' }).click();
      await page.waitForTimeout(150);
      const now = await read();
      if (now.heads !== first.heads || now.over > 1)
        bad('long names', `at ${w}px the columns move: ${first.heads} / ${now.heads}`);
      else ok(`long names: columns still at ${w}px`);
    }
    await s.ctx.close();
  }
}
