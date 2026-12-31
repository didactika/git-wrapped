/** The command line of the test of the web as an app. */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

export const site = resolve(
  args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1]!.startsWith('--'))) ?? 'dist-demo',
);
export const shotsDir = flag('shots');
export const docsDir = flag('docs');
if (shotsDir) mkdirSync(shotsDir, { recursive: true });

export const port = 8098;
export const base = `http://localhost:${port}/`;
