import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CompiledModules } from './modules.types';

/** Writes modules.js and modules.css in the site and links them from the page (before the scripts of the app). */
export function writeModuleAssets(out: string, c: CompiledModules): void {
  writeFileSync(join(out, 'modules.js'), c.js);
  if (c.css) writeFileSync(join(out, 'modules.css'), c.css);
  const page = join(out, 'index.html');
  let html = readFileSync(page, 'utf8');
  const tags = `${c.css ? '    <link rel="stylesheet" href="./modules.css" />\n' : ''}    <script src="./modules.js"></script>\n`;
  if (!/<\/head>/i.test(html))
    throw new Error('The index.html of the site has no </head>: the modules cannot be linked.');
  html = html.replace(/<\/head>/i, `${tags}  </head>`);
  writeFileSync(page, html);
}
