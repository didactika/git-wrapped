/**
 * Condition on the data of a module. A string is a path that must exist and have a truthy value (not empty, not zero);
 * an object compares a number with `gt` or `gte`.
 */
export type Requirement = string | { path: string; gt?: number; gte?: number };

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
