import { createT, detectLocale, type Dict, type TFn } from '@git-wrapped/core';

const mods = import.meta.glob('../locales/*.json', { eager: true, import: 'default' }) as Record<string, Dict>;
/** The administration area keeps its texts in its own files, locales/admin/<code>.json, so they are translated apart from the rest. */
const adminMods = import.meta.glob('../locales/admin/*.json', { eager: true, import: 'default' }) as Record<
  string,
  Dict
>;
export const dicts: Record<string, Dict> = {};
for (const [p, m] of Object.entries(mods)) {
  const code = /\/([\w-]+)\.json$/.exec(p)?.[1];
  if (code) dicts[code] = m;
}
for (const [p, m] of Object.entries(adminMods)) {
  const code = /\/([\w-]+)\.json$/.exec(p)?.[1];
  if (code) dicts[code] = { ...(dicts[code] ?? {}), ...m };
}
export const available = Object.keys(dicts);

const KEY = 'git-wrapped:lang';
function stored(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
export function remember(lang: string): void {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* without storage */
  }
}

/** The chosen language: the one the person saved, else the browser's, else English. */
export function pickLocale(offered: readonly string[]): string {
  const ok = offered.filter((l) => available.includes(l));
  const list = ok.length ? ok : ['en'];
  const s = stored();
  if (s && list.includes(s)) return s;
  return detectLocale(navigator.languages ?? [navigator.language], list, 'en');
}

export const makeT = (locale: string): TFn => createT(dicts, locale, 'en');
