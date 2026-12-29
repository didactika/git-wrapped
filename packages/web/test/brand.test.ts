import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { THEME_KEY, loadPref, parsePref, resolveTheme, savePref, toggledPref, type ThemePref } from '../src/theme';
import { languageOptions, ownName } from '../src/ui/langs';
import { checkLink } from '../src/auth/personalLink';
import { extractLinkHash } from '../src/route';

const here = fileURLToPath(new URL('.', import.meta.url));
const memory = (init: Record<string, string> = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m }; };

describe('tema claro, oscuro o del sistema', () => {
  it('lo desconocido significa «sistema»', () => {
    for (const v of [null, undefined, '', 'auto', 'DARK', 3, {}]) expect(parsePref(v)).toBe('system');
    expect(parsePref('light')).toBe('light'); expect(parsePref('dark')).toBe('dark'); expect(parsePref('system')).toBe('system');
  });
  it('elige el tema que se dibuja', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });
  it('a press shows the other theme, and stores nothing when that is the one of the system', () => {
    for (const systemDark of [false, true]) for (const pref of ['system', 'light', 'dark'] as const) {
      const next = toggledPref(pref, systemDark);
      expect(resolveTheme(next, systemDark), `${pref}/${systemDark}`).not.toBe(resolveTheme(pref, systemDark));
      expect(next === 'system', `${pref}/${systemDark}`).toBe((resolveTheme(pref, systemDark) === 'dark') !== systemDark);
    }
  });
  it('recuerda la elección y «sistema» borra el rastro', () => {
    const s = memory();
    savePref('dark', s); expect(s.m.get(THEME_KEY)).toBe('dark'); expect(loadPref(s)).toBe('dark');
    savePref('system', s); expect(s.m.has(THEME_KEY)).toBe(false); expect(loadPref(s)).toBe('system');
  });
  it('sin almacenamiento (o con uno que falla) no se rompe', () => {
    const boom = { getItem: () => { throw new Error('bloqueado'); }, setItem: () => { throw new Error('bloqueado'); }, removeItem: () => { throw new Error('bloqueado'); } };
    expect(loadPref(boom)).toBe('system'); expect(() => savePref('light', boom)).not.toThrow();
    expect(loadPref(null)).toBe('system'); expect(() => savePref('light', null)).not.toThrow();
  });
  it('el script que se ejecuta antes del primer pintado aplica la misma regla', () => {
    const code = readFileSync(join(here, '..', 'public', 'theme-init.js'), 'utf8');
    const prefs: (string | null)[] = [null, 'light', 'dark', 'system', 'basura'];
    for (const stored of prefs) for (const systemDark of [false, true]) {
      const attrs: Record<string, string> = {};
      const root = { setAttribute: (k: string, v: string) => { attrs[k] = v; } };
      runInNewContext(code, { document: { documentElement: root }, localStorage: { getItem: () => stored }, matchMedia: () => ({ matches: systemDark }) });
      const pref: ThemePref = parsePref(stored);
      expect(attrs['data-theme'], `${stored}/${systemDark}`).toBe(resolveTheme(pref, systemDark));
      expect(attrs['data-theme-pref']).toBe(pref);
    }
  });
  it('el script no falla sin almacenamiento ni consultas de medios', () => {
    const code = readFileSync(join(here, '..', 'public', 'theme-init.js'), 'utf8');
    const attrs: Record<string, string> = {};
    runInNewContext(code, { document: { documentElement: { setAttribute: (k: string, v: string) => { attrs[k] = v; } } }, localStorage: { getItem: () => { throw new Error('no'); } }, matchMedia: () => { throw new Error('no'); } });
    expect(attrs['data-theme']).toBe('light');
  });
});

describe('idiomas del selector', () => {
  it('ofrece solo los de la configuración que la web tiene, sin repetir y en su orden', () => {
    const o = languageOptions(['es', 'xx', 'en', 'es'], ['en', 'es', 'fr']);
    expect(o.map((x) => x.code)).toEqual(['es', 'en']);
  });
  it('cada idioma se nombra en su propia lengua, con la inicial en mayúscula', () => {
    const o = languageOptions(['es', 'en', 'fr'], ['en', 'es', 'fr']);
    expect(o.map((x) => x.name)).toEqual(['Español', 'English', 'Français']);
  });
  it('si el navegador no conoce el nombre, queda el código', () => {
    expect(languageOptions(['zz'], ['zz'], () => undefined)[0]?.name).toBe('ZZ');
    expect(languageOptions(['zz'], ['zz'], (c) => c)[0]?.name).toBe('ZZ');
    expect(ownName('es')?.toLowerCase()).toBe('español');
  });
});

describe('enlace personal', () => {
  const full = 'https://wrapped.example.org/sub/#u=ana.lopez&k=AbCd-123_xyz';
  it('reconoce la dirección completa, solo su final o con espacios', () => {
    expect(checkLink(full)).toEqual({ status: 'ok', hash: '#u=ana.lopez&k=AbCd-123_xyz' });
    expect(checkLink('#u=ana&k=k1')).toEqual({ status: 'ok', hash: '#u=ana&k=k1' });
    expect(checkLink('  u=ana&k=k1  ')).toEqual({ status: 'ok', hash: '#u=ana&k=k1' });
    expect(extractLinkHash(full)).toBe('#u=ana.lopez&k=AbCd-123_xyz');
  });
  it('vacío no es un error todavía', () => {
    expect(checkLink('')).toEqual({ status: 'empty' });
    expect(checkLink('   ')).toEqual({ status: 'empty' });
  });
  it('distingue un enlace cortado de algo que no es un enlace', () => {
    expect(checkLink('https://wrapped.example.org/#u=ana')).toEqual({ status: 'partial' });
    expect(checkLink('https://wrapped.example.org/#u=ana&k=')).toEqual({ status: 'partial' });
    expect(checkLink('k=secreto')).toEqual({ status: 'partial' });
    expect(checkLink('hola')).toEqual({ status: 'invalid' });
    expect(checkLink('https://wrapped.example.org/')).toEqual({ status: 'invalid' });
  });
});
