import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import {
  applyOps,
  applySettingsOps,
  keepWriting,
  checkRules,
  checkSettings,
  exportSettings,
  identityOf,
  importSettings,
  mergeSettings,
  sourceId,
} from '../../src';

const CONFIG = `# My team
title: Team
languages: [es, en]
encrypt: true
sources:
  - { type: github, org: acme, token_env: TOKEN }
  - { type: local, path: ./repos }
admins: [ana]
people:
  - id: ana
    accounts: [{ platform: github, login: ana, id: "1" }]
`;

describe('settings', () => {
  it('accepts only the editable keys, with the rules of the configuration', () => {
    expect(checkSettings('title: A\nlanguages: [es, en]\n').ok).toBe(true);
    expect(checkSettings('').ok).toBe(true);
    for (const bad of [
      'sources: []',
      'encrypt: false',
      'languages: [nonsense!]',
      'timezone: Nowhere/Town',
      'people_mode: some',
      '- a',
      'a: [',
      `title: ${'x'.repeat(300 * 1024)}`,
    ]) {
      expect(checkSettings(bad).ok, bad.slice(0, 40)).toBe(false);
    }
  });
  it('a rules file is lists of items with an identifier', () => {
    expect(checkRules('replace_defaults: true\nbadges: [{ id: a }]')).toEqual([]);
    expect(checkRules('badges: [{}]')).toHaveLength(1);
    expect(checkRules('other: 1')).toHaveLength(1);
  });
  it('the saved values win over the file, only for their keys, and names the ones that differ', () => {
    const base = parse(CONFIG) as Record<string, unknown>;
    const r = mergeSettings(base, {
      title: 'Saved',
      languages: ['es', 'en'],
      source_filters: { 'github::acme': { exclude: ['old-*'] } },
    });
    expect(r.overridden).toEqual(['title', 'source_filters.github::acme']);
    expect(r.raw).toMatchObject({
      title: 'Saved',
      encrypt: true,
      sources: [{ org: 'acme', token_env: 'TOKEN', repos: { exclude: ['old-*'] } }, { type: 'local' }],
    });
  });
  it('a filter of a source that is not in the file does nothing', () => {
    const base = parse(CONFIG) as Record<string, unknown>;
    expect(mergeSettings(base, { source_filters: { 'github::other': { forks: true } } }).raw.sources).toEqual(
      base.sources,
    );
    expect(sourceId({ type: 'local', path: '.' })).toBeUndefined();
  });
  it('tells a change of who sees what from any other', () => {
    const a = {
      admins: ['ana', 'Bo'],
      title: 'x',
      people: [{ id: 'ana', name: 'Ana', accounts: [{ platform: 'github', login: 'Ana' }] }],
    };
    expect(
      identityOf({
        ...a,
        title: 'y',
        admins: ['bo', 'ana'],
        people: [{ id: 'ana', name: 'Other', accounts: [{ platform: 'github', login: 'ana' }] }],
      }),
    ).toBe(identityOf(a));
    expect(identityOf({ ...a, people: [{ ...a.people[0], aliases: ['email:bo@example.org'] }] })).not.toBe(
      identityOf(a),
    );
    expect(identityOf({ ...a, people: [{ id: 'ana', accounts: [{ platform: 'github', login: 'eve' }] }] })).not.toBe(
      identityOf(a),
    );
  });
  it('operations keep the order of the languages as it is written', () => {
    const current = { settings: 'title: Team\nlanguages: [es, en]\n', rules: null };
    const r = applySettingsOps(current, [{ k: 'set', file: 'config', key: 'languages', value: ['es', 'en', 'fr'] }]);
    expect(r).toMatchObject({ ok: true, files: { settings: 'title: Team\nlanguages: [es, en, fr]\n' } });
  });
  it('lists stay unpadded beside padded maps, and nothing inside a quoted text changes', () => {
    const current = {
      settings:
        'languages: [es]\npeople:\n  - { id: ana, name: "Ana [ x ]", accounts: [{ platform: github, login: ana }] }\n',
      rules: null,
    };
    const r = applySettingsOps(current, [{ k: 'set', file: 'config', key: 'languages', value: ['es', 'en'] }]);
    expect(r).toMatchObject({
      ok: true,
      files: {
        settings:
          'languages: [es, en]\npeople:\n  - { id: ana, name: "Ana [ x ]", accounts: [{ platform: github, login: ana }] }\n',
      },
    });
  });
  it('the first settings carry no address or credential; the addresses of the file keep applying', () => {
    const file = `title: Team
exclude: [bot, "old@example.org"]
people:
  - id: ana
    accounts: [{ platform: github, login: ana }]
    aliases: ["email:ana@example.org", Anita]
  - id: bo
    accounts: [{ platform: github, login: bo }]
    aliases: ["email:bo@example.org"]
`;
    const saved = exportSettings(file);
    expect(saved).not.toContain('@');
    expect(saved).toContain('aliases: [Anita]');
    const base = parse(file) as Record<string, unknown>;
    const same = mergeSettings(base, parse(saved) as Record<string, unknown>);
    expect(same.overridden).toEqual([]);
    expect(same.raw.people).toEqual(base.people);
    const changed = mergeSettings(base, { exclude: ['other'], people: [{ id: 'ana', name: 'Ana', accounts: [] }] });
    expect(changed.raw.exclude).toEqual(['other', 'old@example.org']);
    expect(changed.raw.people).toEqual([{ id: 'ana', name: 'Ana', accounts: [], aliases: ['email:ana@example.org'] }]);
    expect(() => exportSettings('title: ana@example.org\n')).toThrow(/Line 1 /);
    expect(() => exportSettings(`title: ghp_${'a'.repeat(36)}\n`)).toThrow(/Line 1 /);
  });
  it('exports the editable keys as they are written and imports them back', () => {
    const saved = exportSettings(CONFIG);
    expect(saved).toBe(
      '# My team\ntitle: Team\nlanguages: [es, en]\nadmins: [ana]\npeople:\n  - id: ana\n    accounts: [{ platform: github, login: ana, id: "1" }]\n',
    );
    expect(importSettings(CONFIG, saved)).toBe(CONFIG);
    const back = importSettings(CONFIG, saved.replace('title: Team', 'title: Saved'));
    expect(back).toBe(CONFIG.replace('title: Team', 'title: Saved'));
  });
});

