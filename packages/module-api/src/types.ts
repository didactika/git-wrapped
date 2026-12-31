import type { ArchetypeRule, BadgeRule, ModifierRule, Requirement, Stats, TFn, WrappedBundle } from '@git-wrapped/core';
import type { Cue } from './audio';
import type { DetailView } from './detail';

export type { Requirement };

/** A text that is the same in every language, or one per language code (`{ en: 'Hello', es: 'Hola' }`). */
export type Label = string | Record<string, string>;

/** The colours a screen can take (the palette of the story). Order: background, text, highlight, secondary. */
export const SLIDE_COLORS = ['blue', 'orange', 'mint', 'pink', 'lemon', 'violet', 'cyan', 'ink', 'white'] as const;
export type SlideColor = (typeof SLIDE_COLORS)[number];

/** What a screen, a detail view or a card receives to write itself. Everything is read-only data and small helpers. */
export interface ModuleCtx {
  b: WrappedBundle;
  s: Stats;
  t: TFn;
  /** Formats an integer for the language. */
  n: (v: number) => string;
  /** Formats a decimal with at most one decimal for the language. */
  d: (v: number) => string;
  locale: string;
  name: string;
  /** True with a coarse pointer (a finger). The hint of a screen may use `{Tap}` and `{tap}`, which follow it. */
  touch?: boolean;
  /** The design of the year, to draw with its tokens (`var(--blue)`…, `[data-design]`). */
  design?: string;
  /** What the data provider of this module returned for this person (`stats.ext[id]`), or undefined. */
  data: unknown;
  /** True if the detail view of that key exists, so the screen only offers interactions that lead somewhere. */
  has: (key: string) => boolean;
}

/** What the function that animates a screen (canvas, effects) receives once the screen is shown. */
export interface ModuleFxCtx {
  el: HTMLElement;
  b: WrappedBundle;
  data: unknown;
  reduce: boolean;
  locale: string;
  /** Opens the detail view of a key. */
  open: (key: string) => void;
}

/** A hit of the music that goes with an animation of the screen. Times are in seconds from when the screen appears. */
export interface PlannedHit {
  name: string;
  after: number;
  o?: { dur?: number; n?: number; vel?: number; i?: number; even?: boolean };
}
/** Items that appear one after another, so the music can tick for each. */
export interface Stagger {
  sel: string;
  start: number;
  step: number;
  hit: 'chime' | 'tick';
}

export interface ModuleSlide {
  /** Identifier of the screen: lowercase letters, digits and hyphens. It cannot repeat one of the engine or of another module. */
  id: string;
  /** Act it belongs to: a number of the engine (0 to 5) or the name of an act of its own (its label is the text `act.<name>`). */
  act: number | string;
  /** Screen it follows. Without it, it goes to the end of its act. */
  after?: string;
  colors: [SlideColor, SlideColor, SlideColor, SlideColor];
  /** Length relative to a normal screen, which is 6500 (the default): the time of a normal screen is configured by each instance. */
  dur?: number;
  /** Offers detail views or other interaction: the hint `s.<id>.hint` is shown. */
  interactive?: boolean;
  /** Data of the module the screen needs. Without them the screen does not exist for that person. */
  when?: Requirement[];
  /** The HTML of the screen. Every text goes through `esc`. */
  html: (x: ModuleCtx) => string;
  /** Runs when the screen is shown and returns the function that stops it. */
  fx?: (x: ModuleFxCtx) => () => void;
  stagger?: Stagger;
  hits?: PlannedHit[];
  /** The piece of music of the screen. */
  cue?: Cue;
}

/**
 * What one person did in one period: the same totals their own Wrapped shows. Numbers and months only; it carries no names of
 * repositories, messages or collaborators.
 */
export interface PersonActivity {
  /** Commits of the period, merges excluded. */
  commits: number;
  /** Reviews given to others. */
  reviews: number;
  /** Pull and merge requests opened. */
  pullRequests: number;
  /** Days with at least one commit. */
  activeDays: number;
  /** Longest run of consecutive days with commits. */
  longestStreak: number;
  repositories: number;
  /** Languages that make up at least 3 % of the changed lines. */
  languages: number;
  /** Commits by month (`YYYY-MM`), only the months that have any. */
  monthly: { month: string; commits: number }[];
}

/** What a module needs from the files of the repository, read by the engine and handed to `provide` as text. */
export interface ModuleInput {
  /** Path relative to the working directory. */
  path: string;
  /** Name of the option of the module in the configuration that can change the path. */
  option?: string;
  /** With true, a missing file is `null` instead of an error. */
  optional?: boolean;
  /** Size limit in bytes (8 MB at most, 4 MB by default). */
  maxBytes?: number;
}

export interface PersonRef {
  id: string;
  name: string;
  logins: string[];
}
export interface ProvideInput {
  /** Content of each declared input, or null if it is optional and missing. */
  inputs: Record<string, string | null>;
  /** Options of the module in the configuration. */
  options: Record<string, unknown>;
  people: PersonRef[];
  /**
   * Activity in this period, by person identifier. People without commits, reviews or pull requests in it have no entry.
   * It is a copy: changing it has no effect on the build.
   */
  activity: Record<string, PersonActivity>;
  /**
   * The period this call is for. `provide` runs once for each period the site offers (the current one and each year of the history),
   * and what it returns reaches only the Wrapped of this period: return the data that belongs to it, and no entry for the people who have none.
   */
  period: { start: string; end: string; label: string };
}
export interface ProvideResult {
  /** Data by person identifier. Plain JSON, at most 64 KB for each person. */
  data: Record<string, unknown>;
  warnings?: string[];
}

/** Provider of additional data per person. It runs while the site is built, isolated: no network, no environment, no files. */
export interface ModuleData {
  inputs?: Record<string, ModuleInput>;
  provide: (input: ProvideInput) => ProvideResult;
  /** Synthetic data for the demonstration person. Used only by demo builds. */
  demo?: (input: { id: string; year: number }) => unknown;
}

/** A metric for the rules that reads a number of the data of the module. */
export interface ModuleMetric {
  label: string;
  min: number;
  max: number;
  path: string;
}

export interface ModuleRules {
  archetypes?: ArchetypeRule[];
  modifiers?: ModifierRule[];
  badges?: BadgeRule[];
  /** Metrics by identifier, usable in the conditions of the rules (of the module and of the instance). */
  metrics?: Record<string, ModuleMetric>;
}

export type DetailBuilder = (x: ModuleCtx, arg: string) => DetailView | null;

export interface ModuleDefinition {
  /** Lowercase letters, digits and hyphens, 2 to 31 characters. The data of the module live at `stats.ext[id]`. */
  id: string;
  /** Name shown to people. */
  name?: Label;
  version?: string;
  data?: ModuleData;
  slides?: ModuleSlide[];
  /** Texts by language, then by key. They cannot replace a text of the engine or of another module. */
  texts?: Record<string, Record<string, string>>;
  /** Detail views by kind of key (`kind:argument`). */
  details?: Record<string, DetailBuilder>;
  rules?: ModuleRules;
  /** CSS of the module, written to modules.css. */
  styles?: string;
}
