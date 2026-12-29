/**
 * When and how to invite the visitor to install the site as an app. Pure logic, no browser objects: what the page learns from
 * the browser (user agent, display mode, whether it offered an install prompt) comes in as plain values, so each rule is tested.
 */

export interface Env {
  ua: string;
  /** navigator.platform */
  platform?: string;
  /** navigator.maxTouchPoints */
  touchPoints?: number;
  /** The page already runs as an installed app (display-mode or iOS `navigator.standalone`). */
  standalone: boolean;
}

export type Os = 'ios' | 'android' | 'mac' | 'windows' | 'linux' | 'other';
export type Browser = 'safari' | 'chrome' | 'edge' | 'firefox' | 'samsung' | 'opera' | 'other';

export interface Detected { os: Os; browser: Browser; /** A phone or tablet. */ touch: boolean }

export function detect(env: Pick<Env, 'ua' | 'platform' | 'touchPoints'>): Detected {
  const ua = env.ua;
  // iPadOS 13+ announces itself as a Mac; the touch screen gives it away.
  const ipadAsMac = /Macintosh/.test(ua) && (env.touchPoints ?? 0) > 1;
  const os: Os = /iPhone|iPad|iPod/.test(ua) || ipadAsMac ? 'ios'
    : /Android/.test(ua) ? 'android'
    : /Macintosh|Mac OS X/.test(ua) ? 'mac'
    : /Windows/.test(ua) ? 'windows'
    : /Linux|X11|CrOS/.test(ua) ? 'linux' : 'other';
  const browser: Browser = /FxiOS|Firefox/.test(ua) ? 'firefox'
    : /EdgiOS|EdgA|Edg\//.test(ua) ? 'edge'
    : /OPiOS|OPR\/|Opera/.test(ua) ? 'opera'
    : /SamsungBrowser/.test(ua) ? 'samsung'
    : /CriOS|Chrome\/|Chromium/.test(ua) ? 'chrome'
    : /Safari\//.test(ua) || os === 'ios' ? 'safari' : 'other';
  return { os, browser, touch: os === 'ios' || os === 'android' };
}

/**
 * What can be offered in this browser.
 *  installed          already running as an app: nothing is offered
 *  prompt             the browser gave an install prompt: one button installs
 *  ios                iPhone and iPad: Share, then Add to Home Screen (every browser on iOS uses the same share sheet)
 *  mac-safari         Safari on a Mac: Share, then Add to Dock
 *  firefox-desktop    Firefox on a computer cannot install web apps
 *  firefox-android    Firefox on Android installs from its menu
 *  none               nothing to offer (the browser can install but has not said so, or cannot at all)
 */
export type Mode = 'installed' | 'prompt' | 'ios' | 'mac-safari' | 'firefox-desktop' | 'firefox-android' | 'none';

export function installMode(env: Env, hasPrompt: boolean): Mode {
  if (env.standalone) return 'installed';
  if (hasPrompt) return 'prompt';
  const d = detect(env);
  if (d.os === 'ios') return 'ios';
  if (d.browser === 'firefox') return d.os === 'android' ? 'firefox-android' : 'firefox-desktop';
  if (d.os === 'mac' && d.browser === 'safari') return 'mac-safari';
  return 'none';
}

/** The fixed entry (menu, top bar) shows whenever something can be said about installing. */
export const offersEntry = (m: Mode): boolean => m !== 'installed' && m !== 'none';
/** The card that invites proactively only shows when there is something to do: install, or follow the steps. */
export const offersCard = (m: Mode): boolean => m === 'prompt' || m === 'ios' || m === 'mac-safari' || m === 'firefox-android';

/** What the visitor said to the card. `until` is when it may appear again; `never` is the last word. */
export interface Nag { until: number; never: boolean }
export const NAG_KEY = 'git-wrapped:install';
export const SNOOZE_DAYS = 7;
const DAY = 86_400_000;

export const noNag = (): Nag => ({ until: 0, never: false });
export const snooze = (now: number, days = SNOOZE_DAYS): Nag => ({ until: now + days * DAY, never: false });
export const never = (now: number): Nag => ({ until: now, never: true });

/** Reads what was stored; anything odd means «no answer yet». */
export function parseNag(raw: string | null | undefined): Nag {
  if (!raw) return noNag();
  try {
    const v = JSON.parse(raw) as Partial<Nag> | null;
    if (!v || typeof v !== 'object') return noNag();
    return { until: typeof v.until === 'number' && Number.isFinite(v.until) ? v.until : 0, never: v.never === true };
  } catch { return noNag(); }
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const local = (): Store | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };
export function loadNag(store: Store | null = local()): Nag { try { return parseNag(store?.getItem(NAG_KEY)); } catch { return noNag(); } }
export function saveNag(n: Nag, store: Store | null = local()): void { try { store?.setItem(NAG_KEY, JSON.stringify(n)); } catch { /* no storage: the answer lasts until the page closes */ } }

export interface CardInput {
  mode: Mode;
  /** The visitor is signed in and looking at the cover (never the login, never the story, never the administration). */
  onCover: boolean;
  /** The visitor has touched the page at least once. */
  interacted: boolean;
  nag: Nag;
  now: number;
  /** «Not now» was pressed in this page load. */
  hiddenNow: boolean;
}

/** Whether the invitation card shows. */
export function shouldShowCard(i: CardInput): boolean {
  if (!offersCard(i.mode)) return false;
  if (!i.onCover || !i.interacted || i.hiddenNow) return false;
  if (i.nag.never) return false;
  return i.now >= i.nag.until;
}

/** The route is the cover of a signed-in person. */
export const isCover = (routeName: string, signedIn: boolean): boolean => signedIn && routeName === 'home';

/** The new-version notice must not interrupt the story. */
export const canNotifyUpdate = (routeName: string): boolean => routeName !== 'wrapped';
