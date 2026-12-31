#!/usr/bin/env node
// End-to-end test of the story player with Playwright (Chromium): walks every screen, its details
// and the share sheet at several widths, in light and dark, and fails on console errors, violations of the content
// security policy (CSP), failed requests, sideways scroll or content outside the stage. In the panels the close button
// overlaps neither the scroll bar (shown, as in a real browser) nor the title; on computers the screen strip fits whole and
// the stage takes at least 75 % of the window height. One page resized many times ends up like a page opened at each size.
// Keeps a screenshot of each step.
//
//   node scripts/dev/serve.ts dist-demo 8080 &
//   PW_MODULE=/path/to/node_modules/playwright node scripts/e2e/story/story.ts http://localhost:8080 out
//
// Options (environment variables): LOCALE=es-ES  VP=1440,420  SCHEME=light,dark  STEPS=slides,detail,share,touch,resize  DESIGNS=classic,magazine,terminal  SLIDES=0,3,5
// TOUCH=360x640,800x360  SHARD=1/3 (the share step: one screen in three)  HASH=#/demo/person/wrapped/2026
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { out, schemes, steps, vps } from './config.ts';
import { browser } from './page.ts';
import { notes, problems } from './report.ts';
import { resizeWalks } from './resize.ts';
import { stageSizes } from './sizes.ts';
import { touchScreens } from './touch.ts';
import { webShare } from './webshare.ts';
import { walkWindow } from './window.ts';

for (const vp of vps) for (const scheme of schemes) await walkWindow(vp, scheme);

if (steps.includes('slides') && !process.env.NO_SIZES) await stageSizes();
if (steps.includes('resize')) await resizeWalks();
if (steps.includes('touch') && !process.env.NO_TOUCH) await touchScreens();
if (steps.includes('share') && !process.env.NO_WEBSHARE) await webShare();

await browser.close();
writeFileSync(
  join(out, 'report.txt'),
  `PROBLEMAS (${problems.length})\n${problems.join('\n')}\n\nNOTAS (${notes.length})\n${notes.join('\n')}\n`,
);
console.log(
  `\n${problems.length ? 'FAILED' : 'ALL GOOD'}: ${problems.length} problems, ${notes.length} notes. Report in ${join(out, 'report.txt')}`,
);
process.exit(problems.length ? 1 : 0);
