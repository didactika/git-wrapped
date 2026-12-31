// What a network shows when a link to the site is shared, read as the crawler of LinkedIn reads it: with no scripts, the
// title, the description, the Open Graph tags, the card and the image itself.
//
//   npm run build && node scripts/e2e/preview/preview.ts                 the demonstration site, built with and without an address
//   node scripts/e2e/preview/preview.ts https://wrapped.example.org/     published sites, only read
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from '../../utils/paths.ts';
import { checkList } from '../../utils/report.ts';
import { startServer } from '../../utils/server.ts';
import { serverUp } from '../../utils/wait.ts';

const AGENT = 'LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)';
const { failures, ok } = checkList();
const get = (url: string) => fetch(url, { headers: { 'user-agent': AGENT }, redirect: 'follow' });

const decode = (s: string) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

/** The title and the meta tags of the page, by their name or property. */
function tags(html: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const [meta] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const id = /\s(?:name|property)="([^"]*)"/i.exec(meta)?.[1];
    const content = /\scontent="([^"]*)"/i.exec(meta)?.[1];
    if (id && content !== undefined) found.set(id, decode(content));
  }
  found.set('title', decode(/<title>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim() ?? ''));
  return found;
}

/**
 * One page. With `address`, the public address it was built for, it has a picture; `served` is where that address is
 * answered from here, when it is not published.
 */
async function preview(page: string, address: string | null, served?: string): Promise<void> {
  const res = await get(page);
  ok(res.status === 200, `${page}: answers ${res.status}`);
  const t = tags(await res.text());
  for (const id of ['title', 'description', 'og:title', 'og:description', 'og:type', 'twitter:card'])
    ok(!!t.get(id), `${page}: ${id} “${t.get(id) ?? ''}”`);
  if (!address) {
    // Crawlers only take an absolute picture: without an address there is none, and the card says so.
    ok(!t.has('og:image') && !t.has('og:url'), `${page}: without a public address there is no og:url nor og:image`);
    ok(t.get('twitter:card') === 'summary', `${page}: the card without picture is “summary”`);
    return;
  }
  ok(t.get('og:url') === address, `${page}: og:url “${t.get('og:url') ?? ''}” is the address of the site`);
  ok(t.get('twitter:card') === 'summary_large_image', `${page}: the card is the large one`);
  const image = t.get('og:image') ?? '';
  ok(/^https:\/\//.test(image), `${page}: og:image “${image}” is absolute`);
  if (!/^https:\/\//.test(image)) return;
  const picture = await get(served ? image.replace(address, served) : image);
  const type = picture.headers.get('content-type') ?? '';
  const body = Buffer.from(await picture.arrayBuffer());
  ok(picture.status === 200 && type.startsWith('image/'), `${image}: answers ${picture.status} ${type}`);
  // The size is in the header of a PNG.
  const png = body.subarray(1, 4).toString() === 'PNG';
  const [w, h] = png ? [body.readUInt32BE(16), body.readUInt32BE(20)] : [0, 0];
  ok(w >= 1200 && h >= 627, `${image}: a PNG of ${w}x${h}, at least 1200x627`);
  ok(body.length < 5 * 1024 * 1024, `${image}: ${Math.round(body.length / 1024)} KB, under 5 MB`);
  ok(
    t.get('og:image:width') === String(w) && t.get('og:image:height') === String(h),
    `${image}: the size the page declares is the real one`,
  );
}

const published = process.argv.slice(2).filter((a) => a.startsWith('http'));
if (published.length) for (const url of published) await preview(url, url);
else {
  // The demonstration as built without an address, and as built for one: the same command that publishes it.
  const dir = mkdtempSync(join(tmpdir(), 'wrapped-preview-'));
  for (const [name, port, domain] of [
    ['plain', 8091, null],
    ['addressed', 8092, 'preview.example.org'],
  ] as const) {
    const site = join(dir, name);
    execFileSync(process.execPath, [
      join(ROOT, 'packages/cli/dist/cli.js'),
      'demo',
      '--out',
      site,
      ...(domain ? ['--domain', domain] : []),
    ]);
    const server = startServer(site, port);
    const served = `http://localhost:${port}/`;
    await serverUp(served);
    await preview(served, domain ? `https://${domain}/` : null, served);
    server.kill();
  }
}
console.log(failures.length ? `\n${failures.length} problems` : '\nno problems');
process.exit(failures.length ? 1 : 0);
