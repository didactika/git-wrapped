/** Light or dark; with no stored choice the page follows the system. Pure logic first (tested), then the small piece that touches the page. */
export type ThemePref = 'system' | 'light' | 'dark';
export type Theme = 'light' | 'dark';

export const THEME_KEY = 'git-wrapped:theme';
export const THEME_PREFS: readonly ThemePref[] = ['system', 'light', 'dark'];

/** Anything that is not a known choice means «system». */
export function parsePref(v: unknown): ThemePref {
  return v === 'light' || v === 'dark' ? v : 'system';
}

/** The theme that is drawn: the chosen one, or the system's when the choice is «system». */
export function resolveTheme(pref: ThemePref, systemDark: boolean): Theme {
  return pref === 'system' ? (systemDark ? 'dark' : 'light') : pref;
}

/**
 * The choice after a press of the theme button: the opposite of the theme on screen. When that is the one the system has, nothing
 * is stored and the page follows the system again, so nobody is left with a fixed theme without knowing.
 */
export function toggledPref(pref: ThemePref, systemDark: boolean): ThemePref {
  const next: Theme = resolveTheme(pref, systemDark) === 'dark' ? 'light' : 'dark';
  return next === resolveTheme('system', systemDark) ? 'system' : next;
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const local = (): Store | null => { try { return localStorage; } catch { return null; } };

export function loadPref(store: Store | null = local()): ThemePref {
  try { return parsePref(store?.getItem(THEME_KEY)); } catch { return 'system'; }
}
export function savePref(pref: ThemePref, store: Store | null = local()): void {
  try { if (pref === 'system') store?.removeItem(THEME_KEY); else store?.setItem(THEME_KEY, pref); } catch { /* no storage: the choice lasts until the page closes */ }
}

const systemDark = (): boolean => { try { return matchMedia('(prefers-color-scheme: dark)').matches; } catch { return false; } };

/** Puts the theme on the page. For a frame the transitions are off, so the whole screen changes at once and nothing flickers. */
export function applyTheme(pref: ThemePref, root: HTMLElement = document.documentElement, animate = false): Theme {
  const theme = resolveTheme(pref, systemDark());
  if (root.dataset.theme !== theme) {
    if (animate) { root.classList.add('theme-switching'); requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching'))); }
    root.dataset.theme = theme;
  }
  root.dataset.themePref = pref;
  return theme;
}

/** One shared state, so the buttons of the sign-in and of the top bar always agree. */
let current: ThemePref = typeof document === 'undefined' ? 'system' : loadPref();
const listeners = new Set<(p: ThemePref) => void>();
export const currentPref = (): ThemePref => current;
/** The theme on screen now. */
export const drawnTheme = (): Theme => resolveTheme(current, systemDark());
export const toggleTheme = (): void => setPref(toggledPref(current, systemDark()));
export function setPref(pref: ThemePref): void {
  current = pref; savePref(pref); applyTheme(pref, document.documentElement, true);
  listeners.forEach((f) => f(pref));
}
export function subscribePref(f: (p: ThemePref) => void): () => void { listeners.add(f); return () => { listeners.delete(f); }; }

/** While the choice is «system», follows the system when it changes (and the choice made in another tab). Called once at start. */
export function watchSystem(): void {
  try {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (current === 'system') { applyTheme('system', document.documentElement, true); listeners.forEach((f) => f('system')); } });
    window.addEventListener('storage', (e) => { if (e.key === THEME_KEY || e.key === null) { current = loadPref(); applyTheme(current, document.documentElement, true); listeners.forEach((f) => f(current)); } });
  } catch { /* no media queries: the page keeps what it has */ }
}
