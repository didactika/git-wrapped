/**
 * Puntos de extensión genéricos del motor: datos adicionales por persona (`stats.ext`), pantallas adicionales y métricas
 * declarativas para las reglas. Los aporta un módulo (véase `@git-wrapped/module-api`); el motor no conoce a ningún módulo.
 */

/** Lee un valor de un objeto JSON por ruta con puntos (`topPlugin.name`). Solo sigue claves propias. */
export function getPath(root: unknown, path: string): unknown {
  let cur: unknown = root;
  for (const key of path.split('.')) {
    if (cur === null || typeof cur !== 'object' || !Object.hasOwn(cur, key)) return undefined;
    cur = (cur as Record<string, unknown>)[key];
  }
  return cur;
}

/**
 * Condición sobre los datos de un módulo. Una cadena es una ruta que debe existir y tener un valor verdadero (no vacío, no cero);
 * un objeto compara un número con `gt` o `gte`.
 */
export type Requirement = string | { path: string; gt?: number; gte?: number };

export function meets(data: unknown, reqs: readonly Requirement[] | undefined): boolean {
  if (data === undefined || data === null) return false;
  for (const r of reqs ?? []) {
    if (typeof r === 'string') { if (!getPath(data, r)) return false; continue; }
    const v = getPath(data, r.path);
    if (typeof v !== 'number' || !Number.isFinite(v)) return false;
    if (r.gt !== undefined && !(v > r.gt)) return false;
    if (r.gte !== undefined && !(v >= r.gte)) return false;
  }
  return true;
}

/** Una pantalla aportada por un módulo, tal como la necesita el núcleo para decidir si existe y dónde va. */
export interface ExtraSlide {
  id: string;
  /** Acto numérico del núcleo o nombre de un acto propio del módulo. */
  act: number | string;
  /** Pantalla tras la que se coloca. Si no existe, va al final de su acto o, si no hay acto, antes de «share». */
  after?: string;
  /** Módulo que la aporta: sus datos son `stats.ext[module]`. */
  module: string;
  /** Datos que deben existir para que la pantalla se muestre. Sin datos del módulo, nunca se muestra. */
  when?: Requirement[];
}

/**
 * Inserta las pantallas adicionales en la lista de las del núcleo. Una pantalla que ya está en la lista no se repite.
 * `order` es el orden completo de las pantallas del núcleo: si la pantalla indicada en `after` no tiene datos, la adicional
 * se coloca tras la anterior que sí los tenga.
 */
export function placeSlides(base: { id: string; act: number | string }[], extra: ExtraSlide[], order: readonly string[] = []): string[] {
  const out = base.map((b) => ({ id: b.id, act: b.act as number | string }));
  for (const e of extra) {
    if (out.some((s) => s.id === e.id)) continue;
    let at = 0;
    if (e.after) {
      const from = order.indexOf(e.after);
      for (const id of from >= 0 ? order.slice(0, from + 1).reverse() : [e.after]) { at = out.findIndex((s) => s.id === id) + 1; if (at > 0) break; }
      // Lo que otro módulo ya puso detrás de esa pantalla con el mismo acto se respeta.
      while (at > 0 && from >= 0 && out[at] && out[at]!.act === e.act && !order.includes(out[at]!.id)) at++;
    }
    if (at <= 0) {
      let last = -1;
      out.forEach((s, i) => { if (s.act === e.act) last = i; });
      if (last >= 0) at = last + 1;
      else {
        const later = typeof e.act === 'number' ? out.findIndex((s) => typeof s.act === 'number' && s.act > (e.act as number)) : -1;
        const share = out.findIndex((s) => s.id === 'share');
        at = later >= 0 ? later : (share >= 0 ? share : out.length);
      }
    }
    out.splice(at, 0, { id: e.id, act: e.act });
  }
  return out.map((s) => s.id);
}
