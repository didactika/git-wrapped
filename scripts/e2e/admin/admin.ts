// End-to-end test of the administration area with Playwright (in Docker, see the usage below).
//
//   node scripts/dev/serve.ts dist-demo 8080 & node scripts/dev/serve.ts dist-admin 8081 &
//   NODE_PATH=/pw/node_modules PLAYWRIGHT_BROWSERS_PATH=/pw/browsers node scripts/e2e/admin/admin.ts
//
// Walks every page, every modal and every wizard at 1440, 1024, 768, 420 and 360 px in light and dark, in the demo (#/demo/admin)
// and in an instance with providers and administrators; checks console, CSP, horizontal scroll and touch sizes, and takes screenshots.
import fs from 'node:fs';
import path from 'node:path';
import { chromiumFromE2e } from '../../utils/playwright.ts';
import { bad, DEMO, ONLY, OUT, problems, REAL, SCHEMES, WIDTHS } from './config.ts';
import { demoText } from './demo-text.ts';
import { details } from './details.ts';
import { finishing } from './finishing.ts';
import { flows } from './flows.ts';
import { peopleFlows } from './people.ts';
import { platforms } from './platforms.ts';
import { walk } from './walk.ts';

const chromium = chromiumFromE2e();

(async () => {
  const browser = await chromium.launch();
  try {
    if (!ONLY || ONLY === 'flows') await flows(browser);
    if (!ONLY || ONLY === 'people')
      await peopleFlows(browser, 1440).catch((e) =>
        bad(
          'people',
          String((e as Error).message)
            .replace(/\s+/g, ' ')
            .slice(0, 300),
        ),
      );
    if (!ONLY || ONLY === 'people')
      await demoText(browser).catch((e) =>
        bad(
          'example text',
          String((e as Error).message)
            .replace(/\s+/g, ' ')
            .slice(0, 400),
        ),
      );
    if (!ONLY || ONLY === 'details')
      await details(browser).catch((e) => bad('details', String((e as Error).message).slice(0, 300)));
    if (!ONLY || ONLY === 'people' || ONLY === 'finishing')
      await finishing(browser).catch((e) =>
        bad(
          'finishing',
          String((e as Error).message)
            .replace(/\s+/g, ' ')
            .slice(0, 400),
        ),
      );
    if (!ONLY || ONLY === 'platforms') {
      for (const scheme of SCHEMES)
        for (const w of WIDTHS)
          await platforms(browser, w, scheme).catch((e) =>
            bad(
              `platforms ${w}-${scheme}`,
              String((e as Error).message)
                .replace(/\s+/g, ' ')
                .slice(0, 300),
            ),
          );
      await platforms(browser, 1440, 'light', 'es-ES').catch((e) =>
        bad('platforms es', String((e as Error).message).slice(0, 300)),
      );
      await platforms(browser, 360, 'light', 'es-ES').catch((e) =>
        bad('platforms es 360', String((e as Error).message).slice(0, 300)),
      );
    }
    if (!ONLY || ONLY === 'walk') {
      for (const mode of ['demo', 'real'])
        for (const scheme of SCHEMES)
          for (const w of WIDTHS) await walk(browser, mode, mode === 'demo' ? DEMO : REAL, w, scheme, 'en-US');
      await walk(browser, 'real', REAL, 1440, 'light', 'es-ES');
      await walk(browser, 'real', REAL, 360, 'light', 'es-ES');
    }
  } finally {
    await browser.close();
  }
  console.log(
    problems.length ? `\n${problems.length} problems:\n${problems.map((p) => '- ' + p).join('\n')}` : '\nno problems',
  );
  fs.writeFileSync(path.join(OUT, 'problems.txt'), problems.join('\n'));
  process.exit(problems.length ? 1 : 0);
})();
