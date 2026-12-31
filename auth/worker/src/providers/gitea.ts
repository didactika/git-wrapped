import type { Env } from '../env.types';
import { hostClients } from './host-clients';

/** Gitea, Forgejo and Codeberg: with the identifier, only codes of that application are exchanged. */
export const giteaHosts = (env: Env): Map<string, string | undefined> => hostClients(env.GITEA_HOSTS);

export const GITEA_FAMILY = new Set(['gitea', 'forgejo', 'codeberg']);
