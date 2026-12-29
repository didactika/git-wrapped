import { describe, expect, it } from 'vitest';
import { STAGE_MAX_W, STAGE_RATIO, TABLET_MIN, WIDE_MIN, actGroups, autoNext, streakDots, tapDir, jumpAct, modeFor, stageBox, stageRatio, wrapIndex } from '../src/story/layout';
import { CANVAS_W, FORMATS, FORMAT_ORDER, INSTAGRAM_URL, NETWORKS, canvasFor, capabilities, cardFor, fileName, isCancel, networkLinks, siteUrl } from '../src/story/share';

describe('modo del reproductor', () => {
  it('apaisado desde 900 px y vertical por debajo', () => {
    expect(modeFor(WIDE_MIN)).toBe('wide'); expect(modeFor(WIDE_MIN - 1)).toBe('narrow'); expect(modeFor(360)).toBe('narrow'); expect(modeFor(1440)).toBe('wide');
  });
  it('el escenario 16:9 es el mayor que cabe y nunca pasa del máximo', () => {
    expect(stageBox(1200, 900)).toEqual({ w: 1200, h: 675 });
    expect(stageBox(1600, 500)).toEqual({ w: 888, h: 500 });
    expect(stageBox(5000, 5000).w).toBe(STAGE_MAX_W);
    expect(stageBox(0, 500)).toEqual({ w: 0, h: 0 });
    const b = stageBox(1024, 560); expect(b.w / b.h).toBeCloseTo(STAGE_RATIO, 1);
  });
  it('índices con vuelta', () => {
    expect(wrapIndex(-1, 5)).toBe(4); expect(wrapIndex(5, 5)).toBe(0); expect(wrapIndex(2, 0)).toBe(0);
  });
  it('la proporción del escenario sigue a la caja entre 4:3 y 16:9', () => {
    expect(stageRatio(1000, 1000)).toBeCloseTo(4 / 3); expect(stageRatio(900, 600)).toBe(1.5); expect(stageRatio(2000, 600)).toBeCloseTo(16 / 9); expect(stageRatio(800, 0)).toBeCloseTo(16 / 9);
  });
});

describe('toques y avance automático', () => {
  it('los bordes avanzan o retroceden y la franja de arriba se mide contra la altura, no contra el ancho', () => {
    // escenario vertical de 360 × 640: la franja de arriba llega a 76,8 px (12 % de la altura)
    expect(tapDir(10, 60, 360, 640)).toBe(0); expect(tapDir(10, 90, 360, 640)).toBe(-1);
    expect(tapDir(350, 90, 360, 640)).toBe(1); expect(tapDir(180, 300, 360, 640)).toBe(0);
    // escenario apaisado: con la anchura como divisor, un toque a 70 px quedaba dentro de la franja
    expect(tapDir(10, 70, 800, 500)).toBe(-1); expect(tapDir(10, 70, 0, 0)).toBe(0);
  });
  it('la historia avanza sola hasta la última pantalla y no vuelve a empezar', () => {
    expect(autoNext(0, 23)).toBe(1); expect(autoNext(21, 23)).toBe(22); expect(autoNext(22, 23)).toBeNull(); expect(autoNext(0, 0)).toBeNull();
  });
  it('la composición de tableta empieza por encima del móvil y antes del panel lateral', () => {
    expect(TABLET_MIN).toBeGreaterThan(640); expect(TABLET_MIN).toBeLessThan(WIDE_MIN);
  });
});

describe('actos y saltos', () => {
  const acts = [0, 0, 0, 1, 1, 2, 3, 3, 3, 3];
  const g = actGroups(acts);
  it('agrupa pantallas consecutivas del mismo acto', () => {
    expect(g).toEqual([{ act: 0, start: 0, count: 3 }, { act: 1, start: 3, count: 2 }, { act: 2, start: 5, count: 1 }, { act: 3, start: 6, count: 4 }]);
    expect(actGroups([])).toEqual([]);
    expect(actGroups([2, 1, 2]).length).toBe(3);
  });
  it('salta al principio del acto siguiente o del anterior y se queda en los extremos', () => {
    expect(jumpAct(g, 1, 1)).toBe(3); expect(jumpAct(g, 4, 1)).toBe(5); expect(jumpAct(g, 7, 1)).toBe(7);
    expect(jumpAct(g, 4, -1)).toBe(3); expect(jumpAct(g, 3, -1)).toBe(0); expect(jumpAct(g, 1, -1)).toBe(0); expect(jumpAct(g, 0, -1)).toBe(0);
    expect(jumpAct([], 0, 1)).toBe(0);
  });
});

