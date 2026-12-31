/** The designs a build deals to its years: what the web app holds, and what the archive recorded of earlier deals. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import {
  BUILT_IN_DESIGNS,
  DesignRefSchema,
  type DesignChoice,
  type DesignRef,
  type WrappedConfig,
} from '@git-wrapped/core';
import type { Archive } from '../archive';

const FILE = 'designs.json';

/** The catalogue the web build wrote next to the app. */
export function catalogueOf(webDir: string): DesignRef[] {
  const path = join(webDir, FILE);
  return existsSync(path)
    ? z
        .array(DesignRefSchema)
        .min(1)
        .parse(JSON.parse(readFileSync(path, 'utf8')))
    : BUILT_IN_DESIGNS;
}

/** Records the deal of the years in the archive, which keeps it from then on. An archive with nothing in it is not created for this. */
export function recordDesigns(archive: Archive, dealt: Record<string, DesignChoice>): void {
  const next = { ...archive.designs, ...dealt };
  if (!archive.entries.size || JSON.stringify(next) === JSON.stringify(archive.designs)) return;
  archive.designs = next;
  archive.rewrite = true;
}

/** Nothing an administrator edits in passing (the title, the people) takes part, so it does not move the deal. */
export const designSeed = (cfg: WrappedConfig, env: Record<string, string | undefined>): string =>
  cfg.years?.design_seed ?? env.GITHUB_REPOSITORY ?? env.CI_PROJECT_PATH ?? 'git-wrapped';
