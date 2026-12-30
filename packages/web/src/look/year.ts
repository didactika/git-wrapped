/**
 * The look of a year: its colours, the lettering of its number, its background, the change between screens, the motion of the
 * texts and the order of the screens. It comes from the year and nothing else, so it is the same for everybody and on every
 * device, needs no configuration and never changes. The story, the banner and whatever else announces a year use it.
 *
 * Each trait goes round its own list with its own step. A step never divides the length of its list, so two years in a row
 * differ in every trait; the lengths do not share enough to bring a whole look back in a lifetime.
 */

/** The colours, under the names the style sheets use: `blue`, `violet` and `ink` are grounds for white text, the rest for ink. */
export interface Palette { blue: string; violet: string; ink: string; orange: string; lemon: string; mint: string; pink: string; white: string }

/** `since`: the first year that may draw the option. An option added later takes a later one, so past years never change. */
interface Option<T> { since: number; value: T }
const from = <T>(since: number, values: T[]): Option<T>[] => values.map((value) => ({ since, value }));

const p = (blue: string, violet: string, ink: string, orange: string, lemon: string, mint: string, pink: string, white = '#ffffff'): Palette => ({ blue, violet, ink, orange, lemon, mint, pink, white });

const PALETTES = from<Palette>(0, [
  p('#2e3bff', '#6a3df0', '#10121c', '#ff6a30', '#f2e63d', '#2fe0b0', '#ff9ad5'),
  p('#14532d', '#1f6148', '#0c1a12', '#ffb07c', '#f4e04d', '#a8e66a', '#ffb4a2', '#fff8ec'),
  p('#7a1236', '#8f2352', '#1b0a12', '#ff8fa3', '#ffd166', '#7fe0d0', '#ffb3c7', '#fff7f2'),
  p('#0b4f6c', '#005f5a', '#06161c', '#4fd8d0', '#ffe066', '#5ef2d6', '#f7b2e6', '#f4fbff'),
  p('#3b1f5e', '#57297f', '#140b1f', '#c9a7ff', '#f6d55c', '#9ee6a8', '#f5a6e6', '#fff9f0'),
  p('#8c2f1b', '#5e3023', '#1a0f0a', '#5fd3a0', '#f9dc5c', '#a8dadc', '#ffc2b4', '#fff6e9'),
  p('#1f2937', '#3b4658', '#0a0d12', '#c6f432', '#d4ff3f', '#3df5c8', '#ff92d0', '#f9fafb'),
  p('#8a0057', '#6d1b7b', '#190515', '#ffd23f', '#fcee4b', '#4deeea', '#ffb8de'),
  p('#0d1b4c', '#253a82', '#070b1e', '#7cc6ff', '#ffd23f', '#70e4c0', '#ffb7b2', '#fffdf7'),
  p('#316400', '#4b5f00', '#16180a', '#b8d94a', '#f0da2a', '#b5e48c', '#ffb5a7', '#fefae0'),
  p('#4a0e4e', '#0a4a6e', '#18041a', '#ff7a9c', '#e9ff70', '#70d6ff', '#ff97b7'),
  p('#4e342e', '#1e4d4a', '#150e0c', '#e6cfa5', '#ffe45e', '#a0f0ed', '#e5b3fe', '#fffbf5'),
]);

export const LETTERINGS = ['solid', 'outline', 'serif', 'mono', 'stacked', 'striped', 'tall'] as const;
export const BACKGROUNDS = ['glows', 'stripes', 'cutouts', 'dots', 'rings', 'bands'] as const;
export const TRANSITIONS = ['circle', 'slide', 'rise', 'diagonal', 'blinds'] as const;
export const MOTIONS = ['up', 'side', 'grow', 'drop', 'tilt'] as const;

export interface YearLook {
  year: number;
  palette: Palette;
  lettering: (typeof LETTERINGS)[number];
  background: (typeof BACKGROUNDS)[number];
  transition: (typeof TRANSITIONS)[number];
  motion: (typeof MOTIONS)[number];
}

/** The year whose look is the one the site had before years differed. */
const FIRST_LOOK = 2026;

function draw<T>(options: Option<T>[], year: number, step: number): T {
  const open = options.filter((o) => o.since <= year);
  const n = open.length;
  return (open[((((year - FIRST_LOOK) * step) % n) + n) % n] as Option<T>).value;
}

