import { PLATFORMS, type Source } from '@git-wrapped/core';
import { collectAzure } from './azure';
import { collectBitbucket, collectBitbucketServer } from './bitbucket';
import { emptyResult } from '../shared/common';
import type { CollectContext, CollectResult } from '../shared/common.types';
import { collectGerrit } from './gerrit';
import { collectLocalGit } from '../git/git';
import { collectGitRemoteSource, collectGogs } from '../git/gitremote';
import { collectGitea } from './gitea';
import { collectSourceHut } from './sourcehut';

/** Name of the folder of a local repository, with Windows or Unix paths. */
export const folderName = (path: string): string => path.split(/[\\/]/).filter(Boolean).pop() ?? 'repo';

/**
 * Reads a configuration source and returns its normalised events, by account key.
 * GitHub and GitLab have collectors of their own (see `collectGitHubOrg` and `collectGitLabGroups`) because
 * they return more data; the rest goes through here.
 */
export async function collectApiSource(
  src: Exclude<Source, { type: 'github' | 'gitlab' }>,
  ctx: CollectContext,
): Promise<CollectResult> {
  switch (src.type) {
    case 'bitbucket':
      return collectBitbucket(src, ctx);
    case 'bitbucket-server':
      return collectBitbucketServer(src, ctx);
    case 'gitea':
    case 'forgejo':
    case 'codeberg':
      return collectGitea(src, ctx);
    case 'gogs':
      return collectGogs(src, ctx);
    case 'azure-devops':
      return collectAzure(src, ctx);
    case 'sourcehut':
      return collectSourceHut(src, ctx);
    case 'gerrit':
      return collectGerrit(src, ctx);
    case 'git-remote':
      return collectGitRemoteSource(src, ctx);
    case 'git': {
      const { events, names } = await collectLocalGit(src.path, src.name ?? folderName(src.path), ctx.since, {
        branches: src.branches ?? 'all',
      });
      return { ...emptyResult(), events, names };
    }
    default:
      throw new Error(
        `Unsupported source type: ${(src as { type: string }).type} (see ${Object.keys(PLATFORMS).join(', ')})`,
      );
  }
}
