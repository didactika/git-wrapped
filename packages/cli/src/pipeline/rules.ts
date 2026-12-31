import { readLimited, resolveInside } from '../site/harden';
import { parse as parseYaml } from 'yaml';
import {
  mergeRulePack,
  DEFAULT_PACK,
  type RulePack,
  getMetric,
  condMetrics,
  imagesIssues,
  CodedError,
  type WrappedConfig,
} from '@git-wrapped/core';

/** Reads your own rules (YAML) and joins them with the built-in ones. */
export function loadPack(
  cfg: WrappedConfig,
  baseDir: string,
  base: RulePack = DEFAULT_PACK,
  saved?: string | null,
): RulePack | undefined {
  const text =
    saved ??
    (cfg.rules
      ? readLimited(resolveInside(baseDir, cfg.rules, undefined, 'The rules file'), 1024 * 1024, 'The rules file')
      : null);
  if (text === null) return base === DEFAULT_PACK ? undefined : base;
  const raw = (parseYaml(text) as Partial<RulePack> & { replace_defaults?: boolean }) ?? {};
  const bad = imagesIssues(raw.images)[0];
  if (bad) throw new CodedError(`rules.image.${bad.problem}`, { id: bad.id });
  return mergeRulePack(base, raw);
}

/** Ids of images that rules name and the file does not carry: those rules are drawn with their icon or figure. */
export function missingImages(pack: RulePack): string[] {
  return [
    ...new Set(
      [...pack.badges, ...pack.archetypes].flatMap((r) =>
        r.image && !(pack.images && Object.hasOwn(pack.images, r.image)) ? [String(r.image)] : [],
      ),
    ),
  ];
}

/** Metrics the rules name that neither the engine nor the loaded modules know. */
export function unknownMetrics(pack: RulePack): string[] {
  const found = new Set<string>();
  for (const r of [...pack.badges, ...pack.modifiers, ...pack.archetypes])
    for (const m of condMetrics(r.when)) if (!getMetric(m)) found.add(m);
  for (const a of pack.archetypes) for (const p of a.score ?? []) if (!getMetric(p.metric)) found.add(p.metric);
  return [...found];
}