export function yearLook(year: number): YearLook {
  return {
    year,
    palette: draw(PALETTES, year, 5),
    lettering: draw(from(0, [...LETTERINGS]), year, 3),
    background: draw(from(0, [...BACKGROUNDS]), year, 5),
    transition: draw(from(0, [...TRANSITIONS]), year, 2),
    motion: draw(from(0, [...MOTIONS]), year, 3),
  };
}

/** The year a period is named after: the one in which it ends. */
export const lookYear = (periodEnd: string): number => Number(periodEnd.slice(0, 4));

/** The custom properties of a palette, for the `style` of the element that takes the look. */
export const lookVars = (l: YearLook): Record<string, string> => Object.fromEntries(Object.entries(l.palette).map(([k, v]) => [`--${k}`, v]));

/** Gives an element the look: the colours and the `data-` attributes the style sheets of the looks read. */
export function applyLook(el: HTMLElement, l: YearLook): void {
  for (const [k, v] of Object.entries(lookVars(l))) el.style.setProperty(k, v);
  Object.assign(el.dataset, lookData(l));
}

export const lookData = (l: YearLook): Record<string, string> => ({ year: String(l.year), lettering: l.lettering, bg: l.background, tr: l.transition, mo: l.motion });

/** Screens whose place in their act may change: the others open or close the story, or compare what came before. */
const FIXED = new Set(['open', 'growth', 'archetype', 'badges', 'print', 'share']);
/** Acts that may swap places among themselves. */
const MOVABLE_ACTS = new Set<number | string>([1, 2, 4]);

const rotate = <T>(list: T[], by: number): T[] => (list.length ? [...list.slice(by % list.length), ...list.slice(0, by % list.length)] : list);

/**
 * The order of the screens for a year. The story keeps its sense: the opening first, the closing screens at the end and in
 * their order. Inside an act the screens of the engine take turns at going first (those of a module stay where they were),
 * and the middle acts swap places.
 */
export function yearOrder<T extends { id: string; act: number | string }>(screens: T[], year: number, isCore: (id: string) => boolean): T[] {
  const acts: T[][] = [];
  for (const s of screens) {
    const last = acts[acts.length - 1];
    if (last && last[0]!.act === s.act) last.push(s); else acts.push([s]);
  }
  const turn = Math.abs(year - FIRST_LOOK);
  const shuffled = acts.map((act) => {
    const moves = (s: T) => isCore(s.id) && !FIXED.has(s.id);
    const next = rotate(act.filter(moves), turn);
    return act.map((s) => (moves(s) ? (next.shift() as T) : s));
  });
  const middle = rotate(shuffled.filter((a) => MOVABLE_ACTS.has(a[0]!.act)), turn);
  return shuffled.map((a) => (MOVABLE_ACTS.has(a[0]!.act) ? (middle.shift() as T[]) : a)).flat();
}

const mod = (n: number, m: number): number => ((n % m) + m) % m;

/** Screens with three compositions, with the phase each one takes turns with, so they do not all move together. */
const LAYOUTS: Record<string, number> = { open: 0, commits: 1, calendar: 2, archetype: 0, languages: 1, repos: 2, share: 0 };

/** The composition (0, 1 or 2) of a screen in a year: never that of the year before, and 0 in the first look. */
export function slideLayout(id: string, year: number): number {
  const phase = LAYOUTS[id];
  if (phase === undefined) return 0;
  const k = year - FIRST_LOOK;
  return mod(k + Math.floor((k + phase) / 3), 3);
}

/** Screen colours: ground, text, accent and second accent. */
export type SlideColors = [string, string, string, string];

/** The screens that are drawn on a dark ground; each year only one of the three groups stays dark. */
const DARK_GROUPS = [['calendar', 'growth'], ['archetype', 'pipes'], ['biggest', 'chrono', 'print']];
const RELIT = DARK_GROUPS.flat();
const GROUNDS: SlideColors[] = [
  ['lemon', 'ink', 'blue', 'violet'], ['blue', 'white', 'lemon', 'mint'], ['mint', 'ink', 'ink', 'blue'], ['violet', 'white', 'lemon', 'pink'],
  ['white', 'ink', 'blue', 'violet'], ['pink', 'ink', 'ink', 'blue'], ['orange', 'ink', 'ink', 'white'],
];

/** The colours of a screen in a year, or `null` when it keeps its own. */
export function slideGround(id: string, year: number): SlideColors | null {
  const at = RELIT.indexOf(id);
  const k = year - FIRST_LOOK;
  if (at < 0 || (DARK_GROUPS[mod(k, DARK_GROUPS.length)] as string[]).includes(id)) return null;
  return GROUNDS[mod(k + at, GROUNDS.length)] as SlideColors;
}
