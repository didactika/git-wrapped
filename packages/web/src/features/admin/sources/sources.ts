/*
 * The sources of data as the forms edit them. The fields of each type, their defaults and whether they are required come from the
 * platform catalogue; whether the result is accepted is decided by the schema of the core.
 */
import { PLATFORMS, isPlatformId, normalizeHost, type PlatformField } from '@git-wrapped/core';
import { stringify } from 'yaml';
import { issueText, validateConfig } from '../shared/ops';
import { editedSource } from '../shared/unknown';
import type { SourceEntry, Repos } from './sources.types';

export const fieldsOf = (type: string): PlatformField[] => (isPlatformId(type) ? PLATFORMS[type].fields : []);
export const hasFilter = (type: string): boolean => fieldsOf(type).some((f) => f.kind === 'filter');
export const reposOf = (s: SourceEntry): Required<Omit<Repos, 'branches'>> & Pick<Repos, 'branches'> => ({
  include: s.repos?.include?.length ? s.repos.include : ['*'],
  exclude: s.repos?.exclude ?? [],
  archived: s.repos?.archived ?? true,
  forks: s.repos?.forks ?? false,
  ...(hasBranches(s.type) ? { branches: s.repos?.branches ?? 'all' } : {}),
});

/** The platforms that can read every branch or the default one only. */
export const hasBranches = (type: string): boolean => ['github', 'gitlab', 'git', 'git-remote'].includes(type);

export function newSource(type: string): SourceEntry {
  const token = fieldsOf(type).find((f) => f.name === 'token_env')?.default;
  return {
    type,
    ...(token ? { token_env: token } : {}),
    ...(hasFilter(type) ? { repos: { include: ['*'], exclude: [], archived: true, forks: false } } : {}),
  };
}

/**
 * The entry that is written: every field of the catalogue trimmed, the empty ones left out (the schema has their defaults) and
 * whatever the form does not know kept as it was.
 */
export function cleanSource(s: SourceEntry): SourceEntry {
  const out: SourceEntry = { ...s };
  for (const f of fieldsOf(s.type)) {
    if (f.kind === 'filter') continue;
    let v = s[f.name];
    if (typeof v === 'string') v = f.kind === 'host' ? normalizeHost(v) : v.trim();
    if (f.name === 'token_env' && !v) v = f.default;
    const empty =
      v === undefined ||
      v === '' ||
      (Array.isArray(v) && !v.length && !f.required) ||
      (f.kind === 'boolean' && v === false && !f.default);
    if (empty) delete out[f.name];
    else out[f.name] = v;
  }
  return hasFilter(s.type) ? (editedSource(out, {}, reposOf(s)) as SourceEntry) : out;
}

export type FieldError = 'required' | 'host' | 'env' | 'url' | 'insecure' | 'knownHosts' | 'value';

/** What the schema of the core says about one source, by field. `other` keeps what no field explains. */
export function sourceErrors(s: SourceEntry, locale = 'en'): { fields: Record<string, FieldError>; other: string[] } {
  const fields: Record<string, FieldError> = {};
  const other: string[] = [];
  const known = new Map(fieldsOf(s.type).map((f) => [f.name, f]));
  for (const f of known.values()) {
    const v = s[f.name];
    if (f.required && (v === undefined || v === '' || (Array.isArray(v) && !v.length))) fields[f.name] = 'required';
  }
  for (const issue of validateConfig(stringify({ sources: [s] }))) {
    if (!issue.path.startsWith('sources')) continue;
    const name = issue.path.split('.')[2] ?? '';
    const f = known.get(name);
    if (!f) {
      other.push(issueText(issue, locale));
      continue;
    }
    fields[name] ??=
      name === 'url'
        ? 'url'
        : name === 'insecure'
          ? 'insecure'
          : name === 'known_hosts_env'
            ? 'knownHosts'
            : f.kind === 'host'
              ? s[name]
                ? 'host'
                : 'required'
              : f.kind === 'env'
                ? 'env'
                : 'value';
  }
  return { fields, other };
}

/** A short name of a source: its server and what it reads. */
export function sourceTitle(s: SourceEntry): string {
  if (!isPlatformId(s.type)) return String(s.type);
  const p = PLATFORMS[s.type];
  const text = (v: unknown) => (Array.isArray(v) ? v.join(', ') : typeof v === 'string' ? v : '');
  if (typeof s.name === 'string' && s.name) return s.name;
  const what =
    p.fields
      .filter((f) => f.required && f.kind !== 'host')
      .map((f) => text(s[f.name]))
      .filter(Boolean)
      .join(', ') || text(s.projects);
  const host = fieldsOf(s.type).some((f) => f.kind === 'host') ? text(s.host) || p.defaultHost || '' : '';
  return [host === 'github.com' ? '' : host, what].filter(Boolean).join(' · ') || p.name;
}
