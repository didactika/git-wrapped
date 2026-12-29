/**
 * Lógica pura del reproductor (sin DOM): modo de pantalla, tamaño del escenario, agrupación por actos y saltos.
 * Se prueba en Node; el motor solo la usa.
 */

/** A partir de este ancho el reproductor es un escenario apaisado; por debajo, una pantalla vertical. */
export const WIDE_MIN = 900;
export const WIDE_QUERY = `(min-width: ${WIDE_MIN}px)`;
/** Proporción del escenario apaisado. */
export const STAGE_RATIO = 16 / 9;
/** El escenario no crece más allá de este ancho: en pantallas enormes se queda centrado sobre el fondo ambiental. */
export const STAGE_MAX_W = 1600;

/** Desde aquí (tableta) la pantalla usa la composición apaisada; las hojas siguen subiendo desde abajo hasta `WIDE_MIN`. */
export const TABLET_MIN = 641;
export const TABLET_QUERY = `(min-width: ${TABLET_MIN}px)`;
/** Proporción del escenario en una tableta. */
export const TABLET_RATIO = 4 / 3;

export type Mode = 'wide' | 'narrow';
export const modeFor = (viewportWidth: number): Mode => (viewportWidth >= WIDE_MIN ? 'wide' : 'narrow');

/** Mayor escenario 16:9 que cabe en la caja disponible. */
export function stageBox(availW: number, availH: number, ratio = STAGE_RATIO, maxW = STAGE_MAX_W): { w: number; h: number } {
  const w = Math.max(0, Math.min(availW, availH * ratio, maxW));
  return { w: Math.floor(w), h: Math.floor(w / ratio) };
}

export interface ActGroup { act: number | string; start: number; count: number }

/** Agrupa pantallas consecutivas del mismo acto (`acts[i]` es el acto de la pantalla i). */
export function actGroups(acts: readonly (number | string)[]): ActGroup[] {
  const out: ActGroup[] = [];
  acts.forEach((a, i) => {
    const last = out[out.length - 1];
    if (last && last.act === a) last.count++;
    else out.push({ act: a, start: i, count: 1 });
  });
  return out;
}

/** Índice de la pantalla con la que empieza el acto anterior o el siguiente al de `idx` (se queda en los extremos). */
export function jumpAct(groups: readonly ActGroup[], idx: number, dir: -1 | 1): number {
  const at = groups.findIndex((g) => idx >= g.start && idx < g.start + g.count);
  if (at < 0) return idx;
  const cur = groups[at] as ActGroup;
  if (dir > 0) return groups[at + 1]?.start ?? idx;
  return idx > cur.start ? cur.start : (groups[at - 1]?.start ?? idx);
}

/** Siguiente índice con vuelta al principio. */
export const wrapIndex = (i: number, n: number): number => (n <= 0 ? 0 : ((i % n) + n) % n);

/** Pantalla a la que pasa la reproducción automática: null en la última, la historia no vuelve a empezar sola. */
export const autoNext = (i: number, n: number): number | null => (i + 1 < n ? i + 1 : null);

/** Hacia dónde lleva un toque en (x, y) dentro de un escenario de w × h: los bordes laterales, salvo la franja de arriba. */
export function tapDir(x: number, y: number, w: number, h: number): -1 | 0 | 1 {
  if (w <= 0 || h <= 0 || y / h < 0.12) return 0;
  const fx = x / w;
  return fx < 0.14 ? -1 : fx > 0.86 ? 1 : 0;
}

/** Posición de desplazamiento que deja el elemento centrado en su contenedor sin salirse de los extremos. */
export function centerScroll(boxW: number, scrollW: number, itemLeft: number, itemW: number): number {
  return Math.max(0, Math.min(scrollW - boxW, itemLeft - (boxW - itemW) / 2));
}


/** Puntos de la racha que caben en la pantalla: cuatro filas de diez en el móvil, cinco de ocho en horizontal. */
export const STREAK_DOTS = 40;

/** Si la racha es más larga se enseñan sus últimos días, con su número verdadero: desde cuál y cuántos quedan antes. */
export function streakDots(n: number): { first: number; before: number } {
  const before = Math.max(0, n - STREAK_DOTS);
  return { first: before + 1, before };
}
