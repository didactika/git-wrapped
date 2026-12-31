import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseConfig } from '@git-wrapped/core';
import {
  assertNoSecrets,
  buildCsp,
  connectOrigins,
  hardenHtml,
  hardenSite,
  headersFile,
  isInside,
  normalizeOrigin,
  readLimited,
  resolveInside,
} from '../../src/site/harden';
import { buildDemo, buildFromConfig, writeSite } from '../../src/pipeline';
import { finishPwa, hardenOffline, preparePwa } from '../../src/site/pwa';
import { fakeWeb } from '../site-fixture';

const now = new Date('2026-12-28T10:00:00Z');
const tmp = () => mkdtempSync(join(tmpdir(), 'gw-sec-'));

const directive = (csp: string, name: string) =>
  csp
    .split(';')
    .map((d) => d.trim())
    .find((d) => d.startsWith(`${name} `)) ?? '';

/** A page as Vite leaves it, plus what the source of the web carries for development. */
const PAGE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="referrer" content="origin" />
    <meta http-equiv="Content-Security-Policy" content="default-src *; script-src 'unsafe-inline' 'unsafe-eval'; connect-src https://*" />
    <title>x</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter" />
    <script type="module" crossorigin src="./assets/index-abc.js"></script>
    <link rel="stylesheet" crossorigin href="./assets/index-abc.css">
  </head>
  <body><div id="app"></div></body>
