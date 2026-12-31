/** What a reader hears of a dialog: it has a name, takes the focus and gives it back to what opened it. */
import { sleep } from '../../utils/wait.ts';
import type { Locator, Page } from '../../utils/playwright.types.ts';
import { axe, bad } from './config.ts';

const DIALOG = '[role="dialog"],[role="alertdialog"]';

/**
 * Opens a dialog with the keyboard, checks it and closes it with Escape. `opener` is what is pressed; a menu item that goes
 * away with its menu gives the focus back to what opened the menu, named by `home`.
 */
export async function dialog(page: Page, where: string, opener: Locator, home: Locator = opener): Promise<void> {
  await opener.focus();
  await page.keyboard.press('Enter');
  const box = page.locator(DIALOG).first();
  if (
    !(await box.waitFor({ timeout: 8000 }).then(
      () => true,
      () => false,
    ))
  ) {
    bad(where, 'the dialog did not open with the keyboard');
    return;
  }
  await sleep(700);
  const state = await page.evaluate((selector) => {
    const el = document.querySelector(selector)!;
    const by = (el.getAttribute('aria-labelledby') ?? '')
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ');
    return {
      name: (el.getAttribute('aria-label') || by).trim(),
      focus: el.contains(document.activeElement),
    };
  }, DIALOG);
  if (!state.name) bad(where, 'the dialog has no name');
  if (!state.focus) bad(where, 'the dialog does not take the focus');
  await axe(page, where);
  await page.keyboard.press('Escape');
  const closed = await page
    .locator(DIALOG)
    .first()
    .waitFor({ state: 'detached', timeout: 8000 })
    .then(
      () => true,
      () => false,
    );
  if (!closed) {
    bad(where, 'Escape does not close the dialog');
    return;
  }
  await sleep(200);
  if (!(await home.evaluate((el) => el === document.activeElement).catch(() => false))) {
    const on = await page.evaluate(
      () => `${document.activeElement?.tagName}.${document.activeElement?.getAttribute('class') ?? ''}`,
    );
    bad(where, `the focus does not go back to what opened the dialog (it is on ${on})`);
  }
}