describe('keeping the way a file is written', () => {
  const set = (text: string, key: string, value: unknown, file: 'config' | 'rules' = 'config') =>
    applyOps(text, [{ k: 'set', file, key, value }], file);
  it('a change that is only of spaces is kept, both ways', () => {
    expect(parse(set('title: Foo Bar\n', 'title', 'FooBar'))).toEqual({ title: 'FooBar' });
    expect(parse(set('title: FooBar\n', 'title', 'Foo Bar'))).toEqual({ title: 'Foo Bar' });
    const people = 'people:\n  - { id: ana, name: Ana Maria }\n';
    const r = applyOps(
      people,
      [{ k: 'upsert', file: 'config', key: 'people', id: 'ana', value: { name: 'AnaMaria' } }],
      'config',
    );
    expect((parse(r) as { people: { name: string }[] }).people[0]!.name).toBe('AnaMaria');
    const rules = 'badges:\n  - id: a\n    text: |\n      Night owl\n';
    const next = applyOps(
      rules,
      [{ k: 'upsert', file: 'rules', key: 'badges', id: 'a', value: { text: 'Nightowl\n' } }],
      'rules',
    );
    expect((parse(next) as { badges: { text: string }[] }).badges[0]!.text).toBe('Nightowl\n');
  });
  it('a line never takes the indentation of an equal one elsewhere', () => {
    const text = 'a:\n  - name: x\nb:\n    deep:\n        name: x\ntitle: t\n';
    const r = set(text, 'title', 'u');
    expect(parse(r)).toEqual({ ...(parse(text) as object), title: 'u' });
    expect(keepWriting('k:\n    - x\n', 'k:\n  - x\n')).toBe('k:\n  - x\n');
  });
});
