import { github, gitlab } from './entries/github-gitlab';
import { bitbucket, bitbucketServer } from './entries/bitbucket';
import { gitea, forgejo, codeberg, gogs } from './entries/gitea';
import { azureDevops } from './entries/azure-devops';
import { sourcehut, gerrit } from './entries/sourcehut-gerrit';
import { git, gitRemote } from './entries/git';
import type { PlatformId, PlatformInfo } from './platforms.types';

// ---------------------------------------------------------------- the catalogue

export const PLATFORMS: Record<PlatformId, PlatformInfo> = {
  github,
  gitlab,
  bitbucket,
  'bitbucket-server': bitbucketServer,
  gitea,
  forgejo,
  codeberg,
  gogs,
  'azure-devops': azureDevops,
  sourcehut,
  gerrit,
  git,
  'git-remote': gitRemote,
};

export const isPlatformId = (s: string): s is PlatformId => Object.hasOwn(PLATFORMS, s);

/** Platforms in the order they are offered: the API ones, then the git ones. */
export const PLATFORM_LIST: PlatformInfo[] = Object.values(PLATFORMS);

/** Catalogue the interface reads (can be serialised to JSON). */
export function platformCatalog(): PlatformInfo[] {
  return PLATFORM_LIST;
}
