import { useEffect, useMemo, useState } from 'preact/hooks';
import type { TFn } from '@git-wrapped/core';
import { available } from '../i18n';
import { currentPref, setPref, subscribePref, type ThemePref } from '../theme';
import { languageOptions } from './langs';
import { Menu } from './Menu';

/** The language menu. It offers the languages of the configuration that the app has, each named in its own language. */
export function LangMenu({ langs, locale, onChange, t }: { langs: readonly string[]; locale: string; onChange: (l: string) => void; t: TFn }) {
  const options = useMemo(() => languageOptions(langs, available), [langs.join()]);
  if (options.length < 2) return null;
  return <Menu label={t('app.language')} icon="globe" text={locale.toUpperCase()} value={locale} onChange={onChange}
    items={options.map((o) => ({ value: o.code, label: o.name, hint: o.code.toUpperCase(), lang: o.code }))} />;
}

/** The theme menu: light, dark or the system's. The choice is remembered and applied at once. */
export function ThemeMenu({ t }: { t: TFn }) {
  const [pref, setP] = useState<ThemePref>(currentPref());
  useEffect(() => subscribePref(setP), []);
  const icon = pref === 'light' ? 'sun' : pref === 'dark' ? 'moon' : 'monitor';
  return <Menu label={t('app.theme')} icon={icon} value={pref} onChange={(v) => setPref(v as ThemePref)}
    items={[{ value: 'light', label: t('theme.light'), icon: 'sun', tone: 6 }, { value: 'dark', label: t('theme.dark'), icon: 'moon', tone: 1 }, { value: 'system', label: t('theme.system'), icon: 'monitor', tone: 5 }]} />;
}
