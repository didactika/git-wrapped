/**
 * The settings the administration saves, kept outside the configuration (“settings.dir”): what a build reads on top of it, and the
 * commands that move them out of the configuration and back.
 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import {
  CREDENTIALS_FOLDER,
  CodedError,
  ConfigError,
  applyOps,
  checkRules,
  checkSettings,
  effectiveText,
  exportSettings,
  importSettings,
  parseConfigDetailed,
  parseSealed,
  type ParsedConfig,
  type SealedCredential,
} from '@git-wrapped/core';
import { readLimited, resolveInside } from '../site/harden';

/** A rules file with images stays within this too (`MAX_RULES_BYTES`). */
const MAX = 1024 * 1024;
const SETTINGS = 'settings.yml';
const RULES = 'rules.yml';

export interface EffectiveConfig extends ParsedConfig {
  /** The text of the configuration as the build uses it: the file, with the saved values in their place. */
  text: string;
  /** The text of the rules file the build uses. */
  rules: string | null;
  /** The keys where the saved settings say something else than the file. Never their values. */
  overridden: string[];
  /** The credentials saved from the administration, still sealed. */
  sealed: SealedCredential[];
}

/** The envelopes of the folder of the settings. One that is not an envelope stops the build, naming its variable. */
function readSealed(dir: string): SealedCredential[] {
  const folder = join(dir, CREDENTIALS_FOLDER);
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .sort()
    .flatMap((file) => {
      const name = /^([A-Za-z_][A-Za-z0-9_]*)\.json$/.exec(file)?.[1];
      if (!name) return [];
      const sealed = parseSealed(readLimited(join(folder, file), MAX, 'A saved credential'), name);
      if (!sealed) throw new CodedError('credential.sealed', { variable: name });
      return [sealed];
    });
}

/** The configuration of a build. With “settings”, a folder or file that is missing or wrong stops it: the file alone is never published instead. */
export function readEffective(cfgPath: string, env: Record<string, string | undefined> = process.env): EffectiveConfig {
  const file = readLimited(cfgPath, MAX, 'The configuration file');
  const baseDir = dirname(resolve(cfgPath));
  const base = parseConfigDetailed(file);
  const rulesFile = () =>
    base.config.rules
      ? readLimited(resolveInside(baseDir, base.config.rules, undefined, 'The rules file'), MAX, 'The rules file')
      : null;
  if (!base.config.settings) return { ...base, text: file, rules: rulesFile(), overridden: [], sealed: [] };
  // The folder the deployment names (a volume) is allowed besides the ones of the configuration.
  const dir = resolveInside(
    baseDir,
    base.config.settings.dir,
    [baseDir, process.cwd(), ...(env.SETTINGS_DIR ? [resolve(env.SETTINGS_DIR)] : [])],
    'The folder of the settings',
  );
  const saved = join(dir, SETTINGS);
  if (!existsSync(saved))
    throw new Error(
      `The configuration keeps its settings in “${base.config.settings.dir}” and there is no ${SETTINGS} there: nothing is built. Bring the folder before the build, or create it with “git-wrapped settings export”.`,
    );
  const checked = checkSettings(readLimited(saved, MAX, 'The settings file'));
  if (!checked.ok) throw new ConfigError(checked.issues);
  const merged = effectiveText(file, checked.settings);
  const { text } = merged;
  const stored = join(dir, RULES);
  let rules: string | null;
  let overridden = merged.overridden;
  if (existsSync(stored)) {
    rules = readLimited(stored, MAX, 'The saved rules file');
    const issues = checkRules(rules);
    if (issues.length) throw new ConfigError(issues);
    if (rules !== rulesFile()) overridden = [...overridden, 'rules'];
  } else rules = rulesFile();
  return { ...parseConfigDetailed(text), text, rules, overridden, sealed: readSealed(dir) };
}

/** Writes the first settings of an instance from its configuration. It never writes over existing ones. */
export function exportStore(cfgPath: string, dir: string, log: (m: string) => void): void {
  const file = readLimited(cfgPath, MAX, 'The configuration file');
  const { config } = parseConfigDetailed(file);
  const to = resolve(dir);
  const target = join(to, SETTINGS);
  if (existsSync(target)) throw new Error(`${target} already exists; it is not overwritten.`);
  const settings = exportSettings(file);
  const rules = config.rules
    ? readLimited(
        resolveInside(dirname(resolve(cfgPath)), config.rules, undefined, 'The rules file'),
        MAX,
        'The rules file',
      )
    : null;
  mkdirSync(to, { recursive: true });
  if (rules !== null) {
    put(to, RULES, rules);
    log(`created ${join(to, RULES)}`);
  }
  put(to, SETTINGS, settings);
  log(`created ${target}`);
}

