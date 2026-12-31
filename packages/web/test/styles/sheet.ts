// The style sheets as the app loads them: the files styles/index.css imports, in its order.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const styles = new URL('../../src/styles/', import.meta.url);
const read = (file: string): string => readFileSync(fileURLToPath(new URL(file, styles)), 'utf8');

/** Without comments or the spacing of the layout, one rule after another, so that a test can look for a rule. */
const bare = (css: string): string =>
  css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\( /g, '(')
    .replace(/ \)/g, ')')
    .replace(/\s*([{};:,])\s*/g, '$1')
    .replace(/\s*!important/g, '!important')
    .replace(/;}/g, '}')
    .replace(/}/g, '}\n');

export const files = [...read('index.css').matchAll(/^@import ["']\.\/([^"']+)["'];$/gm)].map((m) => {
  const name = m[1] as string;
  return { name, css: bare(read(name)) };
});

/** The sheets under a folder of styles/ (or one file of it), joined in the order of the cascade. */
export const sheet = (under = ''): string =>
  files
    .filter((f) => f.name.startsWith(under))
    .map((f) => f.css)
    .join('');
