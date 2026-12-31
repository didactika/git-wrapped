import type { LangDetail } from './stats.types';

const EXT: Record<string, string> = {};
export const LANGUAGE_BY_EXT: Record<string, string> = {
  php: 'PHP',
  js: 'JavaScript',
  mjs: 'JavaScript',
  cjs: 'JavaScript',
  jsx: 'JavaScript',
  ts: 'TypeScript',
  tsx: 'TypeScript',
  mustache: 'Mustache',
  scss: 'SCSS',
  css: 'CSS',
  sass: 'SCSS',
  html: 'HTML',
  xml: 'XML',
  sql: 'SQL',
  py: 'Python',
  rb: 'Ruby',
  go: 'Go',
  rs: 'Rust',
  java: 'Java',
  kt: 'Kotlin',
  c: 'C',
  h: 'C',
  cpp: 'C++',
  cs: 'C#',
  sh: 'Shell',
  yml: 'YAML',
  yaml: 'YAML',
  json: 'JSON',
  md: 'Markdown',
  vue: 'Vue',
  svelte: 'Svelte',
  swift: 'Swift',
  lua: 'Lua',
  ex: 'Elixir',
  elm: 'Elm',
  dart: 'Dart',
};
void EXT;

export function languageDetail(
  names: string[],
  byRepo: Map<string, Map<string, number>>,
  byMonth: Map<string, Map<string, number>>,
): Record<string, LangDetail> {
  const out: Record<string, LangDetail> = {};
  for (const n of names) {
    out[n] = {
      repos: [...(byRepo.get(n) ?? [])]
        .map(([name, lines]) => ({ name, lines }))
        .sort((a, b) => b.lines - a.lines || a.name.localeCompare(b.name))
        .slice(0, 8),
      monthly: [...(byMonth.get(n) ?? [])]
        .map(([month, lines]) => ({ month, lines }))
        .sort((a, b) => a.month.localeCompare(b.month)),
    };
  }
  return out;
}
