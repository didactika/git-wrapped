import { parse } from 'yaml';
import { ConfigError, issueOf } from '../shared/messages';
import type { MessageCode } from '../shared/dictionary';
import type { ConfigIssue } from '../shared/messages';
import { type WrappedConfig, ConfigSchema } from './schema';

/** Result of reading the configuration: the values and the notices about keys the engine no longer uses. */
export interface ParsedConfig {
  config: WrappedConfig;
  notes: ConfigIssue[];
}

/** Notices about keys of earlier versions. They are never errors: the old configuration is still read. */
export function legacyNotes(raw: unknown): ConfigIssue[] {
  const notes: ConfigIssue[] = [];
  if (!raw || typeof raw !== 'object') return notes;
  const r = raw as Record<string, unknown>;
  const note = (path: string, code: MessageCode) => notes.push({ path, code, params: {} });
  if ('edition' in r) note('edition', r.edition === 'team' ? 'legacy.editionTeam' : 'legacy.edition');
  if ('impact' in r) note('impact', 'legacy.impact');
  return notes;
}

/** Checks a configuration already read from the YAML. Problems arrive as codes, to be shown in the reader's language. */
export function checkConfig(raw: unknown): { ok: true; config: WrappedConfig } | { ok: false; issues: ConfigIssue[] } {
  const r = ConfigSchema.safeParse(raw, { reportInput: true });
  return r.success ? { ok: true, config: r.data } : { ok: false, issues: r.error.issues.map(issueOf) };
}

export function parseConfigDetailed(yamlText: string): ParsedConfig {
  let raw: unknown;
  try {
    raw = parse(yamlText) ?? {};
  } catch (e) {
    throw new ConfigError([
      { path: '', code: 'config.yaml', params: { detail: (e as Error).message.split('\n')[0] ?? '' } },
    ]);
  }
  const r = checkConfig(raw);
  if (r.ok) return { config: r.config, notes: legacyNotes(raw) };
  throw new ConfigError(r.issues);
}

export function parseConfig(yamlText: string): WrappedConfig {
  return parseConfigDetailed(yamlText).config;
}