</html>`;

describe('content security policy', () => {
  it('is strict by default', () => {
    const csp = buildCsp();
    expect(directive(csp, 'default-src')).toBe("default-src 'self'");
    expect(directive(csp, 'script-src')).toBe("script-src 'self'");
    expect(directive(csp, 'style-src')).toBe("style-src 'self'");
    expect(directive(csp, 'connect-src')).toBe("connect-src 'self' https://api.github.com");
    expect(directive(csp, 'font-src')).toBe("font-src 'self'");
    for (const d of ['object-src', 'base-uri', 'form-action', 'frame-src', 'media-src'])
      expect(directive(csp, d)).toBe(`${d} 'none'`);
    expect(csp).not.toMatch(/unsafe-eval|\*|https:(?!\/\/)/);
    expect(csp).not.toContain('frame-ancestors'); // only works as a header
    expect(buildCsp({ header: true })).toContain("frame-ancestors 'none'");
  });
  it('accepts connection origins and normalises them, but never a full wildcard or http', () => {
    expect(
      directive(
        buildCsp({ connect: ['auth.example.org', 'https://keys.example.org/path?x=1', 'https://api.github.com'] }),
        'connect-src',
      ),
    ).toBe("connect-src 'self' https://api.github.com https://auth.example.org https://keys.example.org");
    expect(normalizeOrigin('https://*.example.org')).toBe('https://*.example.org');
    for (const bad of ['*', 'https:', 'https://*', 'http://x.org', '', 'javascript:alert(1)', 'https://a b'])
      expect(() => normalizeOrigin(bad), bad).toThrow();
    expect(directive(buildCsp({ styleInline: true }), 'style-src')).toBe("style-src 'self' 'unsafe-inline'");
  });
  it('derives the connection origins from the auth section, if present', () => {
    expect(connectOrigins({})).toEqual([]);
    expect(connectOrigins(parseConfig('title: x'))).toEqual([]);
    const more = parseConfig(
      [
        'auth:',
        '  providers:',
        '    - { type: gitea, host: git.example.com, client_id: a }',
        '    - { type: codeberg, client_id: b }',
        '    - { type: bitbucket, client_id: c, proxy: "https://auth.example.org" }',
        '    - { type: azure-devops, client_id: d }',
        '    - { type: forgejo, host: hidden.example.com, client_id: e, visible: false }',
      ].join('\n'),
    );
    expect(connectOrigins(more).sort()).toEqual([
      'https://api.bitbucket.org',
      'https://auth.example.org',
      'https://codeberg.org',
      'https://git.example.com',
      'https://login.microsoftonline.com',
    ]);
    const cfg = {
      auth: {
        key_proxy: 'https://keys.example.org/',
        github: { client_id: 'a', proxy: 'https://gh.example.org/auth' },
        gitlab: [{ host: 'gitlab.example.com', client_id: 'b' }],
        providers: [
          { type: 'gitlab', client_id: 'c' },
          { type: 'gitlab', host: 'hidden.example.com', visible: false, client_id: 'd' },
          { type: 'github', proxy: 'https://gh2.example.org', client_id: 'e' },
        ],
      },
    };
    expect(connectOrigins(cfg).sort()).toEqual([
      'https://gh.example.org',
      'https://gh2.example.org',
      'https://gitlab.com',
      'https://gitlab.example.com',
      'https://keys.example.org',
    ]);
  });
});

describe('generated index.html', () => {
  it('replaces any previous policy and removes what is remote', () => {
    const r = hardenHtml(PAGE);
    expect(r.html.match(/Content-Security-Policy/gi)).toHaveLength(1);
    expect(r.html).not.toContain('unsafe-eval');
    expect(r.html).not.toContain('fonts.googleapis.com');
    expect(r.removed).toEqual(['https://fonts.googleapis.com', 'https://fonts.googleapis.com/css2?family=Inter']);
    expect(r.html).toContain('src="./assets/index-abc.js"');
    expect(r.html).toContain('href="./assets/index-abc.css"');
    expect(r.html.match(/name="referrer" content="no-referrer"/g)).toHaveLength(1);
    expect(r.html.indexOf('Content-Security-Policy')).toBeLessThan(r.html.indexOf('<script'));
    expect(r.html.indexOf('charset')).toBeLessThan(r.html.indexOf('Content-Security-Policy'));
  });
  it('an inline script is authorised by its hash, not with unsafe-inline', () => {
    const body = 'window.__x = 1;';
    const r = hardenHtml(PAGE.replace('</head>', `<script>${body}</script><style>a{color:red}</style></head>`));
    expect(directive(r.csp, 'script-src')).toBe(
      `script-src 'self' 'sha256-${createHash('sha256').update(body).digest('base64')}'`,
    );
    expect(directive(r.csp, 'style-src')).toContain("'sha256-");
    expect(directive(r.csp, 'script-src')).not.toContain('unsafe-inline');
  });
  it('rejects what the policy would block: remote script, inline handlers, javascript: and remote resources', () => {
    expect(() => hardenHtml(PAGE.replace('./assets/index-abc.js', 'https://cdn.example/x.js'))).toThrow(
      /remote script/,
    );
    expect(() => hardenHtml(PAGE.replace('./assets/index-abc.js', '//cdn.example/x.js'))).toThrow(/remote script/);
    expect(() => hardenHtml(PAGE.replace('<div id="app">', '<div id="app" onclick="x()">'))).toThrow(/event handler/);
    expect(() => hardenHtml(PAGE.replace('<div id="app">', '<a href="javascript:alert(1)">'))).toThrow(/javascript/);
    expect(() => hardenHtml(PAGE.replace('<div id="app">', '<img src="https://t.example/p.gif">'))).toThrow(
      /remote resource/,
    );
    expect(() => hardenHtml('<p>no head</p>')).toThrow(/head/);
  });
  it('the starting HTML of the web hardens without errors and keeps no remote resources', () => {
    const src = readFileSync(fileURLToPath(new URL('../../../web/index.html', import.meta.url)), 'utf8');
    const r = hardenHtml(src);
    expect(r.html).not.toMatch(/(?:src|href)\s*=\s*["']https?:/);
    expect(directive(r.csp, 'script-src')).toBe("script-src 'self'");
  });
  it('hardenSite writes index.html and _headers, and warns about remote resources in the style sheets', () => {
    const out = tmp();
    mkdirSync(join(out, 'assets'));
    writeFileSync(join(out, 'index.html'), PAGE);
    writeFileSync(join(out, 'assets', 'a.css'), '@font-face{src:url(https://fonts.gstatic.com/x.woff2)}');
    const r = hardenSite(out, { connect: ['https://auth.example.org'] });
    expect(r.applied).toBe(true);
    expect(r.warnings.join('\n')).toMatch(/a\.css/);
    const h = readFileSync(join(out, '_headers'), 'utf8');
    for (const k of [
      'Content-Security-Policy',
      "frame-ancestors 'none'",
      'Referrer-Policy: no-referrer',
      'Permissions-Policy: ',
      'X-Content-Type-Options: nosniff',
      'https://auth.example.org',
    ])
      expect(h).toContain(k);
    expect(h).toBe(headersFile({ connect: ['https://auth.example.org'] }));
    expect(hardenSite(tmp()).applied).toBe(false);
  });
});

describe('paths and sizes', () => {
  it('the paths of rules and modules do not leave the configuration or working directory', () => {
    const base = tmp();
    expect(resolveInside(base, 'rules.yml')).toBe(join(base, 'rules.yml'));
    expect(() => resolveInside(base, '../../../../etc/passwd', [base])).toThrow(/outside/);
    expect(() =>
      resolveInside(base, process.platform === 'win32' ? 'C:\\Windows\\win.ini' : '/etc/passwd', [base]),
    ).toThrow(/outside/);
    expect(isInside(join(base, 'a', 'b'), base)).toBe(true);
    expect(isInside(base + '-otro', base)).toBe(false);
    expect(isInside(join(base, '..data', 'x'), base)).toBe(true);
    expect(isInside(join(base, '..'), base)).toBe(false);
    expect(isInside(join(base, '..', 'x'), base)).toBe(false);
  });
  it('limits the size of the files read', () => {
    const f = join(tmp(), 'big.txt');
    writeFileSync(f, 'x'.repeat(100));
    expect(readLimited(f, 100)).toHaveLength(100);
    expect(() => readLimited(f, 99, 'The test file')).toThrow(/maximum/);
  });
  it('detects a secret written in the output without repeating it in the message', () => {
    const d = tmp();
    mkdirSync(join(d, 'data'));
    const secret = 'ghp_' + 'Q'.repeat(30);
    writeFileSync(join(d, 'data', 'x.json'), '{"ok":1}');
    expect(() => assertNoSecrets(d, [secret, 'corto'])).not.toThrow();
    writeFileSync(join(d, 'data', 'y.json'), `{"t":"${Buffer.from(secret).toString('base64')}"}`);
    const err = (() => {
      try {
        assertNoSecrets(d, [secret]);
      } catch (e) {
        return e as Error;
      }
    })();
    expect(err?.message).toMatch(/y\.json/);
    expect(err?.message).not.toContain(secret);
  });
});

describe('whole site', () => {
  const web = () => {
    const w = tmp();
    writeFileSync(join(w, 'index.html'), PAGE);
    return w;
  };
  it('a demo site carries the policy in the HTML and in _headers', async () => {
    const out = tmp();
    await buildDemo({ out, webDir: web(), now, log: () => {} });
    const html = readFileSync(join(out, 'index.html'), 'utf8');
    expect(html).toContain("script-src 'self';");
    expect(html).not.toContain('googleapis');
    expect(existsSync(join(out, '_headers'))).toBe(true);
  });
  it('the id of a person cannot write outside data/people', async () => {
    const cfg = parseConfig('demo: true');
    const ev = (await import('@git-wrapped/core')).emptyEvents();
    ev.commits.push({
      repo: 'r',
      sha: 'a',
      date: '2026-02-01T10:00:00Z',
      additions: 1,
      deletions: 0,
      files: 1,
      message: 'm',
      langs: {},
      merge: false,
    });
    const out = tmp();
    const mk = (id: string) => ({ person: { id, name: 'X', accounts: [] }, events: ev, sources: [] as string[] });
    await expect(
      writeSite({ cfg, assembled: [mk('../../escape')], out, now, env: {}, log: () => {}, webDir: web() }),
    ).rejects.toThrow(/person identifier/);
    await expect(
      writeSite({ cfg, assembled: [mk('a'), mk('A')], out: tmp(), now, env: {}, log: () => {}, webDir: web() }),
    ).rejects.toThrow(/Repeated person/);
    expect(existsSync(join(out, '..', 'escape.json'))).toBe(false);
  });
  it('the keys file and the cache cannot be inside the site', async () => {
    const out = tmp();
    const cfg = parseConfig('encrypt: true\ndemo: true');
    await expect(
      writeSite({
        cfg,
        assembled: [],
        out,
        now,
        env: {},
        log: () => {},
        keysOut: join(out, 'keys.json'),
        webDir: web(),
      }),
    ).rejects.toThrow(/inside the site/);
    const dir = tmp();
    const f = join(dir, 'wrapped.yml');
    writeFileSync(f, 'people_mode: list\n');
    await expect(
      buildFromConfig(f, { out, cache: join(out, '.wrapped', 'd.json'), now, log: () => {}, env: {} }),
    ).rejects.toThrow(/inside the site/);
  });
  it('a short or malformed master key is rejected without showing it', async () => {
    const cfg = parseConfig('encrypt: true');
    for (const bad of ['corta', Buffer.alloc(16).toString('base64url'), '***'.repeat(20)]) {
      const err = await writeSite({
        cfg,
        assembled: [],
        out: tmp(),
        now,
        env: { WRAPPED_MASTER_KEY: bad },
        log: () => {},
        webDir: web(),
      }).catch((e: Error) => e);
      expect((err as Error).message).toMatch(/WRAPPED_MASTER_KEY/);
      expect((err as Error).message).not.toContain(bad);
    }
  });
  it('a token that ends up in the data stops the publication', async () => {
    const token = 'ghp_' + 'T'.repeat(30);
    const cfg = parseConfig('demo: true');
    const out = tmp();
    const ev = (await import('@git-wrapped/core')).emptyEvents();
    ev.commits.push({
      repo: 'r',
      sha: 'a',
      date: '2026-02-01T10:00:00Z',
      additions: 1,
      deletions: 0,
      files: 1,
      message: 'm',
      langs: {},
      merge: false,
    });
    // the name of a person (a datum of the source) contains the token of the environment
    const a = { person: { id: 'ana', name: `Ana ${token}`, accounts: [] }, events: ev, sources: [] as string[] };
    await expect(
      writeSite({ cfg, assembled: [a], out, now, env: { GITHUB_TOKEN: token }, log: () => {}, webDir: web() }),
    ).rejects.toThrow(/secret/);
  });
  it('in encrypted mode, neither the master key nor the personal ones show in the output', async () => {
    const out = tmp();
    const keys = join(tmp(), 'keys.json');
    const cfgDir = tmp();
    const repo = tmp();
    const g = {
      ...process.env,
      GIT_AUTHOR_NAME: 'Ana',
      GIT_AUTHOR_EMAIL: 'ana@x.io',
      GIT_COMMITTER_NAME: 'Ana',
      GIT_COMMITTER_EMAIL: 'ana@x.io',
    };
    execFileSync('git', ['init', '-q', '-b', 'main', repo]);
    writeFileSync(join(repo, 'a.ts'), 'export const a = 1;\n');
    execFileSync('git', ['-C', repo, 'add', '-A']);
    execFileSync('git', ['-C', repo, 'commit', '-q', '-m', 'feat: a'], {
      env: { ...g, GIT_AUTHOR_DATE: '2026-02-01T10:00:00+00:00', GIT_COMMITTER_DATE: '2026-02-01T10:00:00+00:00' },
    });
    const cfg = join(cfgDir, 'wrapped.yml');
    writeFileSync(
      cfg,
      `encrypt: true\nperiod: { mode: calendar-year, year: 2026 }\npeople_mode: list\nsources:\n  - type: git\n    path: ${JSON.stringify(repo)}\npeople:\n  - id: ana\n    name: Ana\n    accounts: [{ platform: github, login: ana }]\n    aliases: ["email:ana@x.io"]\n`,
    );
    const master = 'M'.repeat(43);
    await buildFromConfig(cfg, {
      out,
      keysOut: keys,
      now,
      log: () => {},
      env: { WRAPPED_MASTER_KEY: master },
      webDir: web(),
      fetch: users,
    });
    const k = JSON.parse(readFileSync(keys, 'utf8')) as { people: Record<string, { key: string }> };
    const all: string[] = [];
    const walk = (d: string) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const p = join(d, e.name);
        if (e.isDirectory()) walk(p);
        else all.push(readFileSync(p, 'latin1'));
      }
    };
    walk(out);
    expect(all.length).toBeGreaterThan(3);
    for (const text of all) {
      expect(text).not.toContain(master);
      expect(text).not.toContain((k.people.ana as { key: string }).key);
      expect(text).not.toContain('ana@x.io');
    }
  });
});

// The identifier of the accounts is asked to the provider: here a fake one answers, so that the test does not depend on the network.
const users = (async () => new Response('{"id":1}')) as typeof fetch;

describe('privacy of the public site', () => {
  it('no e-mail reaches the site, not even with all contributors of a local repository', async () => {
    const repo = tmp();
    const out = tmp();
    const cfgDir = tmp();
    const g = {
      ...process.env,
      GIT_AUTHOR_NAME: 'Ana Dev',
      GIT_AUTHOR_EMAIL: 'ana.secreta@x.io',
      GIT_COMMITTER_NAME: 'Ana Dev',
      GIT_COMMITTER_EMAIL: 'ana.secreta@x.io',
    };
    execFileSync('git', ['init', '-q', '-b', 'main', repo]);
    for (let i = 0; i < 3; i++) {
      writeFileSync(join(repo, `f${i}.ts`), `export const a = ${i};\n`);
      execFileSync('git', ['-C', repo, 'add', '-A']);
      execFileSync(
        'git',
        ['-C', repo, 'commit', '-q', '-m', `feat: ${i}\n\nCo-authored-by: Luis <luis.secreto@x.io>`],
        {
          env: {
            ...g,
            GIT_AUTHOR_DATE: `2026-0${i + 1}-10T10:00:00+00:00`,
            GIT_COMMITTER_DATE: `2026-0${i + 1}-10T10:00:00+00:00`,
          },
        },
      );
    }
    const cfg = join(cfgDir, 'wrapped.yml');
    writeFileSync(
      cfg,
      `period: { mode: calendar-year, year: 2026 }\nsources:\n  - type: git\n    path: ${JSON.stringify(repo)}\n`,
    );
    await buildFromConfig(cfg, {
      out,
      now,
      log: () => {},
      env: {},
      webDir: (() => {
        const w = tmp();
        writeFileSync(join(w, 'index.html'), PAGE);
        return w;
      })(),
    });
    const files: string[] = [];
    const walk = (d: string) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const p = join(d, e.name);
        if (e.isDirectory()) walk(p);
        else files.push(p);
      }
    };
    walk(out);
    expect(files.some((f) => f.includes('people'))).toBe(true);
    for (const f of files) {
      const text = readFileSync(f, 'utf8');
      expect(text, f).not.toMatch(/secret[ao]@|@x\.io/);
    }
    const index = JSON.parse(readFileSync(join(out, 'data/index.json'), 'utf8')) as {
      id: string;
      name: string;
      login?: string;
    }[];
    expect(index[0]?.name).toBe('Ana Dev');
    expect(index[0]?.login).toBe('ana.secreta');
  });
});

describe('check of the site in continuous integration', () => {
  const script = fileURLToPath(new URL('../../../../scripts/checks/check-site.mjs', import.meta.url));
  const run = (dir: string) => {
    try {
      execFileSync(process.execPath, [script, dir], { stdio: 'pipe' });
      return '';
    } catch (e) {
      return String((e as { stderr: Buffer }).stderr);
    }
  };
  it('accepts a hardened site and rejects one without policy or with inline scripts', () => {
    const ok = fakeWeb();
    writeFileSync(join(ok, 'index.html'), PAGE);
    preparePwa(ok, { title: 'x', languages: ['en'] });
    hardenSite(ok);
    hardenOffline(ok, {});
    finishPwa(ok);
    expect(run(ok)).toBe('');
    const bare = tmp();
    writeFileSync(join(bare, 'index.html'), PAGE.replace(/<meta http-equiv[^>]*>/, ''));
    writeFileSync(join(bare, '_headers'), '');
    expect(run(bare)).toMatch(/CSP policy/);
    const inline = tmp();
    writeFileSync(join(inline, 'index.html'), PAGE.replace('</head>', '<script>x()</script></head>'));
    hardenSite(inline);
    expect(run(inline)).toMatch(/inline script/);
  });
});