describe('formatos de la imagen compartida', () => {
  it('cada formato tiene su proporción y el lienzo de trabajo la respeta', () => {
    expect(FORMATS.story).toEqual({ w: 1080, h: 1920 }); expect(FORMATS.post).toEqual({ w: 1080, h: 1350 }); expect(FORMATS.square).toEqual({ w: 1080, h: 1080 });
    expect(FORMAT_ORDER).toEqual(['story', 'post', 'square']);
    for (const f of FORMAT_ORDER) { const c = canvasFor(f); expect(c.w).toBe(CANVAS_W); expect(c.w * c.ratio).toBe(FORMATS[f].w); expect(Math.round(c.h * c.ratio)).toBe(FORMATS[f].h); }
  });
  it('la pantalla ocupa toda la historia y, en los otros formatos, queda centrada y con margen', () => {
    expect(cardFor('story')).toMatchObject({ scale: 1, x: 0, y: 0 });
    for (const f of ['post', 'square'] as const) {
      const c = cardFor(f); const cv = canvasFor(f);
      expect(c.scale).toBeLessThan(1); expect(c.scale).toBeGreaterThan(0.4);
      expect(c.x + c.w / 2).toBeCloseTo(cv.w / 2, 5); expect(c.y).toBeGreaterThan(0); expect(c.y + c.h).toBeLessThan(cv.h);
    }
  });
  it('los nombres de archivo son seguros', () => {
    expect(fileName('pipes', '2026', 'story')).toBe('git-wrapped-pipes-2026-story.png');
    // los acentos se transliteran, no se pierden
    expect(fileName('Señal de año', 'Otoño 2026', 'post')).toBe('git-wrapped-senal-de-ano-otono-2026-post.png');
    expect(fileName('../../x', '', 'post')).toBe('git-wrapped-x-x-post.png');
    expect(fileName('a'.repeat(100), 'b', 'square').length).toBeLessThan(80);
  });
});

describe('enlaces para compartir', () => {
  it('el enlace es el del sitio, sin hash ni consulta', () => {
    expect(siteUrl({ origin: 'https://wrapped.example.org', pathname: '/sub/' })).toBe('https://wrapped.example.org/sub/');
  });
  it('cada red recibe el texto y el enlace codificados y nada más', () => {
    const url = 'https://wrapped.example.org/'; const text = 'Mi año & más: "código"';
    const l = networkLinks(text, url);
    expect(Object.keys(l)).toEqual([...NETWORKS]);
    for (const [k, v] of Object.entries(l)) {
      expect(v, k).toContain(encodeURIComponent(url).replace(/%2F$/, '')); expect(v, k).not.toMatch(/[ "<>]/);
      if (k !== 'linkedin') expect(v, k).toContain(encodeURIComponent('año'));
    }
    expect(l.facebook).toMatch(/^https:\/\/www\.facebook\.com\/sharer\/sharer\.php\?u=/); expect(l.x).toMatch(/^https:\/\/x\.com\/intent\/post\?text=/);
    expect(l.whatsapp).toMatch(/^https:\/\/wa\.me\/\?text=/); expect(l.telegram).toMatch(/^https:\/\/t\.me\/share\/url\?url=/); expect(l.email).toMatch(/^mailto:\?subject=/);
    expect(INSTAGRAM_URL).toBe('https://www.instagram.com/');
  });
  it('lo que sabe hacer el navegador y la cancelación del selector', () => {
    const f = new File(['x'], 'x.png', { type: 'image/png' });
    expect(capabilities({}, false, f)).toEqual({ nativeFiles: false, copyImage: false });
    expect(capabilities({ share: () => {}, canShare: () => true, clipboard: { write: () => {} } }, true, f)).toEqual({ nativeFiles: true, copyImage: true });
    expect(capabilities({ share: () => {}, canShare: () => false }, true, f).nativeFiles).toBe(false);
    expect(capabilities({ share: () => {}, canShare: () => { throw new Error('x'); } }, true, f).nativeFiles).toBe(false);
    expect(capabilities({ share: () => {}, canShare: () => true, clipboard: {} }, true, f).copyImage).toBe(false);
    expect(isCancel({ name: 'AbortError' })).toBe(true); expect(isCancel(new Error('x'))).toBe(false); expect(isCancel(null)).toBe(false);
  });
});

import { rangeHas } from '../src/story/render';
describe('fuentes que se incrustan en la imagen', () => {
  const chars = (s: string) => new Set([...s].map((c) => c.codePointAt(0) as number));
  it('solo se incrustan las caras cuyo rango de caracteres se usa', () => {
    const latin = 'U+0000-00FF, U+0131, U+0152-0153';
    expect(rangeHas(latin, chars('Hola 1.557'))).toBe(true);
    expect(rangeHas('U+0100-02BA, U+0304', chars('Hola'))).toBe(false);
    expect(rangeHas('U+0100-02BA', chars('Łódź'))).toBe(true);
    expect(rangeHas('U+4??', chars('Ā'))).toBe(false); expect(rangeHas('U+4??', chars('Ѐ'))).toBe(true);
    expect(rangeHas('', chars('x'))).toBe(true);
  });
});

describe('puntos de la racha', () => {
  it('enseña la racha entera y, si no cabe, sus últimos días con su número', () => {
    for (const n of [1, 7, 34, 40]) expect(streakDots(n), String(n)).toEqual({ first: 1, before: 0 });
    expect(streakDots(41)).toEqual({ first: 2, before: 1 });
    expect(streakDots(90)).toEqual({ first: 51, before: 50 });
    expect(streakDots(365)).toEqual({ first: 326, before: 325 });
  });
});
