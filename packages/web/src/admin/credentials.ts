/*
 * What an administrator has to do to give the instance a credential, for the way it is deployed. Only names are handled here: the
 * value of a credential never reaches the site.
 */
import { DEPLOYMENTS, sourceCredentials, type CredentialReport, type CredentialState, type CredentialStatus, type Deployment } from '@git-wrapped/core';

export interface CredentialNeed { deployment: Deployment; name: string; /** A key or a file of several lines. */ multiline?: boolean; repository?: string | null; workflow?: string }
/** One thing to do: a sentence of the locale, what to copy and where to go. */
export interface Step { text: string; params?: Record<string, string>; copy?: string; link?: { href: string; text: string } }

export const deploymentKind = (v: unknown): Deployment => DEPLOYMENTS.find((d) => d === v) ?? 'manual';
/** GitHub does not let a secret start with «GITHUB_». */
export const secretName = (name: string): string => (name.toUpperCase().startsWith('GITHUB_') ? `WRAPPED_${name}` : name);
export const isMultiline = (field: string): boolean => field === 'ssh_key_env';
const REPO = /^(?!\.+\/)[\w.-]+\/(?!\.+$)[\w.-]+$/;

export function steps(n: CredentialNeed): Step[] {
  const { name } = n; const file = name.toLowerCase();
  switch (n.deployment) {
    case 'github-actions': {
      const secret = secretName(name);
      const link = n.repository && REPO.test(n.repository) ? { href: `https://github.com/${n.repository}/settings/secrets/actions/new`, text: 'adm.cred.openSecrets' } : undefined;
      return [{ text: 'adm.cred.gha.secret', copy: secret, ...(link ? { link } : {}) }, { text: 'adm.cred.gha.line', params: { workflow: n.workflow || 'wrapped.yml' }, copy: `${name}: \${{ secrets.${secret} }}` }];
    }
    case 'gitlab-ci':
      // A masked variable holds a single line: a key goes in a variable of type File, which gives the job its path.
      return [n.multiline ? { text: 'adm.cred.gitlabFile', copy: `${name}_FILE` } : { text: 'adm.cred.gitlab', copy: name }];
    case 'compose': {
      const asFile: Step[] = [{ text: n.multiline ? 'adm.cred.compose.fileOnly' : 'adm.cred.compose.file', params: { path: `deploy/compose/secrets/sources/${file}` } }, { text: 'adm.cred.compose.fileLine', copy: `${name}_FILE=/run/credentials/${file}` }];
      return [...(n.multiline ? asFile : [{ text: 'adm.cred.compose.env', copy: `${name}=` }, ...asFile]), { text: 'adm.cred.compose.apply', copy: 'docker compose up -d sync' }];
    }
    case 'kubernetes':
      return [{ text: n.multiline ? 'adm.cred.k8s.file' : 'adm.cred.k8s.key', copy: n.multiline ? `--from-file=${name}=${file}` : name }, { text: 'adm.cred.k8s.secret' }];
    default:
      return n.multiline ? [{ text: 'adm.cred.manual.file', copy: `export ${name}_FILE=/path/to/${file}` }] : [{ text: 'adm.cred.manual.env', copy: `export ${name}=` }];
  }
}

export const STATE_TONE: Record<CredentialState | 'unknown', 'success' | 'info' | 'warning' | 'danger' | 'secondary'> = { present: 'success', app: 'info', expiring: 'warning', missing: 'danger', rejected: 'danger', unknown: 'secondary' };

export interface CredentialRow { key: string; type: string; label: string; credentials: { field: CredentialStatus['field']; name: string; state: CredentialState | 'unknown'; expires?: string }[] }

const isReport = (r: unknown): r is CredentialReport => !!r && Array.isArray((r as CredentialReport).sources);

/**
 * The credentials to list: those of the configured sources, with what the last synchronisation found for the same position, type and
 * name. When the configuration cannot be read, the report alone says which ones there are.
 */
export function credentialRows(sources: readonly ({ type: string } & Record<string, unknown>)[] | null, report: unknown, title: (s: { type: string } & Record<string, unknown>) => string): CredentialRow[] {
  const found = isReport(report) ? report.sources : [];
  if (!sources) return found.map((s) => ({ key: String(s.source), type: s.type, label: s.label ?? s.type, credentials: s.credentials }));
  return sources.flatMap((s, i) => {
    const seen = found.find((x) => x.source === i && x.type === s.type);
    const credentials = sourceCredentials(s).map(({ field, name }) => {
      const got = seen?.credentials.find((c) => c.field === field && c.name === name);
      return { field, name, state: got?.state ?? ('unknown' as const), ...(got?.expires ? { expires: got.expires } : {}) };
    });
    return credentials.length ? [{ key: String(i), type: s.type, label: title(s), credentials }] : [];
  });
}
