/** Home, the dashboard of the administration and the editor of a source with its switch for every branch. */
import { sleep } from '../../utils/wait.ts';
import { bad, DEMO } from './config.ts';
import type { Win } from './window.ts';

export async function walkPages(win: Win): Promise<void> {
  const { page } = win;
  const ready = async (hash: string, selector: string) => {
    await page.goto(`${DEMO}/${hash}`);
    await page.locator(selector).first().waitFor({ timeout: 20000 });
    await page
      .locator('.skeleton[aria-busy="true"]')
      .first()
      .waitFor({ state: 'detached', timeout: 15000 })
      .catch(() => {});
    await sleep(900);
  };
  await ready('#/demo/person/home', 'main');
  await win.check('home');
  await win.shot('home');
  // Signs in as the other person of the demonstration.
  await page.goto('about:blank');
  await ready('#/demo/admin', '.adm');
  await win.check('administration');
  await win.shot('admin');
  await ready('#/admin/data', '.adm');
  const add = page.getByRole('button', { name: 'Add a source' }).first();
  await (win.touch ? add.tap() : add.click());
  await page.locator('.modal').waitFor({ timeout: 8000 });
  const branches = page.getByRole('switch', { name: 'Include every branch' });
  if (!(await branches.count())) bad(`${win.tag} source editor`, 'there is no switch for every branch');
  else {
    await branches.scrollIntoViewIfNeeded();
    const before = await branches.isChecked();
    await (win.touch ? branches.tap() : branches.click());
    if ((await branches.isChecked()) === before)
      bad(`${win.tag} source editor`, 'the switch for every branch does not move');
  }
  await sleep(300);
  await win.check('source editor');
  await win.shot('source-editor');
  await page.keyboard.press('Escape');
}
