/**
 * Generic extension points of the engine: additional data per person (`stats.ext`), additional screens and declarative
 * metrics for the rules. A module brings them (see `@git-wrapped/module-api`); the engine knows no module.
 */

/** Reads a value of a JSON object by dotted path (`topPlugin.name`). Follows own keys only. */
export function getPath(root: unknown, path: string): unknown {
  let cur: unknown = root;
  for (const key of path.split('.')) {
    if (cur === null || typeof cur !== 'object' || !Object.hasOwn(cur, key)) return undefined;
    cur = (cur as Record<string, unknown>)[key];
  }
  return cur;
}

/**
 * Condition on the data of a module. A string is a path that must exist and have a truthy value (not empty, not zero);
 * an object compares a number with `gt` or `gte`.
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

/** A screen brought by a module, as the core needs it to decide whether it exists and where it goes. */
export interface ExtraSlide {
  id: string;
  /** Numeric act of the core or name of an act of the module. */
  act: number | string;
  /** Screen it is placed after. If that one does not exist, it goes at the end of its act or, with no act, before “share”. */
  after?: string;
  /** Module that brings it: its data are `stats.ext[module]`. */
  module: string;
  /** Data that must exist for the screen to be shown. Without data of the module it is never shown. */
  when?: Requirement[];
}

/**
 * Inserts the additional screens into the list of those of the core. A screen already in the list is not repeated.
 * `order` is the full order of the screens of the core: if the screen named in `after` has no data, the additional one
 * is placed after the previous one that does.
 */
export function placeSlides(base: { id: string; act: number | string }[], extra: ExtraSlide[], order: readonly string[] = []): string[] {
  const out = base.map((b) => ({ id: b.id, act: b.act as number | string }));
  for (const e of extra) {
    if (out.some((s) => s.id === e.id)) continue;
    let at = 0;
    if (e.after) {
      const from = order.indexOf(e.after);
      for (const id of from >= 0 ? order.slice(0, from + 1).reverse() : [e.after]) { at = out.findIndex((s) => s.id === id) + 1; if (at > 0) break; }
      // What another module already put behind that screen with the same act is respected.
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
