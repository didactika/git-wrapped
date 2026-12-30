export type Dict = Record<string, string>;

/** Picks the language from the list of the browser. Falls to the first supported one or to the fallback. */
export function detectLocale(preferred: readonly string[], supported: readonly string[], fallback = 'en'): string {
  for (const p of preferred) {
    const base = p.toLowerCase().split('-')[0];
    const hit = supported.find((s) => s.toLowerCase() === p.toLowerCase()) ?? supported.find((s) => s.toLowerCase() === base);
    if (hit) return hit;
  }
  return supported.includes(fallback) ? fallback : (supported[0] ?? fallback);
}

/** `num` writes the variables that are numbers; the plural is still chosen by the number itself. */
export type TFn = (key: string, vars?: Record<string, string | number>, num?: (v: number) => string) => string;

/**
 * Translator with {name} interpolation and plurals by suffix: key_one, key_other (uses Intl.PluralRules).
 * If a string is missing, it uses the fallback language and, as a last resort, the key itself.
 */
export function createT(dicts: Record<string, Dict>, locale: string, fallback = 'en'): TFn {
  const rules = new Intl.PluralRules(locale);
  return (key, vars, num = String) => {
    let k = key;
    if (vars && typeof vars.n === 'number') {
      const cat = rules.select(vars.n);
      for (const cand of [`${key}_${cat}`, `${key}_other`]) {
        if (dicts[locale]?.[cand] !== undefined || dicts[fallback]?.[cand] !== undefined) { k = cand; break; }
      }
    }
    const raw = dicts[locale]?.[k] ?? dicts[fallback]?.[k] ?? key;
    return raw.replace(/\{(\w+)\}/g, (_, name: string) => {
      const v = vars?.[name];
      return v === undefined ? `{${name}}` : typeof v === 'number' ? num(v) : v;
    });
  };
}

/** Keys that exist in the reference language but are missing in `locale`. Used by the quality check. */
export function missingKeys(dicts: Record<string, Dict>, locale: string, reference = 'en'): string[] {
  const ref = Object.keys(dicts[reference] ?? {});
  return ref.filter((k) => dicts[locale]?.[k] === undefined);
}
