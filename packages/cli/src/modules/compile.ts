import { moduleApiEntry } from './resolve';

/**
 * APIs that a module must not use: storage of the browser, network, dynamic code and the clipboard of scripts.
 * It is a check on the compiled text, not a sandbox: the Content Security Policy of the site is the wall, this tells the author early.
 */
const FORBIDDEN: [RegExp, string][] = [
  [/\bsessionStorage\b/, 'sessionStorage'],
  [/\blocalStorage\b/, 'localStorage'],
  [/\bindexedDB\b/, 'indexedDB'],
  [/\bdocument\s*\.\s*cookie\b/, 'document.cookie'],
  [/\bfetch\s*\(/, 'fetch'],
  [/\bXMLHttpRequest\b/, 'XMLHttpRequest'],
  [/\bWebSocket\b/, 'WebSocket'],
  [/\bEventSource\b/, 'EventSource'],
  [/\bsendBeacon\b/, 'sendBeacon'],
  [/\bimportScripts\b/, 'importScripts'],
  [/(?<![\w.$])eval\s*\(/, 'eval'],
  [/\bnew\s+Function\b/, 'new Function'],
  [/(?<![\w.$])Function\s*\(/, 'Function'],
  [/\bserviceWorker\b/, 'serviceWorker'],
  [/\bimport\s*\(/, 'import()'],
];

export function forbiddenApis(code: string): string[] {
  return FORBIDDEN.filter(([re]) => re.test(code)).map(([, name]) => name);
}

export async function bundle(entry: string, cwd: string): Promise<{ js: string; inputs: string[] }> {
  const { build } = await import('esbuild');
  const api = moduleApiEntry();
  let r;
  try {
    r = await build({
      stdin: {
        contents: `import ${JSON.stringify(entry)};`,
        resolveDir: cwd,
        sourcefile: 'modules-entry.js',
        loader: 'js',
      },
      bundle: true,
      write: false,
      format: 'iife',
      platform: 'browser',
      target: 'es2022',
      minify: true,
      legalComments: 'none',
      charset: 'utf8',
      logLevel: 'silent',
      metafile: true,
      alias: { '@git-wrapped/module-api': api },
      loader: { '.css': 'text', '.json': 'json', '.txt': 'text', '.svg': 'text', '.html': 'text' },
      define: { 'process.env.NODE_ENV': '"production"' },
    });
  } catch (e) {
    const errs = (e as { errors?: { text: string; location?: { file: string; line: number } | null }[] }).errors;
    const detail = errs?.length
      ? errs.map((x) => `${x.text}${x.location ? ` (${x.location.file}:${x.location.line})` : ''}`).join('\n  - ')
      : (e as Error).message;
    throw new Error(`The module could not be compiled:\n  - ${detail}`);
  }
  return { js: r.outputFiles[0]?.text ?? '', inputs: Object.keys(r.metafile.inputs) };
}
