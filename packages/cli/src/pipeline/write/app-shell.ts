import { cpSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { writeModuleAssets } from '../../modules';
import { connectOrigins, hardenSite } from '../../site/harden';
import type { CspOptions } from '../../site/harden.types';
import { finishPwa, hardenOffline, preparePwa } from '../../site/pwa';
import { writeSocial } from '../../site/social';
import type { WriteOptions } from '../pipeline.types';

/** The web app around the data: its files, its modules, what makes it installable and its security policy. */
export function writeApp(o: WriteOptions, web: string): void {
  const { cfg, out, log } = o;
  if (existsSync(web)) cpSync(web, out, { recursive: true });
  else log(`warning: the web app is not found in ${web}; only the data have been written`);
  if (o.modules) writeModuleAssets(out, o.modules);
  if (cfg.domain) writeFileSync(join(out, 'CNAME'), cfg.domain + '\n');
  writeFileSync(join(out, '.nojekyll'), '');
  // The site as an app: manifest and links first, then the security policy over the final pages, then the worker with the content of the shell.
  const csp: CspOptions = { ...o.csp, connect: [...(o.csp?.connect ?? []), ...connectOrigins(cfg)] };
  writeSocial(out, {
    title: cfg.title,
    languages: cfg.languages,
    url: cfg.url ?? (cfg.domain ? `https://${cfg.domain}/` : undefined),
  });
  const app = preparePwa(out, { title: cfg.title, languages: cfg.languages });
  app.warnings.forEach((w) => log(`warning: ${w}`));
  const sec = hardenSite(out, csp);
  hardenOffline(out, csp);
  const shell = finishPwa(out);
  if (shell) log(`installable app: ${shell.files.length} shell files in the offline cache (version ${shell.version})`);
  sec.warnings.forEach((w) => log(`warning: ${w}`));
}
