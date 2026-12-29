import { PLATFORMS, type Source } from '@git-wrapped/core';
import { collectAzure } from './azure';
import { collectBitbucket, collectBitbucketServer } from './bitbucket';
import { emptyResult, type CollectContext, type CollectResult } from './common';
import { collectGerrit } from './gerrit';
import { collectLocalGit } from './git';
import { collectGitRemoteSource, collectGogs } from './gitremote';
import { collectGitea } from './gitea';
import { collectSourceHut } from './sourcehut';

/** Nombre de la carpeta de un repositorio local, con rutas de Windows o de Unix. */
export const folderName = (path: string): string => path.split(/[\\/]/).filter(Boolean).pop() ?? 'repo';

/**
 * Lee una fuente de la configuración y devuelve sus eventos normalizados, por clave de cuenta.
 * Las plataformas GitHub y GitLab tienen sus propios colectores (véase `collectGitHubOrg` y `collectGitLabGroups`) porque
 * devuelven más datos; el resto pasa por aquí.
 */
export async function collectApiSource(src: Exclude<Source, { type: 'github' | 'gitlab' }>, ctx: CollectContext): Promise<CollectResult> {
  switch (src.type) {
    case 'bitbucket': return collectBitbucket(src, ctx);
    case 'bitbucket-server': return collectBitbucketServer(src, ctx);
    case 'gitea': case 'forgejo': case 'codeberg': return collectGitea(src, ctx);
    case 'gogs': return collectGogs(src, ctx);
    case 'azure-devops': return collectAzure(src, ctx);
    case 'sourcehut': return collectSourceHut(src, ctx);
    case 'gerrit': return collectGerrit(src, ctx);
    case 'git-remote': return collectGitRemoteSource(src, ctx);
    case 'git': {
      const { events, names } = await collectLocalGit(src.path, src.name ?? folderName(src.path), ctx.since);
      return { ...emptyResult(), events, names };
    }
    default: throw new Error(`Tipo de fuente no admitido: ${(src as { type: string }).type} (consulta ${Object.keys(PLATFORMS).join(', ')})`);
  }
}
