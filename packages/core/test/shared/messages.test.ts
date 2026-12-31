import { describe, expect, it } from 'vitest';
import {
  CodedError,
  ConfigError,
  MESSAGES,
  MESSAGE_LANGS,
  assertKey,
  checkConfig,
  messageLang,
  parseConfig,
  parseConfigDetailed,
  renderMessage,
  type ConfigIssue,
  type MessageCode,
} from '../../src';

const codes = Object.keys(MESSAGES) as MessageCode[];
const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
const issues = (raw: unknown): ConfigIssue[] => {
  const r = checkConfig(raw);
  return r.ok ? [] : r.issues;
};

describe('validation messages', () => {
  it('has a text in every language for every code, with the same parameters', () => {
    for (const code of codes) {
      const texts = MESSAGES[code] as Record<string, string>;
      for (const lang of MESSAGE_LANGS) expect(texts[lang]?.trim(), `${code} (${lang})`).toBeTruthy();
      for (const lang of MESSAGE_LANGS) expect(holes(texts[lang]!), `${code} (${lang})`).toEqual(holes(texts.es!));
    }
  });

  it('speaks to the reader as “tú” in Spanish', () => {
    const formal =
      /(\busted(es)?\b|(^|[.:;]\s*)(active|añada|elimine|indique|configure|use|ponga|revise|escriba)\b|\bañádalo\b)/i;
    for (const code of codes) expect(MESSAGES[code].es, code).not.toMatch(formal);
  });

  it('gives each problem a code, whatever kind of check failed, and no text of the library reaches the reader', () => {
    const found = issues({
      title: 'x'.repeat(201),
      languages: ['español'],
      encrypt: 'yes',
      period: { months: 100, mode: 'month' },
      people: [{ id: '..', accounts: [{ platform: 'svn', login: '' }] }],
      sources: [{ type: 'svn' }, { type: 'gitea', host: 'git.example.com', owners: [] }],
      modules: 'x',
      auth: { providers: [{ type: 'github', client_id: ' ' }] },
      analytics: { instance: 'a', extra: 1 },
    });
    expect(found.length).toBeGreaterThan(10);
    expect(Object.fromEntries(found.map((i) => [i.path, i.code]))).toMatchObject({
      title: 'tooLong',
      'languages.0': 'lang.code',
      encrypt: 'type.boolean',
      'period.months': 'tooBig',
      'period.mode': 'oneOf',
      'people.0.name': 'required',
      'people.0.accounts.0.platform': 'account.platform',
      'people.0.accounts.0.login': 'empty',
      'sources.0.type': 'source.type',
      'sources.1.owners': 'list.owners',
      modules: 'type.array',
      analytics: 'unknownKeys',
    });
    for (const i of found) {
      expect(i.code, i.path).not.toBe('invalid');
      for (const lang of MESSAGE_LANGS)
        expect(renderMessage(i.code, i.params, lang), i.path).not.toMatch(/\u0001|Invalid|\{\w+\}/);
    }
  });

  it('renders the whole list in either language, English by default', () => {
    let error: ConfigError | undefined;
    try {
      parseConfig('visibility: all\n');
    } catch (e) {
      error = e as ConfigError;
    }
    expect(error).toBeInstanceOf(ConfigError);
    expect(error!.text('es')).toMatch(
      /^La configuración no es válida:\n {2}- publish_private_data_unencrypted: .*Activa «encrypt: true»/,
    );
    expect(error!.message).toMatch(
      /^The configuration is not valid:\n {2}- publish_private_data_unencrypted: .*Turn on “encrypt: true”/,
    );
  });

  it('reports a file that is not YAML', () => {
    expect(() => parseConfig('a: [1')).toThrow(/not valid YAML/);
  });

  it('codes the notes about obsolete keys and the errors of keys', () => {
    expect(parseConfigDetailed('edition: team\nimpact: x\n').notes.map((n) => n.code)).toEqual([
      'legacy.editionTeam',
      'legacy.impact',
    ]);
    try {
      assertKey('abc0', 'WRAPPED_MASTER_KEY');
      expect.unreachable();
    } catch (e) {
      expect((e as CodedError).text('en')).toBe(
        'WRAPPED_MASTER_KEY must be at least 256 bits (43 base64url characters); it has 24.',
      );
    }
    try {
      assertKey('***');
      expect.unreachable();
    } catch (e) {
      expect((e as CodedError).text('en')).toBe('The key is not valid base64url.');
    }
  });

  it('chooses Spanish only for a Spanish tag or locale', () => {
    for (const es of ['es', 'ES', 'es_ES.UTF-8', 'es-MX']) expect(messageLang(es), es).toBe('es');
    for (const en of [undefined, '', 'C.UTF-8', 'en_US.UTF-8', 'fr', 'est'])
      expect(messageLang(en), String(en)).toBe('en');
  });
});
