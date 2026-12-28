export type Dict = Record<string, string>;

/** Elige el idioma a partir de la lista del navegador. Cae al primero soportado o al de reserva. */
export function detectLocale(preferred: readonly string[], supported: readonly string[], fallback = 'en'): string {
  for (const p of preferred) {
    const base = p.toLowerCase().split('-')[0];
    const hit = supported.find((s) => s.toLowerCase() === p.toLowerCase()) ?? supported.find((s) => s.toLowerCase() === base);
    if (hit) return hit;
  }
  return supported.includes(fallback) ? fallback : (supported[0] ?? fallback);
}

export type TFn = (key: string, vars?: Record<string, string | number>) => string;

/**
 * Traductor con interpolación {nombre} y plurales por sufijo: clave_one, clave_other (usa Intl.PluralRules).
 * Si falta una cadena, usa el idioma de reserva y, en último caso, la propia clave.
 */
export function createT(dicts: Record<string, Dict>, locale: string, fallback = 'en'): TFn {
  const rules = new Intl.PluralRules(locale);
  return (key, vars) => {
    let k = key;
    if (vars && typeof vars.n === 'number') {
      const cat = rules.select(vars.n);
      for (const cand of [`${key}_${cat}`, `${key}_other`]) {
        if (dicts[locale]?.[cand] !== undefined || dicts[fallback]?.[cand] !== undefined) { k = cand; break; }
      }
    }
    const raw = dicts[locale]?.[k] ?? dicts[fallback]?.[k] ?? key;
    return raw.replace(/\{(\w+)\}/g, (_, name: string) => (vars && name in vars ? String(vars[name]) : `{${name}}`));
  };
}

/** Claves que existen en el idioma de referencia pero faltan en `locale`. Sirve para la comprobación de calidad. */
export function missingKeys(dicts: Record<string, Dict>, locale: string, reference = 'en'): string[] {
  const ref = Object.keys(dicts[reference] ?? {});
  return ref.filter((k) => dicts[locale]?.[k] === undefined);
}
