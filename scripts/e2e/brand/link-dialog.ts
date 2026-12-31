/** The personal link dialog. */
import { sleep } from '../../utils/wait.ts';
import { base, fresh, hscroll, ok, snap } from './context.ts';

export async function linkDialog(): Promise<void> {
  const { ctx, page } = await fresh({ tag: 'link' });
  await page.goto(base + '#/login');
  await sleep(1500);
  const trigger = page.locator('.login-link');
  await trigger.focus();
  await page.keyboard.press('Enter');
  await sleep(400);
  ok((await page.locator('dialog.dlg[open]').count()) === 1, 'link: the button opens the modal dialog');
  ok(
    await page.evaluate(
      () => document.activeElement?.tagName === 'INPUT' && !!document.activeElement.closest('dialog'),
    ),
    'link: focus moves to the field',
  );
  ok(
    await page.evaluate(() => !!document.querySelector<HTMLElement>('dialog[open]')?.matches(':modal')),
    'link: it is truly modal (the rest of the page is inert)',
  );
  await snap(page, 'link-empty');
  const input = page.locator('dialog input');
  await input.fill('hola');
  await sleep(900);
  ok(
    (await page.locator('dialog .form-error').count()) === 1,
    'link: “hola” is flagged as invalid inline, without sending',
  );
  await snap(page, 'link-invalid');
  await input.fill('https://x.example/#u=ana');
  await sleep(200);
  ok((await page.locator('dialog .form-error').innerText()).length > 20, 'link: a cut link has its own notice');
  await input.fill('https://x.example/#u=ana&k=abc123');
  await sleep(200);
  ok(
    (await page.locator('dialog .form-ok').count()) === 1 && (await page.locator('dialog .form-error').count()) === 0,
    'link: a complete one is marked as correct',
  );
  await snap(page, 'link-ok');
  await input.fill('');
  await page.evaluate(() => navigator.clipboard.writeText('https://x.example/#u=nobody&k=key'));
  await page.locator('dialog .link-paste').click();
  await sleep(300);
  ok(
    (await input.inputValue()) === 'https://x.example/#u=nobody&k=key',
    'link: “Pegar” brings the clipboard into the field',
  );
  await page.keyboard.press('Escape');
  await sleep(300);
  ok((await page.locator('dialog[open]').count()) === 0, 'link: Escape closes the dialog');
  ok(
    await page.evaluate(() => document.activeElement?.classList.contains('login-link')),
    'link: focus returns to the button that opened it',
  );
  await trigger.click();
  await sleep(300);
  await page.mouse.click(5, 5);
  await sleep(300);
  ok((await page.locator('dialog[open]').count()) === 0, 'link: pressing outside closes it');
  await trigger.click();
  await sleep(300);
  await page.locator('dialog input').fill('https://x.example/#u=nobody&k=key');
  await page.locator('dialog button[type=submit]').click();
  await sleep(1500);
  ok(
    (await page.locator('.alert-danger').count()) === 1 && (await page.locator('dialog[open]').count()) === 0,
    'link: a key that does not open leaves the notice on sign-in',
  );
  await page.locator('.alert-danger >> text=/otro enlace/i').click();
  await sleep(300);
  ok((await page.locator('dialog[open]').count()) === 1, 'link: the notice offers to try another link');
  ok((await hscroll(page)) <= 0, 'link: no horizontal scroll with the dialog open');
  await ctx.close();
  for (const [w, h] of [
    [360, 640],
    [768, 1024],
  ]) {
    const m = await fresh({ viewport: { width: w, height: h }, tag: `link ${w}` });
    await m.page.goto(base + '#/login');
    await sleep(1500);
    await m.page.locator('.login-link').click();
    await sleep(1000);
    const box = await m.page.locator('dialog .dlg-in').boundingBox();
    ok(
      box && box.x >= 0 && box.x + box.width <= w + 1 && box.y >= 0 && box.y + box.height <= h + 1,
      `link ${w}px: the dialog fits the screen`,
    );
    await snap(m.page, `link-${w}`);
    await m.ctx.close();
  }
}
