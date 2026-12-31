import { useEffect, useMemo, useState } from 'preact/hooks';
import type { TFn } from '@git-wrapped/core';
import { available } from '../app/i18n';
import { drawnTheme, subscribePref, toggleTheme } from '../app/theme';
import type { Theme } from '../app/theme.types';
import { Icon } from './icons';
import { languageOptions } from './langs';
import { Menu } from './Menu';

/** The language menu. It offers the languages of the configuration that the app has, each named in its own language. */
export function LangMenu({
  langs,
  locale,
  onChange,
  t,
}: {
  langs: readonly string[];
  locale: string;
  onChange: (l: string) => void;
  t: TFn;
}) {
  const options = useMemo(() => languageOptions(langs, available), [langs.join()]);
  if (options.length < 2) return null;
  return (
    <Menu
      label={t('app.language')}
      icon="globe"
      text={locale.toUpperCase()}
      value={locale}
      onChange={onChange}
      items={options.map((o) => ({ value: o.code, label: o.name, hint: o.code.toUpperCase(), lang: o.code }))}
    />
  );
}

/** One press changes between light and dark. It shows where the press leads: a sun while the page is dark, a moon while it is light. */
export function ThemeToggle({ t }: { t: TFn }) {
  const [theme, setTheme] = useState<Theme>(drawnTheme);
  const [turn, setTurn] = useState(false);
  useEffect(() => subscribePref(() => setTheme(drawnTheme())), []);
  const label = t(theme === 'dark' ? 'theme.toLight' : 'theme.toDark');
  return (
    <button
      type="button"
      class={`menu-btn theme-btn${turn ? ' is-turning' : ''}`}
      aria-label={label}
      title={label}
      onClick={() => {
        setTurn(true);
        toggleTheme();
      }}
    >
      <Icon key={theme} name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
    </button>
  );
}
