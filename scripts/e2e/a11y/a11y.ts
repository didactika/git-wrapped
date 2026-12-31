// What a screen reader would meet: WCAG 2.1 A and AA with axe, and with the accessibility tree the names, the announcements,
// the focus of the dialogs and the story with the keyboard alone.
//
//   node scripts/dev/serve.ts dist-demo 8080 & node scripts/dev/serve.ts dist-admin 8081 &
//   OUT=out node scripts/e2e/a11y/a11y.ts pages|story|admin light|dark
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromiumFromE2e } from '../../utils/playwright.ts';
import { bad, checks, OUT, problems } from './config.ts';
import { administration, pages } from './pages.ts';
import { stories } from './story.ts';

const parts = { pages, story: stories, admin: administration };
const [part = '', scheme = 'light'] = process.argv.slice(2);
const run = parts[part as keyof typeof parts];
if (!run) {
  console.error(`Usage: node scripts/e2e/a11y/a11y.ts ${Object.keys(parts).join('|')} light|dark`);
  process.exit(2);
}
const browser = await chromiumFromE2e().launch();
await run(browser, scheme).catch((e) =>
  bad(
    `${part} ${scheme}`,
    String((e as Error).message)
      .replace(/\s+/g, ' ')
      .slice(0, 400),
  ),
);
await browser.close();
writeFileSync(join(OUT, 'problems.txt'), problems.join('\n'));
console.log(`\n${checks()} states measured with axe, ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
