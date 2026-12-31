import { describe, expect, it } from 'vitest';
import {
  NAG_KEY,
  SNOOZE_DAYS,
  canNotifyUpdate,
  detect,
  installMode,
  isCover,
  loadNag,
  never,
  noNag,
  offersCard,
  offersEntry,
  parseNag,
  saveNag,
  shouldShowCard,
  snooze,
} from '../../../src/features/pwa/install';
import type { CardInput, Env } from '../../../src/features/pwa/install.types';
import { pickColor, STORY_COLOR } from '../../../src/features/pwa/themeColor';

const UA = {
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/124.0.6367.88 Mobile/15E148 Safari/604.1',
  ipadSafari:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
  androidChrome:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
  androidFirefox: 'Mozilla/5.0 (Android 14; Mobile; rv:125.0) Gecko/125.0 Firefox/125.0',
  samsung:
    'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/24.0 Chrome/117.0.0.0 Mobile Safari/537.36',
  winChrome:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  winEdge:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 Edg/124.0.0.0',
  winFirefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0',
  macSafari:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
  macChrome:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  linuxFirefox: 'Mozilla/5.0 (X11; Linux x86_64; rv:125.0) Gecko/20100101 Firefox/125.0',
};
const env = (ua: string, o: Partial<Env> = {}): Env => ({ ua, standalone: false, touchPoints: 0, ...o });

describe('browser detection', () => {
  it('recognises the system and the browser', () => {
    expect(detect(env(UA.iphoneSafari))).toEqual({ os: 'ios', browser: 'safari', touch: true });
    expect(detect(env(UA.iphoneChrome))).toEqual({ os: 'ios', browser: 'chrome', touch: true });
    expect(detect(env(UA.androidChrome))).toEqual({ os: 'android', browser: 'chrome', touch: true });
    expect(detect(env(UA.androidFirefox))).toEqual({ os: 'android', browser: 'firefox', touch: true });
    expect(detect(env(UA.samsung)).browser).toBe('samsung');
    expect(detect(env(UA.winEdge))).toEqual({ os: 'windows', browser: 'edge', touch: false });
    expect(detect(env(UA.winChrome)).browser).toBe('chrome');
    expect(detect(env(UA.macSafari))).toEqual({ os: 'mac', browser: 'safari', touch: false });
    expect(detect(env(UA.linuxFirefox))).toEqual({ os: 'linux', browser: 'firefox', touch: false });
  });
  it('an iPad that says it is a Mac is recognised by its touch screen', () => {
    expect(detect(env(UA.ipadSafari, { touchPoints: 5 })).os).toBe('ios');
    expect(detect(env(UA.ipadSafari, { touchPoints: 0 })).os).toBe('mac');
  });
});

describe('what is offered in each browser', () => {
  it("with the browser's prompt, one button installs", () => {
    expect(installMode(env(UA.androidChrome), true)).toBe('prompt');
    expect(installMode(env(UA.winEdge), true)).toBe('prompt');
    expect(installMode(env(UA.samsung), true)).toBe('prompt');
  });
  it('on iPhone and iPad the steps are shown, whatever the browser', () => {
    expect(installMode(env(UA.iphoneSafari), false)).toBe('ios');
    expect(installMode(env(UA.iphoneChrome), false)).toBe('ios');
    expect(installMode(env(UA.ipadSafari, { touchPoints: 5 }), false)).toBe('ios');
  });
  it('Safari on Mac, Firefox on Android and Firefox on computers have their message', () => {
    expect(installMode(env(UA.macSafari), false)).toBe('mac-safari');
    expect(installMode(env(UA.androidFirefox), false)).toBe('firefox-android');
    expect(installMode(env(UA.winFirefox), false)).toBe('firefox-desktop');
    expect(installMode(env(UA.linuxFirefox), false)).toBe('firefox-desktop');
  });
  it('if the browser can install but has not said so, nothing is offered', () => {
    expect(installMode(env(UA.winChrome), false)).toBe('none');
    expect(installMode(env(UA.macChrome), false)).toBe('none');
    expect(installMode(env(UA.androidChrome), false)).toBe('none');
  });
  it("already installed: nothing is offered, not even with the browser's prompt saved", () => {
    for (const ua of Object.values(UA))
      expect(installMode(env(ua, { standalone: true, touchPoints: 5 }), true)).toBe('installed');
    expect(offersEntry('installed')).toBe(false);
    expect(offersCard('installed')).toBe(false);
  });
  it('the card only invites when there is something to do; the sign-in page also explains why it cannot', () => {
    expect(offersCard('prompt') && offersCard('ios') && offersCard('mac-safari') && offersCard('firefox-android')).toBe(
      true,
    );
    expect(offersCard('firefox-desktop')).toBe(false);
    expect(offersEntry('firefox-desktop')).toBe(true);
    expect(offersCard('none')).toBe(false);
    expect(offersEntry('none')).toBe(false);
  });
});

