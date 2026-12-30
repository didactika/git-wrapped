// Writes dist/designs.json, the catalogue the build of a site deals its years from, out of the design.json of each design.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, 'src/story/designs');
const catalogue = readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(join(root, d.name, 'design.json'))).map((d) => {
  const meta = JSON.parse(readFileSync(join(root, d.name, 'design.json'), 'utf8'));
  return { id: meta.id, since: meta.since, palettes: meta.palettes.length };
});
writeFileSync(resolve(here, 'dist/designs.json'), JSON.stringify(catalogue));
console.log(`designs: ${catalogue.map((d) => d.id).join(', ')}`);
