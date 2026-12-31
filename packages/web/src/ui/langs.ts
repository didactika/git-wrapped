export interface LangOption {
  code: string;
  name: string;
}

const cap = (s: string, locale: string) => (s ? s.charAt(0).toLocaleUpperCase(locale) + s.slice(1) : s);

/** The languages the site offers: those of the configuration that the app has a dictionary for, each one named in its own language («Español», «English»). */
export function languageOptions(
  offered: readonly string[],
  available: readonly string[],
  names?: (code: string) => string | undefined,
): LangOption[] {
  const seen = new Set<string>();
  const out: LangOption[] = [];
  for (const code of offered) {
    if (!available.includes(code) || seen.has(code)) continue;
    seen.add(code);
    const own = names ? names(code) : ownName(code);
    out.push({ code, name: own && own.toLowerCase() !== code.toLowerCase() ? cap(own, code) : code.toUpperCase() });
  }
  return out;
}

/** The name of a language in that same language, or undefined when the browser does not know it. */
export function ownName(code: string): string | undefined {
  try {
    return new Intl.DisplayNames([code], { type: 'language' }).of(code);
  } catch {
    return undefined;
  }
}
