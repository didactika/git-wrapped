import { describe, expect, it } from 'vitest';
import { NAG_KEY, SNOOZE_DAYS, canNotifyUpdate, detect, installMode, isCover, loadNag, never, noNag, offersCard, offersEntry, parseNag, saveNag, shouldShowCard, snooze, type CardInput, type Env } from '../src/pwa/install';
import { pickColor, STORY_COLOR } from '../src/pwa/themeColor';

const UA = {
  iphoneSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
  iphoneChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/124.0.6367.88 Mobile/15E148 Safari/604.1',
  ipadSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
  androidChrome: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
  androidFirefox: 'Mozilla/5.0 (Android 14; Mobile; rv:125.0) Gecko/125.0 Firefox/125.0',
  samsung: 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/24.0 Chrome/117.0.0.0 Mobile Safari/537.36',
  winChrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  winEdge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 Edg/124.0.0.0',
  winFirefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0',
  macSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
  macChrome: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  linuxFirefox: 'Mozilla/5.0 (X11; Linux x86_64; rv:125.0) Gecko/20100101 Firefox/125.0',
};
const env = (ua: string, o: Partial<Env> = {}): Env => ({ ua, standalone: false, touchPoints: 0, ...o });

describe('detección del navegador', () => {
  it('reconoce el sistema y el navegador', () => {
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
  it('un iPad que se anuncia como Mac se reconoce por la pantalla táctil', () => {
    expect(detect(env(UA.ipadSafari, { touchPoints: 5 })).os).toBe('ios');
    expect(detect(env(UA.ipadSafari, { touchPoints: 0 })).os).toBe('mac');
  });
});

describe('qué se ofrece en cada navegador', () => {
  it('con el aviso del navegador, un botón instala', () => {
    expect(installMode(env(UA.androidChrome), true)).toBe('prompt');
    expect(installMode(env(UA.winEdge), true)).toBe('prompt');
    expect(installMode(env(UA.samsung), true)).toBe('prompt');
  });
  it('en iPhone y iPad se enseñan los pasos, sea cual sea el navegador', () => {
    expect(installMode(env(UA.iphoneSafari), false)).toBe('ios');
    expect(installMode(env(UA.iphoneChrome), false)).toBe('ios');
    expect(installMode(env(UA.ipadSafari, { touchPoints: 5 }), false)).toBe('ios');
  });
  it('Safari en Mac, Firefox en Android y Firefox en el ordenador tienen su mensaje', () => {
    expect(installMode(env(UA.macSafari), false)).toBe('mac-safari');
    expect(installMode(env(UA.androidFirefox), false)).toBe('firefox-android');
    expect(installMode(env(UA.winFirefox), false)).toBe('firefox-desktop');
    expect(installMode(env(UA.linuxFirefox), false)).toBe('firefox-desktop');
  });
  it('si el navegador puede instalar pero no ha avisado, no se ofrece nada', () => {
    expect(installMode(env(UA.winChrome), false)).toBe('none');
    expect(installMode(env(UA.macChrome), false)).toBe('none');
    expect(installMode(env(UA.androidChrome), false)).toBe('none');
  });
  it('ya instalada: no se ofrece nada, ni siquiera con el aviso del navegador guardado', () => {
    for (const ua of Object.values(UA)) expect(installMode(env(ua, { standalone: true, touchPoints: 5 }), true)).toBe('installed');
    expect(offersEntry('installed')).toBe(false); expect(offersCard('installed')).toBe(false);
  });
  it('la tarjeta solo invita cuando hay algo que hacer; la entrada también explica por qué no se puede', () => {
    expect(offersCard('prompt') && offersCard('ios') && offersCard('mac-safari') && offersCard('firefox-android')).toBe(true);
    expect(offersCard('firefox-desktop')).toBe(false); expect(offersEntry('firefox-desktop')).toBe(true);
    expect(offersCard('none')).toBe(false); expect(offersEntry('none')).toBe(false);
  });
});

describe('cuándo se muestra la tarjeta', () => {
  const base: CardInput = { mode: 'prompt', onCover: true, interacted: true, nag: noNag(), now: 1_000_000, hiddenNow: false };
  it('en la portada, tras la primera interacción y sin descartes', () => { expect(shouldShowCard(base)).toBe(true); });
  it('nunca antes de tocar la página', () => { expect(shouldShowCard({ ...base, interacted: false })).toBe(false); });
  it('nunca fuera de la portada (acceso, historia, administración)', () => { expect(shouldShowCard({ ...base, onCover: false })).toBe(false); });
  it('«Ahora no» la oculta unos días y vuelve después', () => {
    const nag = snooze(1_000_000);
    expect(nag.until - 1_000_000).toBe(SNOOZE_DAYS * 86_400_000);
    expect(shouldShowCard({ ...base, nag, now: 1_000_001 })).toBe(false);
    expect(shouldShowCard({ ...base, nag, now: nag.until - 1 })).toBe(false);
    expect(shouldShowCard({ ...base, nag, now: nag.until })).toBe(true);
  });
  it('«No volver a mostrar» es definitivo', () => {
    expect(shouldShowCard({ ...base, nag: never(0), now: 9e15 })).toBe(false);
  });
  it('tras descartarla en esta carga no reaparece al navegar', () => { expect(shouldShowCard({ ...base, hiddenNow: true })).toBe(false); });
  it('instalada, o sin nada que ofrecer, no aparece', () => {
    expect(shouldShowCard({ ...base, mode: 'installed' })).toBe(false);
    expect(shouldShowCard({ ...base, mode: 'none' })).toBe(false);
    expect(shouldShowCard({ ...base, mode: 'firefox-desktop' })).toBe(false);
    expect(shouldShowCard({ ...base, mode: 'ios' })).toBe(true);
  });
  it('la portada es la de una persona con sesión', () => {
    expect(isCover('home', true)).toBe(true); expect(isCover('home', false)).toBe(false);
    for (const r of ['login', 'wrapped', 'journey', 'admin', 'root', 'demo']) expect(isCover(r, true), r).toBe(false);
  });
  it('el aviso de versión nueva no interrumpe la historia', () => {
    expect(canNotifyUpdate('wrapped')).toBe(false); expect(canNotifyUpdate('home')).toBe(true); expect(canNotifyUpdate('login')).toBe(true);
  });
});

describe('lo que se recuerda del descarte', () => {
  it('lee lo guardado y toma lo raro por «sin respuesta»', () => {
    expect(parseNag(JSON.stringify({ until: 5, never: true }))).toEqual({ until: 5, never: true });
    for (const raw of [null, undefined, '', 'no json', 'null', '7', '"x"']) expect(parseNag(raw as string | null), String(raw)).toEqual(noNag());
    expect(parseNag('{"until":"x","never":1}')).toEqual(noNag());
    expect(parseNag('{"until":null}')).toEqual(noNag());
  });
  it('guarda y recupera, y no falla si no hay almacenamiento', () => {
    const mem = new Map<string, string>();
    const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
    saveNag(snooze(10), store);
    expect(mem.has(NAG_KEY)).toBe(true);
    expect(loadNag(store)).toEqual(snooze(10));
    const broken = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); }, removeItem: () => { throw new Error('denied'); } };
    expect(() => saveNag(never(1), broken)).not.toThrow();
    expect(loadNag(broken)).toEqual(noNag());
    expect(loadNag(null)).toEqual(noNag());
  });
});

describe('color de la barra', () => {
  it('toma el de la tarjeta del tema, y el oscuro de la historia en el móvil', () => {
    expect(pickColor(' #343a40 ', false)).toBe('#343a40');
    expect(pickColor('rgb(52, 58, 64)', false)).toBe('rgb(52, 58, 64)');
    expect(pickColor('#ffffff', true)).toBe(STORY_COLOR);
  });
  it('un valor que no es un color vuelve al claro', () => {
    expect(pickColor('', false)).toBe('#ffffff');
    expect(pickColor('var(--x)', false)).toBe('#ffffff');
    expect(pickColor('red; background: url(x)', false)).toBe('#ffffff');
  });
});
