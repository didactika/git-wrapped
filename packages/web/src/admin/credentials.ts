/*
 * What an administrator has to do to give the instance a credential, for the way it is deployed. Only names are handled here: the
 * value of a credential never reaches the site.
 */
import { DEPLOYMENTS, credentialBindings, isBinding, sourceCredentials, type CredentialReport, type CredentialState, type CredentialStatus, type Deployment } from '@git-wrapped/core';

export interface CredentialNeed { deployment: Deployment; name: string; /** A key or a file of several lines. */ multiline?: boolean; repository?: string | null; workflow?: string }
/** One thing to do: a sentence of the locale, what to copy and where to go. */
export interface Step { text: string; params?: Record<string, string>; copy?: string; link?: { href: string; text: string }; /** One of the two ways of giving a value, of which one is followed. */ option?: 'env' | 'file'; /** Something to know, not a step. */ note?: boolean }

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
      // A value of several lines only fits in a file; any other goes in .env or in a file.
      const option = n.multiline ? {} : { option: 'file' as const };
      const asFile: Step[] = [
        { text: 'adm.cred.compose.file', params: { path: `deploy/compose/secrets/sources/${file}` }, ...option },
        { text: 'adm.cred.compose.fileLine', copy: `${name}_FILE=/run/credentials/${file}`, ...option },
      ];
      // Between single quotes Compose takes «$» and «#» as they are.
      const inEnv: Step[] = n.multiline ? [] : [{ text: 'adm.cred.compose.env', copy: `${name}=''`, option: 'env' }];
      return [...inEnv, ...asFile, { text: 'adm.cred.compose.apply', copy: 'docker compose up -d sync' }];
    }
    case 'kubernetes':
      return [{ text: n.multiline ? 'adm.cred.k8s.file' : 'adm.cred.k8s.key', copy: n.multiline ? `--from-file=${name}=${file}` : name }, { text: 'adm.cred.k8s.secret', note: true }];
    default:
      return n.multiline ? [{ text: 'adm.cred.manual.file', copy: `export ${name}_FILE=/path/to/${file}` }] : [{ text: 'adm.cred.manual.env', copy: `export ${name}=` }];
  }
}

export const STATE_TONE: Record<CredentialState | 'unknown', 'success' | 'info' | 'warning' | 'danger' | 'secondary'> = { present: 'success', app: 'info', expiring: 'warning', missing: 'danger', rejected: 'danger', unknown: 'secondary' };

/** What the steps of a credential are for, by its state. */
export const HOW: Record<CredentialState | 'unknown', string> = { present: 'adm.cred.change', app: 'adm.cred.change', expiring: 'adm.cred.change', rejected: 'adm.cred.fix', missing: 'adm.cred.how', unknown: 'adm.cred.how' };

/** When the states were found, or nothing when there is no report to read. */
export const checkedAt = (report: unknown): string | null => (isReport(report) && report.at ? report.at : null);

export interface CredentialRow { key: string; type: string; label: string; credentials: { field: CredentialStatus['field']; name: string; state: CredentialState | 'unknown'; expires?: string; stored?: boolean }[] }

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
      return { field, name, state: got?.state ?? ('unknown' as const), ...(got?.expires ? { expires: got.expires } : {}), ...(got?.stored ? { stored: true } : {}) };
    });
    return credentials.length ? [{ key: String(i), type: s.type, label: title(s), credentials }] : [];
  });
}

/**
 * What the value typed for a name is saved for: the type and the server of its source. `shared` when sources of different servers
 * read the same name, so no value can be saved; nothing for a name that is never saved or a source with no server yet.
 */
export function storableCredentials(sources: readonly object[]): Map<string, { name: string; type: string; host: string; multiline: boolean; shared: boolean }> {
  return new Map([...credentialBindings(sources)].filter(([, b]) => isBinding(b)));
}

/**
 * Where the value of a credential comes from, as far as this page knows: saved here (the store says so), from the environment (the
 * last build found a value that was not a saved one) or neither.
 */
export function credentialOrigin(state: CredentialState | 'unknown', stored: boolean | undefined, saved: unknown): 'saved' | 'environment' | 'missing' | null {
  const fromEnvironment = !stored && (state === 'present' || state === 'expiring' || state === 'rejected');
  if (fromEnvironment) return 'environment';
  if (saved) return 'saved';
  return state === 'missing' ? 'missing' : null;
}
