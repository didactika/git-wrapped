/**
 * The settings the administration saves, kept outside the configuration (“settings.dir”): what a build reads on top of it, and the
 * commands that move them out of the configuration and back.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parse } from 'yaml';
import {
  ConfigError, applyOps, checkRules, checkSettings, exportSettings, importSettings, mergeSettings, parseConfigDetailed, type Op, type ParsedConfig,
} from '@git-wrapped/core';
import { readLimited, resolveInside } from './harden';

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
}

/** The configuration of a build. With “settings”, a folder or file that is missing or wrong stops it: the file alone is never published instead. */
export function readEffective(cfgPath: string): EffectiveConfig {
  const file = readLimited(cfgPath, MAX, 'The configuration file');
  const baseDir = dirname(resolve(cfgPath));
  const base = parseConfigDetailed(file);
  const rulesFile = () => (base.config.rules ? readLimited(resolveInside(baseDir, base.config.rules, undefined, 'The rules file'), MAX, 'The rules file') : null);
  if (!base.config.settings) return { ...base, text: file, rules: rulesFile(), overridden: [] };
  const dir = resolveInside(baseDir, base.config.settings.dir, undefined, 'The folder of the settings');
  const saved = join(dir, SETTINGS);
  if (!existsSync(saved)) throw new Error(`The configuration keeps its settings in “${base.config.settings.dir}” and there is no ${SETTINGS} there: nothing is built. Bring the folder before the build, or create it with “git-wrapped settings export”.`);
  const checked = checkSettings(readLimited(saved, MAX, 'The settings file'));
  if (!checked.ok) throw new ConfigError(checked.issues);
  const raw = (parse(file) ?? {}) as Record<string, unknown>;
  const merged = mergeSettings(raw, checked.settings);
  const ops: Op[] = Object.keys(merged.raw).filter((k) => merged.raw[k] !== raw[k]).map((key) => ({ k: 'set', file: 'config', key, value: merged.raw[key] }));
  const text = ops.length ? applyOps(file, ops, 'config') : file;
  const stored = join(dir, RULES);
  let rules: string | null;
  let overridden = merged.overridden;
  if (existsSync(stored)) {
    rules = readLimited(stored, MAX, 'The saved rules file');
    const issues = checkRules(rules);
    if (issues.length) throw new ConfigError(issues);
    if (rules !== rulesFile()) overridden = [...overridden, 'rules'];
  } else rules = rulesFile();
  return { ...parseConfigDetailed(text), text, rules, overridden };
}

/** Writes the first settings of an instance from its configuration. It never writes over existing ones. */
export function exportStore(cfgPath: string, dir: string, log: (m: string) => void): void {
  const file = readLimited(cfgPath, MAX, 'The configuration file');
  const { config } = parseConfigDetailed(file);
  const to = resolve(dir);
  const target = join(to, SETTINGS);
  if (existsSync(target)) throw new Error(`${target} already exists; it is not overwritten.`);
  mkdirSync(to, { recursive: true });
  writeFileSync(target, exportSettings(file));
  log(`created ${target}`);
  if (!config.rules) return;
  writeFileSync(join(to, RULES), readLimited(resolveInside(dirname(resolve(cfgPath)), config.rules, undefined, 'The rules file'), MAX, 'The rules file'));
  log(`created ${join(to, RULES)}`);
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
  const rulesPath = rules === null ? undefined : resolveInside(baseDir, config.rules ?? RULES, undefined, 'The rules file');
  if (rulesPath && !config.rules) text = applyOps(text, [{ k: 'set', file: 'config', key: 'rules', value: RULES }], 'config');
  if (config.settings) text = applyOps(text, [{ k: 'unset', file: 'config', key: 'settings' }], 'config');
  parseConfigDetailed(text);
  writeFileSync(cfgPath, text);
  log(`written ${cfgPath}`);
  if (rulesPath && rules !== null) { writeFileSync(rulesPath, rules); log(`written ${rulesPath}`); }
}
