/** The server of the test: the site at “/” and a copy at “/sub/”, with the _headers headers as Netlify would set them. */
import { cpSync, existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { port, site } from './config.ts';

const work = mkdtempSync(join(tmpdir(), 'gw-pwa-e2e-'));
export const dirs = { root: join(work, 'root'), sub: join(work, 'sub') };
cpSync(site, dirs.root, { recursive: true });
cpSync(site, dirs.sub, { recursive: true });
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.enc': 'text/plain',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};
interface HeaderBlock {
  path: string;
  h: Record<string, string>;
}

const headerBlocks = (() => {
  const f = join(site, '_headers');
  if (!existsSync(f)) return [];
  const out: HeaderBlock[] = [];
  let cur: HeaderBlock | null = null;
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    if (!line.startsWith(' ')) {
      cur = { path: line.trim(), h: {} };
      out.push(cur);
    } else if (cur) {
      const i = line.indexOf(':');
      cur.h[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  return out;
})();
const headersFor = (rel: string): Record<string, string> =>
  Object.assign(
    {},
    ...headerBlocks
      .filter(
        (b) =>
          b.path === '/*' ||
          b.path === `/${rel}` ||
          (b.path.endsWith('/*') && `/${rel}`.startsWith(b.path.slice(0, -1))),
      )
      .map((b) => b.h),
  );
let server: Server;

export function start(): Promise<void> {
  return new Promise((ok) => {
    server = createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://x');
      let p = decodeURIComponent(url.pathname);
      let dir = dirs.root;
      if (p === '/sub') {
        res.writeHead(301, { location: '/sub/' }).end();
        return;
      }
      if (p.startsWith('/sub/')) {
        dir = dirs.sub;
        p = p.slice('/sub'.length);
      }
      p = normalize(p).replace(/^(\.\.[/\\])+/, '');
      const rel = p.endsWith('/') ? `${p.slice(1)}index.html` : p.slice(1);
      try {
        const body = readFileSync(join(dir, rel));
        res
          .writeHead(200, { 'content-type': TYPES[extname(rel)] ?? 'application/octet-stream', ...headersFor(rel) })
          .end(body);
      } catch {
        res.writeHead(404).end('not found');
      }
    }).listen(port, ok);
  });
}

export const stop = (): Promise<void> =>
  new Promise((ok) => {
    server.closeAllConnections?.();
    server.close(() => ok());
  });
