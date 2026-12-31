/**
 * The settings the administration saves: the keys of the configuration it may edit, kept apart from `config/wrapped.yml`, which
 * stays the base. Whatever is not in this list is only changed in the repository: nothing here names a credential, an address of a
 * service or anything a build would run or send data to.
 */
import '../shared/zodcfg';
import { MAX_IMAGES_BYTES, imagesIssues } from '../rules/images';
import { parse, parseDocument } from 'yaml';
import { z } from 'zod';
import { ConfigSchema } from '../config/schema';
import { issueOf } from '../shared/messages';
import type { ConfigIssue } from '../shared/messages';
import { applyOps, keepWriting, writeYaml } from './ops';
import type { Op } from './ops.types';
import { redact } from '../shared/security';
import type { Settings, SettingsFiles, Applied } from './settings.types';

export const EDITABLE_KEYS = [
  'title',
  'languages',
  'timezone',
  'period',
  'publish_on',
  'years',
  'story',
  'history',
  'people_mode',
  'people',
  'exclude',
  'admins',
  'source_filters',
  'notify',
] as const;
/** The ones that only change how the site looks: they can be shown to whoever is signed in before the next publication. */
export const LOOK_KEYS = ['title', 'languages', 'story'] as const;

/** The most a settings or rules file may weigh. */
export const MAX_SETTINGS_BYTES = 256 * 1024;
/** The most a rules file may weigh with its images, which are written in base64. */
export const MAX_RULES_BYTES = MAX_SETTINGS_BYTES + Math.ceil(MAX_IMAGES_BYTES / 3) * 4;
const MAX_OPS = 200;

const patterns = z.array(z.string().min(1).max(200)).max(1000);
const filter = z
  .object({
    include: patterns.optional(),
    exclude: patterns.optional(),
    archived: z.boolean().optional(),
    forks: z.boolean().optional(),
    branches: z.enum(['all', 'default']).optional(),
  })
  .strict();

const shape = ConfigSchema.shape;
export const SettingsSchema = z
  .object({
    title: shape.title.optional(),
    languages: shape.languages.optional(),
    // A build stops on a zone that does not exist: it is refused before it is saved.
    timezone: z
      .string()
      .max(100)
      .refine((z) => {
        try {
          new Intl.DateTimeFormat('en', { timeZone: z });
          return true;
        } catch {
          return false;
        }
      })
      .optional(),
    period: shape.period.optional(),
    publish_on: shape.publish_on,
    years: shape.years,
    story: shape.story.optional(),
    history: shape.history.optional(),
    people_mode: shape.people_mode.optional(),
    people: shape.people.optional(),
    exclude: shape.exclude.optional(),
    admins: shape.admins.optional(),
    notify: shape.notify,
    /** Which repositories of a source of the configuration are read, by the identifier of the source. */
    source_filters: z.record(z.string().min(1).max(600), filter).optional(),
  })
  .strict();

const isMap = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

/*
 * E-mail addresses of the configuration stay in it: the first settings are written without them, and the ones of `exclude` and of
 * the aliases of a person are added to whatever is saved.
 */
