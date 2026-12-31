export interface Env {
  ua: string;
  /** navigator.platform */
  platform?: string;
  /** navigator.maxTouchPoints */
  touchPoints?: number;
  /** The page already runs as an installed app (display-mode or iOS `navigator.standalone`). */
  standalone: boolean;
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

/** What the visitor said to the card. `until` is when it may appear again; `never` is the last word. */
export interface Nag {
  until: number;
  never: boolean;
}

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
