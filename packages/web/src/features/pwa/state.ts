import { createStore } from './store';
import { loadNag, saveNag, installMode, never, snooze } from './install';
import type { Env, Mode, Nag } from './install.types';
import { applyUpdate, registerWorker } from './register';
import { watchThemeColor } from './themeColor';

/** What the page knows about being an app: shared by the browser events (which fire before and after the components exist) and the components. */
export interface PwaState {
  /** Already running as an installed app. */
  standalone: boolean;
  /** The browser handed us an install prompt that has not been used. */
  canPrompt: boolean;
  /** The visitor has touched the page. */
  interacted: boolean;
  /** «Not now» pressed in this page load. */
  hiddenNow: boolean;
  nag: Nag;
  /** The installation sheet (steps or message) is open. */
  sheet: boolean;
  /** A new version of the site is waiting. */
  updateReady: boolean;
  online: boolean;
}

export const pwa = createStore<PwaState>({
  standalone: false,
  canPrompt: false,
  interacted: false,
  hiddenNow: false,
  nag: { until: 0, never: false },
  sheet: false,
  updateReady: false,
  online: true,
});

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
let deferred: InstallPromptEvent | null = null;

const media = (q: string): boolean => {
  try {
    return matchMedia(q).matches;
  } catch {
    return false;
  }
};
const DISPLAY_MODES = ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'];
/** True when the page runs as an installed app, in any of the ways a browser can show one. */
export const isStandalone = (): boolean =>
  DISPLAY_MODES.some((m) => media(`(display-mode: ${m})`)) ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const readEnv = (): Env => ({
  ua: navigator.userAgent,
  platform: navigator.platform,
  touchPoints: navigator.maxTouchPoints,
  standalone: pwa.get().standalone,
});
export const currentMode = (s: PwaState = pwa.get()): Mode =>
  installMode({ ...readEnv(), standalone: s.standalone }, s.canPrompt);

/** Asks the browser to install. Resolves with what the visitor chose; the prompt can be used only once. */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const ev = deferred;
  if (!ev) return 'unavailable';
  deferred = null;
  pwa.set({ canPrompt: false });
  try {
    await ev.prompt();
    const { outcome } = await ev.userChoice;
    if (outcome === 'accepted') pwa.set({ standalone: true });
    else dismiss();
    return outcome;
  } catch {
    return 'unavailable';
  }
}

/** «Not now»: hidden for a few days, and for the rest of this page load. */
export function dismiss(): void {
  const n = snooze(Date.now());
  saveNag(n);
  pwa.set({ nag: n, hiddenNow: true });
}
/** «Do not show again»: the card never returns; the entry in the top bar stays. */
export function dismissForever(): void {
  const n = never(Date.now());
  saveNag(n);
  pwa.set({ nag: n, hiddenNow: true });
}
export const openSheet = (): void => pwa.set({ sheet: true });
export const closeSheet = (): void => pwa.set({ sheet: false });
export { applyUpdate };

let started = false;
/** Called once, before the first render: the install prompt can arrive before the components exist. */
export function startPwa(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  pwa.set({ standalone: isStandalone(), nag: loadNag(), online: navigator.onLine !== false });
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    pwa.set({ canPrompt: true });
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    pwa.set({ standalone: true, canPrompt: false, sheet: false });
  });
  for (const m of DISPLAY_MODES) {
    try {
      matchMedia(`(display-mode: ${m})`).addEventListener('change', () => pwa.set({ standalone: isStandalone() }));
    } catch {
      /* no media queries */
    }
  }
  window.addEventListener('online', () => pwa.set({ online: true }));
  window.addEventListener('offline', () => pwa.set({ online: false }));
  const touched = () => {
    pwa.set({ interacted: true });
    for (const t of ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const) window.removeEventListener(t, touched);
  };
  for (const t of ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const)
    window.addEventListener(t, touched, { passive: true });
  watchThemeColor();
  void registerWorker((ready) => pwa.set({ updateReady: ready }));
}
