/** The options of the accessibility test, the check of axe and its list of problems. */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import type { Page } from '../../utils/playwright.types.ts';
import { ROOT } from '../../utils/paths.ts';
import { problemList } from '../../utils/report.ts';

export const DEMO = 'http://localhost:8080';
export const REAL = 'http://localhost:8081';
export const OUT = process.env.OUT || 'dist-tmp/a11y';
mkdirSync(OUT, { recursive: true });

export const { problems, bad } = problemList('✗');

interface Violation {
  id: string;
  impact?: string;
  help: string;
  nodes: { target: unknown[]; html: string; any: { message: string }[]; all: { message: string }[] }[];
}
interface Axe {
  disableRules(rules: string[]): Axe;
  withTags(tags: string[]): Axe;
  analyze(): Promise<{ violations: Violation[] }>;
}
const AxeBuilder: new (o: { page: Page }) => Axe = createRequire(join(ROOT, 'scripts/e2e/package.json'))(
  '@axe-core/playwright',
).default;

const said = new Set<string>();
let checked = 0;
export const checks = () => checked;

/** The rules of WCAG 2.1, levels A and AA, over what the page shows now. Each fault of one element is said once. */
export async function axe(page: Page, where: string): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    // Experimental in axe: it asks for every word of a card or every initial of a picture to be in its name, which
    // WCAG 2.5.3 does not.
    .disableRules(['label-content-name-mismatch'])
    .analyze();
  checked++;
  for (const v of violations) {
    const fresh = v.nodes.filter((n) => !said.has(`${v.id} ${n.target.join(' ')}`));
    for (const n of fresh) said.add(`${v.id} ${n.target.join(' ')}`);
    if (!fresh.length) continue;
    const some = fresh
      .slice(0, 3)
      .map((n) => `${n.target.join(' ')} ${n.html.slice(0, 200)} [${[...n.any, ...n.all][0]?.message ?? ''}]`)
      .join('; ');
    bad(where, `${v.id} (${v.impact}, ${fresh.length}): ${v.help}. ${some}`);
    await page.screenshot({ path: join(OUT, `${v.id}-${where.replace(/\W+/g, '-')}.png`) });
  }
}
