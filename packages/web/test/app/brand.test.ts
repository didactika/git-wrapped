import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { THEME_KEY, loadPref, parsePref, resolveTheme, savePref, toggledPref } from '../../src/app/theme';
import type { ThemePref } from '../../src/app/theme.types';
import { languageOptions, ownName } from '../../src/ui/langs';
import { checkLink } from '../../src/features/auth/personalLink';
import { extractLinkHash } from '../../src/app/route';

const here = fileURLToPath(new URL('.', import.meta.url));
const memory = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    m,
  };
};

describe('light, dark or system theme', () => {
  it('lo desconocido significa «sistema»', () => {
    for (const v of [null, undefined, '', 'auto', 'DARK', 3, {}]) expect(parsePref(v)).toBe('system');
    expect(parsePref('light')).toBe('light');
    expect(parsePref('dark')).toBe('dark');
    expect(parsePref('system')).toBe('system');
  });
  it('chooses the theme that is drawn', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });
  it('a press shows the other theme, and stores nothing when that is the one of the system', () => {
    for (const systemDark of [false, true])
      for (const pref of ['system', 'light', 'dark'] as const) {
        const next = toggledPref(pref, systemDark);
        expect(resolveTheme(next, systemDark), `${pref}/${systemDark}`).not.toBe(resolveTheme(pref, systemDark));
        expect(next === 'system', `${pref}/${systemDark}`).toBe(
          (resolveTheme(pref, systemDark) === 'dark') !== systemDark,
        );
      }
  });
  it('remembers the choice and "system" removes the trace', () => {
    const s = memory();
    savePref('dark', s);
    expect(s.m.get(THEME_KEY)).toBe('dark');
    expect(loadPref(s)).toBe('dark');
    savePref('system', s);
    expect(s.m.has(THEME_KEY)).toBe(false);
    expect(loadPref(s)).toBe('system');
  });
  it('without storage (or with one that fails) it does not break', () => {
    const boom = {
      getItem: () => {
        throw new Error('bloqueado');
      },
      setItem: () => {
        throw new Error('bloqueado');
      },
      removeItem: () => {
        throw new Error('bloqueado');
      },
    };
    expect(loadPref(boom)).toBe('system');
    expect(() => savePref('light', boom)).not.toThrow();
    expect(loadPref(null)).toBe('system');
    expect(() => savePref('light', null)).not.toThrow();
  });
  it('the script run before the first paint applies the same rule', () => {
    const code = readFileSync(join(here, '..', '..', 'public', 'theme-init.js'), 'utf8');
    const prefs: (string | null)[] = [null, 'light', 'dark', 'system', 'basura'];
    for (const stored of prefs)
      for (const systemDark of [false, true]) {
        const attrs: Record<string, string> = {};
        const root = {
          setAttribute: (k: string, v: string) => {
            attrs[k] = v;
          },
        };
        runInNewContext(code, {
          document: { documentElement: root },
          localStorage: { getItem: () => stored },
          matchMedia: () => ({ matches: systemDark }),
        });
        const pref: ThemePref = parsePref(stored);
        expect(attrs['data-theme'], `${stored}/${systemDark}`).toBe(resolveTheme(pref, systemDark));
        expect(attrs['data-theme-pref']).toBe(pref);
      }
  });
  it('the script does not fail without storage or media queries', () => {
    const code = readFileSync(join(here, '..', '..', 'public', 'theme-init.js'), 'utf8');
    const attrs: Record<string, string> = {};
    runInNewContext(code, {
      document: {
        documentElement: {
          setAttribute: (k: string, v: string) => {
            attrs[k] = v;
          },
        },
      },
      localStorage: {
        getItem: () => {
          throw new Error('no');
        },
      },
      matchMedia: () => {
        throw new Error('no');
      },
    });
    expect(attrs['data-theme']).toBe('light');
  });
});

describe('languages of the selector', () => {
  it('offers only those of the configuration the web has, without repeats and in their order', () => {
    const o = languageOptions(['es', 'xx', 'en', 'es'], ['en', 'es', 'fr']);
    expect(o.map((x) => x.code)).toEqual(['es', 'en']);
  });
  it('each language is named in itself, with a capital initial', () => {
    const o = languageOptions(['es', 'en', 'fr'], ['en', 'es', 'fr']);
    expect(o.map((x) => x.name)).toEqual(['Español', 'English', 'Français']);
  });
  it('if the browser does not know the name, the code stays', () => {
    expect(languageOptions(['zz'], ['zz'], () => undefined)[0]?.name).toBe('ZZ');
    expect(languageOptions(['zz'], ['zz'], (c) => c)[0]?.name).toBe('ZZ');
    expect(ownName('es')?.toLowerCase()).toBe('español');
  });
});

describe('enlace personal', () => {
  const full = 'https://wrapped.example.org/sub/#u=ana.lopez&k=AbCd-123_xyz';
  it('recognises the full address, only its end or with spaces', () => {
    expect(checkLink(full)).toEqual({ status: 'ok', hash: '#u=ana.lopez&k=AbCd-123_xyz' });
    expect(checkLink('#u=ana&k=k1')).toEqual({ status: 'ok', hash: '#u=ana&k=k1' });
    expect(checkLink('  u=ana&k=k1  ')).toEqual({ status: 'ok', hash: '#u=ana&k=k1' });
    expect(extractLinkHash(full)).toBe('#u=ana.lopez&k=AbCd-123_xyz');
  });
  it('empty is not an error yet', () => {
    expect(checkLink('')).toEqual({ status: 'empty' });
    expect(checkLink('   ')).toEqual({ status: 'empty' });
  });
  it('tells a cut link from something that is not a link', () => {
    expect(checkLink('https://wrapped.example.org/#u=ana')).toEqual({ status: 'partial' });
    expect(checkLink('https://wrapped.example.org/#u=ana&k=')).toEqual({ status: 'partial' });
    expect(checkLink('k=secreto')).toEqual({ status: 'partial' });
    expect(checkLink('hola')).toEqual({ status: 'invalid' });
    expect(checkLink('https://wrapped.example.org/')).toEqual({ status: 'invalid' });
  });
});
