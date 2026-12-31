import type { RepoFilter } from '../platforms';
import type { WrappedConfig } from './schema';

/** Module of the configuration in its full form. */
export interface ModuleRef {
  path: string;
  options: Record<string, unknown>;
}
export function moduleRefs(cfg: Pick<WrappedConfig, 'modules'>): ModuleRef[] {
  return cfg.modules.map((m) =>
    typeof m === 'string' ? { path: m, options: {} } : { path: m.path, options: m.options },
  );
}
/** Simple match with * wildcards for repository names. */
export function matchGlob(pattern: string, name: string): boolean {
  const re = new RegExp('^' + pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*+/g, '.*') + '$', 'i');
  return re.test(name);
}

export function repoAllowed(filter: RepoFilter, name: string, flags: { archived?: boolean; fork?: boolean }): boolean {
  if (flags.archived && !filter.archived) return false;
  if (flags.fork && !filter.forks) return false;
  if (!filter.include.some((p) => matchGlob(p, name))) return false;
  if (filter.exclude.some((p) => matchGlob(p, name))) return false;
  return true;
}
