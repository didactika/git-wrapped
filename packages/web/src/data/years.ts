import { useEffect, useState } from 'preact/hooks';
import { yearAvailable, type WrappedBundle } from '@git-wrapped/core';
import type { PersonFile, PublicConfig } from './site.types';
import { bundleYear, sortedKeys } from '../ui/labels';

export interface PublishedYear {
  key: string;
  year: string;
}

/** The years a person has a Wrapped of, oldest first, whether their files are loaded or not. */
export function publishedYears(file: PersonFile): PublishedYear[] {
  if (file.light) return file.light.years.map((y) => ({ key: y.key, year: y.end.slice(0, 4) }));
  return sortedKeys(file.bundles).map((key) => ({ key, year: bundleYear(file.bundles[key] as WrappedBundle) }));
}

/** Whether the site publishes any year at all: what tells a site that has not opened its first year from a person without activity. */
export function anyYearPublished(
  cfg: Pick<PublicConfig, 'years' | 'generatedAt' | 'timezone' | 'publishOn' | 'rollover'>,
): boolean {
  const rule = cfg.years;
  if (!rule) return true;
  const ctx = {
    now: new Date(cfg.generatedAt),
    timezone: cfg.timezone,
    publishOn: cfg.publishOn,
    rollover: cfg.rollover,
  };
  for (let year = 1990, last = ctx.now.getUTCFullYear() + 1; year <= last; year++)
    if (yearAvailable(rule, year, ctx)) return true;
  return false;
}

/** The Wrapped of one year, loading its file the first time it is asked for. */
export function useYear(
  file: PersonFile | null,
  key: string | undefined,
): { bundle: WrappedBundle | null; failed: boolean; loading: boolean } {
  const [, redraw] = useState(0);
  const [failed, setFailed] = useState<string | null>(null);
  const bundle = (file && key ? file.bundles[key] : undefined) ?? null;
  useEffect(() => {
    if (!file?.load || !key || file.bundles[key]) return;
    let live = true;
    setFailed(null);
    file.load(key).then(
      () => live && redraw((n) => n + 1),
      () => live && setFailed(key),
    );
    return () => {
      live = false;
    };
  }, [file, key]);
  const gone = !!key && failed === key;
  return { bundle, failed: gone, loading: !bundle && !gone && !!key && !!file?.load };
}