const EMAIL = /[^\s"'@,:]@[^\s"'@,]+\.[a-z]{2}/i;
const hasEmail = (v: unknown): boolean => typeof v === 'string' && EMAIL.test(v);
const withoutEmails = (list: unknown[]): unknown[] => list.filter((v) => !hasEmail(v));
/** A value of the configuration as the settings may hold it: without its e-mail addresses, which go on applying from the file. */
export function withoutAddresses(key: string, value: unknown): unknown {
  if (key === 'exclude' && Array.isArray(value)) return withoutEmails(value);
  if (key !== 'people' || !Array.isArray(value)) return value;
  return value.map((p: unknown) =>
    isMap(p) && Array.isArray(p.aliases) ? { ...p, aliases: withoutEmails(p.aliases) } : p,
  );
}
/** A saved list with the addresses of the file; the list of the file itself when that is all that differs. */
function withEmails(saved: unknown, base: unknown): unknown {
  if (!Array.isArray(base) || !base.some(hasEmail)) return saved;
  const list = Array.isArray(saved) ? saved : [];
  if (JSON.stringify(list) === JSON.stringify(withoutEmails(base))) return base;
  return [...list, ...base.filter((v) => hasEmail(v) && !list.includes(v))];
}
function restoreEmails(key: string, saved: unknown, base: unknown): unknown {
  if (key === 'exclude') return withEmails(saved, base);
  if (key !== 'people' || !Array.isArray(saved) || !Array.isArray(base)) return saved;
  const file = new Map(base.filter(isMap).map((p) => [p.id, p]));
  return saved.map((p: unknown) => {
    const was = isMap(p) ? file.get(p.id) : undefined;
    if (!isMap(p) || !was) return p;
    const aliases = withEmails(p.aliases, was.aliases);
    if (aliases === p.aliases) return p;
    // As the file writes the person when nothing else differs.
    const { aliases: _a, ...rest } = p;
    const { aliases: _b, ...other } = was;
    return JSON.stringify(rest) === JSON.stringify(other) && aliases === was.aliases ? was : { ...p, aliases };
  });
}

function readYaml(
  text: string,
  max = MAX_SETTINGS_BYTES,
): { ok: true; value: Record<string, unknown> } | { ok: false; issues: ConfigIssue[] } {
  if (text.length > max) return { ok: false, issues: [{ path: '', code: 'config.unreadable', params: {} }] };
  let value: unknown;
  try {
    value = parse(text) ?? {};
  } catch (e) {
    return {
      ok: false,
      issues: [{ path: '', code: 'config.yaml', params: { detail: (e as Error).message.split('\n')[0] ?? '' } }],
    };
  }
  return isMap(value) ? { ok: true, value } : { ok: false, issues: [{ path: '', code: 'type.object', params: {} }] };
}

export function checkSettings(text: string): { ok: true; settings: Settings } | { ok: false; issues: ConfigIssue[] } {
  const read = readYaml(text);
  if (!read.ok) return read;
  const r = SettingsSchema.safeParse(read.value, { reportInput: true });
  return r.success ? { ok: true, settings: read.value } : { ok: false, issues: r.error.issues.map(issueOf) };
}

/** A rules file of the administration: lists of badges, archetypes and modifiers, each with its identifier, and the own images. */
export function checkRules(text: string): ConfigIssue[] {
  const read = readYaml(text, MAX_RULES_BYTES);
  if (!read.ok) return read.issues;
  // Only the images may take the file beyond the size of the settings.
  const images = isMap(read.value.images)
    ? Object.values(read.value.images).reduce<number>((t, v) => t + (typeof v === 'string' ? v.length : 0), 0)
    : 0;
  if (text.length - images > MAX_SETTINGS_BYTES) return [{ path: '', code: 'config.unreadable', params: {} }];
  return Object.entries(read.value).flatMap(([key, v]): ConfigIssue[] => {
    if (key === 'images')
      return imagesIssues(v).map((i) => ({
        path: i.id ? `images.${i.id}` : 'images',
        code: `rules.image.${i.problem}` as const,
        params: { id: i.id },
      }));
    const ok =
      key === 'replace_defaults'
        ? typeof v === 'boolean'
        : ['badges', 'archetypes', 'modifiers'].includes(key) &&
          Array.isArray(v) &&
          v.every((x) => isMap(x) && typeof x.id === 'string');
    return ok ? [] : [{ path: key, code: 'type.other', params: {} }];
  });
}

/** What a source is, without its credential: what its filters are kept under. undefined for a source without a list of repositories. */
export function sourceId(source: Record<string, unknown>): string | undefined {
  const of =
    source.org ??
    source.groups ??
    source.workspace ??
    source.organization ??
    source.projects ??
    source.owners ??
    source.users;
  if (typeof source.type !== 'string' || of === undefined) return undefined;
  return [
    source.type,
    typeof source.host === 'string' ? source.host : '',
    Array.isArray(of) ? of.join('+') : String(of),
  ].join(':');
}

/**
 * The configuration a build uses: the base with each editable key of the settings in its place. `overridden` names the keys where
 * the settings say something else than the base.
 */
export function mergeSettings(
  base: Record<string, unknown>,
  settings: Settings,
): { raw: Record<string, unknown>; overridden: string[] } {
  const raw: Record<string, unknown> = { ...base };
  const overridden: string[] = [];
  for (const key of EDITABLE_KEYS) {
    if (key === 'source_filters' || !(key in settings)) continue;
    const value = restoreEmails(key, settings[key], base[key]);
    if (JSON.stringify(value) !== JSON.stringify(base[key])) overridden.push(key);
    raw[key] = value;
  }
  const filters = isMap(settings.source_filters) ? settings.source_filters : {};
  if (Array.isArray(base.sources) && Object.keys(filters).length) {
    raw.sources = base.sources.map((s: unknown) => {
      const id = isMap(s) ? sourceId(s) : undefined;
      if (!isMap(s) || !id || !isMap(filters[id])) return s;
      overridden.push(`source_filters.${id}`);
      return { ...s, repos: { ...(isMap(s.repos) ? s.repos : {}), ...(filters[id] as object) } };
    });
  }
  return { raw, overridden };
}

/** The text of the configuration with what was saved in its place: what a build uses, and what the administration shows. */
export function effectiveText(base: string, settings: Settings): { text: string; overridden: string[] } {
  const raw = (parse(base) ?? {}) as Record<string, unknown>;
  const merged = mergeSettings(raw, settings);
  const ops: Op[] = Object.keys(merged.raw)
    .filter((k) => merged.raw[k] !== raw[k])
    .map((key) => ({ k: 'set', file: 'config', key, value: merged.raw[key] }));
  return { text: ops.length ? applyOps(base, ops, 'config') : base, overridden: merged.overridden };
}

/** Who sees what: who administers, and the accounts of each person (which receive their key) and addresses (whose commits are theirs). */
export function identityOf(settings: Settings): string {
  const admins = (Array.isArray(settings.admins) ? settings.admins : []).map((a) => String(a).toLowerCase()).sort();
  const people = (Array.isArray(settings.people) ? settings.people : [])
    .filter(isMap)
    .flatMap((p) =>
      (Array.isArray(p.accounts) ? p.accounts : [])
        .filter(isMap)
        .map((a) =>
          JSON.stringify([
            p.id,
            a.platform,
            a.host ?? '',
            String(a.login).toLowerCase(),
            a.id ?? '',
            a.tenant ?? '',
            a.subject ?? '',
          ]),
        ),
    )
    .sort();
  const aliases = (Array.isArray(settings.people) ? settings.people : [])
    .filter(isMap)
    .flatMap((p) =>
      (Array.isArray(p.aliases) ? p.aliases : []).map((a) => JSON.stringify([p.id, String(a).toLowerCase()])),
    )
    .sort();
  return JSON.stringify([admins, people, aliases]);
}

const editable = (o: Op): boolean =>
  o.file === 'rules' ||
  ((EDITABLE_KEYS as readonly string[]).includes(o.key) &&
    (o.key !== 'source_filters' || o.k === 'set' || o.k === 'unset'));

/** Applies the operations of the administration to the saved settings and checks the result. */
export function applySettingsOps(current: SettingsFiles, ops: readonly Op[]): Applied {
  if (!ops.length || ops.length > MAX_OPS) return { ok: false, error: 'invalid_request' };
  if (!ops.every(editable)) return { ok: false, error: 'not_editable' };
  let settings = current.settings;
  let rules = current.rules;
  try {
    if (ops.some((o) => o.file === 'config')) settings = applyOps(settings, ops, 'config');
    if (ops.some((o) => o.file === 'rules')) rules = applyOps(rules, ops, 'rules');
  } catch {
    return { ok: false, error: 'invalid_settings' };
  }
  return checkFiles({ settings, rules });
}

export function checkFiles(files: SettingsFiles): Applied {
  const r = checkSettings(files.settings);
  if (!r.ok) return { ok: false, error: 'invalid_settings', issues: r.issues };
  const issues = files.rules === null ? [] : checkRules(files.rules);
  return issues.length ? { ok: false, error: 'invalid_settings', issues } : { ok: true, files };
}

/**
 * The first settings of an instance: the editable keys of its configuration, written as they are there, without its e-mail addresses
 * (they keep applying from the configuration). It refuses to write anything that still looks like an address or a credential,
 * naming where it is and never what it is.
 */
export function exportSettings(config: string): string {
  const doc = parseDocument(config);
  const values = (doc.toJS() as Record<string, unknown> | null) ?? {};
  for (const key of Object.keys(values)) if (!(EDITABLE_KEYS as readonly string[]).includes(key)) doc.delete(key);
  const dropFrom = (path: (string | number)[], list: unknown) => {
    if (!Array.isArray(list)) return;
    for (let i = list.length - 1; i >= 0; i--) if (hasEmail(list[i])) doc.deleteIn([...path, i]);
    if (list.length && !withoutEmails(list).length) doc.deleteIn(path);
  };
  dropFrom(['exclude'], values.exclude);
  if (Array.isArray(values.people))
    values.people.forEach((p: unknown, i) => {
      if (isMap(p)) dropFrom(['people', i, 'aliases'], p.aliases);
    });
  const out = keepWriting(config, writeYaml(doc, config));
  const bad = out.split('\n').findIndex((line) => hasEmail(line) || redact(line) !== line);
  if (bad >= 0)
    throw new Error(
      `Line ${bad + 1} of the settings would carry an e-mail address or a credential: take it out of the configuration (or of its comments) and export again.`,
    );
  return out;
}

/** The configuration with what was saved written into it, to go back to keeping everything in the repository. */
export function importSettings(config: string, settings: string): string {
  const saved = (parse(settings) ?? {}) as Settings;
  const ops: Op[] = EDITABLE_KEYS.filter((k) => k !== 'source_filters' && k in saved).map((key) => ({
    k: 'set',
    file: 'config',
    key,
    value: saved[key],
  }));
  const base = (parse(config) ?? {}) as Record<string, unknown>;
  const { raw } = mergeSettings(base, { source_filters: saved.source_filters });
  if (saved.source_filters) ops.push({ k: 'set', file: 'config', key: 'sources', value: raw.sources });
  return ops.length ? applyOps(config, ops, 'config') : config;
}
