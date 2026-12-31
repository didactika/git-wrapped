// The demonstration site in the engines the other tests do not use: WebKit, the nearest thing to an iPhone and an iPad that
// can be automated, and Firefox. Home, the story in three designs moved by touch, swipe, buttons and keys, a detail sheet,
// the image of a shared screen, the dashboard and the editor of a source, in light and dark. It fails on console errors,
// uncaught errors, failed requests, sideways scroll, controls out of the screen and screens that do not advance.
//
//   node scripts/dev/serve.ts dist-demo 8080 &
//   OUT=out node scripts/e2e/devices/devices.ts iphone|iphone-landscape|ipad|ipad-landscape|firefox-390|firefox-1440
//
// Options (environment): DESIGNS=classic,magazine,terminal
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bad, DESIGNS, DEVICES, engines, OUT, problems } from './config.ts';
import { walkPages } from './pages.ts';
import { walkStory } from './story.ts';
import { open } from './window.ts';

const name = process.argv[2] ?? '';
const device = DEVICES[name];
if (!device) {
  console.error(`Usage: node scripts/e2e/devices/devices.ts ${Object.keys(DEVICES).join('|')}`);
  process.exit(2);
}
const browser = await engines[device.engine].launch();
const failed = (where: string) => (e: unknown) => {
  const message = String((e as Error).message);
  console.log(message);
  bad(where, message.split('\n')[0]!);
};
for (const scheme of ['light', 'dark']) {
  const win = await open(browser, name, device, scheme);
  await walkPages(win).catch(failed(`${win.tag} pages`));
  await win.check('pages', false);
  await win.ctx.close();
}
for (const design of DESIGNS) {
  const win = await open(browser, name, device);
  await walkStory(win, design).catch(async (e) => {
    failed(`${win.tag} ${design}`)(e);
    await win.shot(`${design}-failed`).catch(() => {});
  });
  await win.check(`${design} story`, false);
  await win.ctx.close();
}
await browser.close();
writeFileSync(join(OUT, 'problems.txt'), problems.join('\n'));
console.log(problems.length ? `\n${problems.length} problems` : '\nno problems');
process.exit(problems.length ? 1 : 0);
