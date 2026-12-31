import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadPack } from '../../src/pipeline/pipeline';
import { exportStore, importStore, readEffective } from '../../src/settings-store';

const CONFIG = `title: Team
languages: [es, en]
demo: true
rules: rules.yml
`;
const RULES = 'badges:\n  - { id: mine, name: Mine, icon: x, when: [] }\n';

function folder(): { dir: string; config: string; store: string } {
  const dir = mkdtempSync(join(tmpdir(), 'gw-settings-'));
  writeFileSync(join(dir, 'wrapped.yml'), CONFIG);
  writeFileSync(join(dir, 'rules.yml'), RULES);
  return { dir, config: join(dir, 'wrapped.yml'), store: join(dir, 'store') };
}
const keep = (config: string) => writeFileSync(config, `${CONFIG}settings: { dir: store }\n`);

describe('settings store of a build', () => {
  it('without “settings” the configuration is what is read', () => {
    const { config } = folder();
    const r = readEffective(config);
    expect(r).toMatchObject({ text: CONFIG, rules: RULES, overridden: [] });
  });
  it('exports once, and the saved values win in the build', () => {
    const { config, store } = folder();
    exportStore(config, store, () => {});
    expect(() => exportStore(config, store, () => {})).toThrow(/already exists/);
    keep(config);
    expect(readEffective(config).overridden).toEqual([]);
    writeFileSync(join(store, 'settings.yml'), 'title: Saved\n');
    writeFileSync(join(store, 'rules.yml'), RULES.replace('mine', 'saved'));
    const r = readEffective(config);
    expect(r.config.title).toBe('Saved');
    expect(r.text).toContain('title: Saved\nlanguages: [es, en]\n');
    expect(r.overridden).toEqual(['title', 'rules']);
    expect(loadPack(r.config, '/nowhere', undefined, r.rules)?.badges.some((b) => b.id === 'saved')).toBe(true);
  });
  it('stops if the folder is not there or does not hold valid settings: the file alone is never published', () => {
    const { config, store } = folder();
    keep(config);
    expect(() => readEffective(config)).toThrow(/no settings\.yml/);
    mkdirSync(store);
    writeFileSync(join(store, 'settings.yml'), 'encrypt: false\n');
    expect(() => readEffective(config)).toThrow();
  });
  it('the folder cannot leave the configuration or the working directory', () => {
    const { config } = folder();
    writeFileSync(config, `${CONFIG}settings: { dir: ../../.. }\n`);
    expect(() => readEffective(config)).toThrow(/outside/);
  });
  it('imports the saved settings back and stops reading the store', () => {
    const { config, store, dir } = folder();
    exportStore(config, store, () => {});
    keep(config);
    writeFileSync(join(store, 'settings.yml'), 'title: Saved\n');
    writeFileSync(join(store, 'rules.yml'), 'badges: []\n');
    importStore(config, store, () => {});
    rmSync(store, { recursive: true });
    expect(readFileSync(config, 'utf8')).toBe(CONFIG.replace('title: Team', 'title: Saved'));
    expect(readFileSync(join(dir, 'rules.yml'), 'utf8')).toBe('badges: []\n');
  });
});