describe('when the card is shown', () => {
  const base: CardInput = {
    mode: 'prompt',
    onCover: true,
    interacted: true,
    nag: noNag(),
    now: 1_000_000,
    hiddenNow: false,
  };
  it('on the home page, after the first interaction and with no dismissals', () => {
    expect(shouldShowCard(base)).toBe(true);
  });
  it('never before the page is touched', () => {
    expect(shouldShowCard({ ...base, interacted: false })).toBe(false);
  });
  it('never outside the home page (sign-in, story, administration)', () => {
    expect(shouldShowCard({ ...base, onCover: false })).toBe(false);
  });
  it('"Not now" hides it for some days and it comes back later', () => {
    const nag = snooze(1_000_000);
    expect(nag.until - 1_000_000).toBe(SNOOZE_DAYS * 86_400_000);
    expect(shouldShowCard({ ...base, nag, now: 1_000_001 })).toBe(false);
    expect(shouldShowCard({ ...base, nag, now: nag.until - 1 })).toBe(false);
    expect(shouldShowCard({ ...base, nag, now: nag.until })).toBe(true);
  });
  it('«No volver a mostrar» es definitivo', () => {
    expect(shouldShowCard({ ...base, nag: never(0), now: 9e15 })).toBe(false);
  });
  it('once dismissed in this load it does not reappear on navigating', () => {
    expect(shouldShowCard({ ...base, hiddenNow: true })).toBe(false);
  });
  it('installed, or with nothing to offer, it does not appear', () => {
    expect(shouldShowCard({ ...base, mode: 'installed' })).toBe(false);
    expect(shouldShowCard({ ...base, mode: 'none' })).toBe(false);
    expect(shouldShowCard({ ...base, mode: 'firefox-desktop' })).toBe(false);
    expect(shouldShowCard({ ...base, mode: 'ios' })).toBe(true);
  });
  it('the home page is that of a signed-in person', () => {
    expect(isCover('home', true)).toBe(true);
    expect(isCover('home', false)).toBe(false);
    for (const r of ['login', 'wrapped', 'journey', 'admin', 'root', 'demo']) expect(isCover(r, true), r).toBe(false);
  });
  it('the new version notice does not interrupt the story', () => {
    expect(canNotifyUpdate('wrapped')).toBe(false);
    expect(canNotifyUpdate('home')).toBe(true);
    expect(canNotifyUpdate('login')).toBe(true);
  });
});

describe('what is remembered of the dismissal', () => {
  it('reads what was saved and takes odd values as "no answer"', () => {
    expect(parseNag(JSON.stringify({ until: 5, never: true }))).toEqual({ until: 5, never: true });
    for (const raw of [null, undefined, '', 'no json', 'null', '7', '"x"'])
      expect(parseNag(raw as string | null), String(raw)).toEqual(noNag());
    expect(parseNag('{"until":"x","never":1}')).toEqual(noNag());
    expect(parseNag('{"until":null}')).toEqual(noNag());
  });
  it('saves and restores, and does not fail without storage', () => {
    const mem = new Map<string, string>();
    const store = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    };
    saveNag(snooze(10), store);
    expect(mem.has(NAG_KEY)).toBe(true);
    expect(loadNag(store)).toEqual(snooze(10));
    const broken = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
      removeItem: () => {
        throw new Error('denied');
      },
    };
    expect(() => saveNag(never(1), broken)).not.toThrow();
    expect(loadNag(broken)).toEqual(noNag());
    expect(loadNag(null)).toEqual(noNag());
  });
});

describe('color de la barra', () => {
  it('takes that of the theme card, and the dark one of the story on phones', () => {
    expect(pickColor(' #343a40 ', false)).toBe('#343a40');
    expect(pickColor('rgb(52, 58, 64)', false)).toBe('rgb(52, 58, 64)');
    expect(pickColor('#ffffff', true)).toBe(STORY_COLOR);
  });
  it('a value that is not a colour falls back to the light one', () => {
    expect(pickColor('', false)).toBe('#ffffff');
    expect(pickColor('var(--x)', false)).toBe('#ffffff');
    expect(pickColor('red; background: url(x)', false)).toBe('#ffffff');
  });
});
