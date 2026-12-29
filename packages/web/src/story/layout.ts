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

export type Mode = 'wide' | 'narrow';
export const modeFor = (viewportWidth: number): Mode => (viewportWidth >= WIDE_MIN ? 'wide' : 'narrow');

/** Mayor escenario 16:9 que cabe en la caja disponible. */
export function stageBox(availW: number, availH: number, ratio = STAGE_RATIO, maxW = STAGE_MAX_W): { w: number; h: number } {
  const w = Math.max(0, Math.min(availW, availH * ratio, maxW));
  return { w: Math.floor(w), h: Math.floor(w / ratio) };
}

export interface ActGroup { act: number; start: number; count: number }

/** Agrupa pantallas consecutivas del mismo acto (`acts[i]` es el acto de la pantalla i). */
export function actGroups(acts: readonly number[]): ActGroup[] {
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

/** Posición de desplazamiento que deja el elemento centrado en su contenedor sin salirse de los extremos. */
export function centerScroll(boxW: number, scrollW: number, itemLeft: number, itemW: number): number {
  return Math.max(0, Math.min(scrollW - boxW, itemLeft - (boxW - itemW) / 2));
}

/** Pantallas que se muestran en el índice: el número en pantalla es 1-based. */
export const counterText = (idx: number, n: number): string => `${idx + 1} / ${n}`;
