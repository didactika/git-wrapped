import type { TFn, WrappedBundle } from '@git-wrapped/core';

/** Translated name of an archetype, badge or modifier; custom rules carry their own names. */
export function ruleLabel(t: TFn, locale: string, b: WrappedBundle, key: string, id: string, field: 'name' | 'description' = 'name'): string {
  const tr = t(key);
  if (tr !== key) return tr;
  const c = b.profile.custom?.[id]?.[field];
  if (typeof c === 'string') return c;
  if (c) return c[locale] ?? c[locale.split('-')[0] as string] ?? c.en ?? Object.values(c)[0] ?? id;
  return id;
}
export const archetypeName = (t: TFn, locale: string, b: WrappedBundle): string | null => (b.profile.archetype ? ruleLabel(t, locale, b, `archetype.${b.profile.archetype.id}`, b.profile.archetype.id) : null);

/** The calendar year a Wrapped ends in, whatever its period is called. */
export const bundleYear = (b: WrappedBundle): string => b.period.end.slice(0, 4);
/** Keys of the bundles of a person file, oldest first. */
export const sortedKeys = (bundles: Record<string, WrappedBundle>): string[] => Object.keys(bundles).sort((a, b) => ((bundles[a] as WrappedBundle).period.end < (bundles[b] as WrappedBundle).period.end ? -1 : 1));