/** Writes a file in one step: whoever reads it never gets half of it. */
function put(dir: string, file: string, text: string): void {
  writeFileSync(join(dir, `.${file}.new`), text, { mode: 0o640 });
  renameSync(join(dir, `.${file}.new`), join(dir, file));
}

/** Writes the saved settings into the configuration, to keep everything in one place again. */
export function importStore(cfgPath: string, from: string, log: (m: string) => void): void {
  const file = readLimited(cfgPath, MAX, 'The configuration file');
  const { config } = parseConfigDetailed(file);
  const saved = readLimited(join(resolve(from), SETTINGS), MAX, 'The settings file');
  const checked = checkSettings(saved);
  if (!checked.ok) throw new ConfigError(checked.issues);
  let text = importSettings(file, saved);
  const stored = join(resolve(from), RULES);
  const rules = existsSync(stored) ? readLimited(stored, MAX, 'The saved rules file') : null;
  const issues = rules === null ? [] : checkRules(rules);
  if (issues.length) throw new ConfigError(issues);
  const baseDir = dirname(resolve(cfgPath));
  const rulesPath =
    rules === null ? undefined : resolveInside(baseDir, config.rules ?? RULES, undefined, 'The rules file');
  if (rulesPath && !config.rules)
    text = applyOps(text, [{ k: 'set', file: 'config', key: 'rules', value: RULES }], 'config');
  if (config.settings) text = applyOps(text, [{ k: 'unset', file: 'config', key: 'settings' }], 'config');
  parseConfigDetailed(text);
  writeFileSync(cfgPath, text);
  log(`written ${cfgPath}`);
  if (rulesPath && rules !== null) {
    writeFileSync(rulesPath, rules);
    log(`written ${rulesPath}`);
  }
}

type Analytics = typeof import('@git-wrapped/analytics');
const bundled = () => import(new URL('./analytics.js', import.meta.url).href) as Promise<Analytics>;

export interface DatabaseCommand {
  env?: Record<string, string | undefined>;
  log?: (m: string) => void;
  /** The configuration the first settings are written from, when the database holds none. */
  config?: string;
  /** For tests. By default, the package bundled next to the command line, loaded only here. */
  load?: () => Promise<Analytics>;
}

/** Brings the newest settings of the database into the folder a build reads. Its failures never carry the address or the password. */
export async function pullStore(dir: string, o: DatabaseCommand = {}): Promise<void> {
  const log = o.log ?? console.log;
  const { settingsDatabase, safeMessage } = await (o.load ?? bundled)();
  const db = settingsDatabase(o.env ?? process.env);
  if (!db)
    throw new Error(
      'SETTINGS_DATABASE_URL (or SETTINGS_DATABASE_URL_FILE) with the address of the database is missing.',
    );
  if (db.plaintextHost) log(`warning: the connection to ${db.plaintextHost} is not encrypted`);
  const reach = async <T>(run: () => Promise<T>): Promise<T> => {
    try {
      return await run();
    } catch (e) {
      throw new Error(`The database of the settings failed: ${safeMessage(e, db.secrets)}`);
    }
  };
  let row = await reach(() => db.latest());
  if (!row) {
    if (!o.config)
      throw new Error(
        'Nothing has been saved in the database yet: add “--config” to write the first settings from the configuration.',
      );
    const first = mkdtempSync(join(tmpdir(), 'wrapped-settings-'));
    try {
      exportStore(o.config, first, () => {});
      const stored = join(first, RULES);
      const made = {
        revision: 1,
        date: new Date().toISOString(),
        message: 'Settings: first settings',
        settings: readLimited(join(first, SETTINGS), MAX, 'The settings file'),
        rules: existsSync(stored) ? readLimited(stored, MAX, 'The saved rules file') : null,
      };
      // false: someone else wrote the first ones meanwhile; theirs are read.
      await reach(async () => {
        await db.create();
        if (await db.append(made)) log('the first settings are in the database');
      });
    } finally {
      rmSync(first, { recursive: true, force: true });
    }
    row = (await reach(() => db.latest()))!;
  }
  // Still sealed: only the build that has the private key opens them.
  const sealed = await reach(() => db.credentials());
  const to = resolve(dir);
  mkdirSync(to, { recursive: true });
  const folder = join(to, CREDENTIALS_FOLDER);
  if (sealed.length) mkdirSync(folder, { recursive: true });
  for (const c of sealed) put(folder, `${c.name}.json`, `${JSON.stringify(c)}\n`);
  // One that was removed leaves the copy too.
  if (existsSync(folder)) {
    const kept = new Set(sealed.map((c) => `${c.name}.json`));
    for (const file of readdirSync(folder)) if (!kept.has(file)) rmSync(join(folder, file), { force: true });
  }
  if (row.rules === null) rmSync(join(to, RULES), { force: true });
  else put(to, RULES, row.rules);
  put(to, SETTINGS, row.settings);
  log(`settings of revision ${row.revision} written to ${to}`);
}
