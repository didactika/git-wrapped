/**
 * The figure of each archetype, chosen by its emblem: an archetype always has the same one. A rule of your own picks an
 * emblem; one with an emblem this version does not draw gets a figure from its id, the same every time.
 * Parts that move carry a class the style sheet animates (transforms and opacity only).
 */

const circle = (cx: number, cy: number, r: number, cls = '') => `<circle class="${cls}" cx="${cx}" cy="${cy}" r="${r}"/>`;
const path = (d: string, cls = '') => `<path class="${cls}" d="${d}"/>`;
const g = (cls: string, parts: string) => `<g class="${cls}">${parts}</g>`;

const FIGURES: Record<string, string> = {
  // a flame with a smaller one inside and sparks going up
  fire: g('flick', path('M50 8C58 26 80 36 80 62C80 80 66 92 50 92C34 92 20 80 20 62C20 50 26 42 34 36C35 46 39 50 44 52C38 36 42 20 50 8Z', 'solid')) + g('flick late', path('M50 52C56 62 66 66 66 76C66 84 59 90 50 90C41 90 34 84 34 76C34 68 44 62 50 52Z', 'knock')) + circle(22, 26, 3, 'spark') + circle(80, 30, 2.5, 'spark late') + circle(70, 14, 2, 'spark'),
  // a compass whose needle searches for north
  compass: circle(50, 50, 40) + path('M50 10V18M50 82V90M10 50H18M82 50H90') + g('sway', path('M50 22L60 50H40Z', 'solid') + path('M50 78L40 50H60Z')) + circle(50, 50, 4, 'knock'),
  // a scalpel that draws a clean cut
  scalpel: path('M14 80C34 90 62 88 88 72', 'trace') + g('nudge', path('M20 70L48 42L60 54L52 62C42 70 32 72 20 70Z', 'solid') + path('M54 36L70 20C74 16 80 16 84 20C88 24 86 30 82 34L66 48Z')),
  // towers, a rose window and a door
  cathedral: path('M16 90V44L26 26L36 44V90M64 90V44L74 26L84 44V90M36 90V52L50 36L64 52V90M8 90H92') + path('M43 90V76C43 66 57 66 57 76V90', 'solid') + circle(50, 58, 6, 'beat') + path('M26 26V14M21 19H31M74 26V14M69 19H79'),
  // a plant in its pot, with leaves that open
  garden: path('M32 72H68L62 92H38Z', 'solid') + g('sway base', path('M50 72V30') + path('M50 54C36 56 24 48 22 34C38 32 48 40 50 54Z', 'solid') + path('M50 42C50 26 62 16 78 16C78 32 68 42 50 42Z', 'solid') + circle(50, 24, 5, 'beat')),
  // a lighthouse with its beams
  lighthouse: path('M38 90L43 40H57L62 90ZM30 90H70') + path('M41 58H59M39 74H61') + path('M42 40V28H58V40Z', 'solid') + path('M40 28L50 18L60 28') + g('beam', path('M38 32L8 22V44Z', 'faint')) + g('beam late', path('M62 32L92 22V44Z', 'faint')),
  // a tablet with three kinds of writing
  rosetta: path('M22 90V26C22 16 36 10 50 10C68 10 78 20 78 32V90Z') + path('M32 32H68M32 40H60', 'blink') + path('M32 54L37 50L42 54L47 50M54 54H68M32 62H50M58 62H68', 'blink late') + path('M32 74H40M46 74H56M62 74H68M32 82H52M58 82H68', 'blink'),
  // a flask with a liquid and rising bubbles
  flask: path('M40 12H60M43 12V38L20 80C17 86 21 92 28 92H72C79 92 83 86 80 80L57 38V12') + path('M31 62H69L78 80C80 85 77 88 72 88H28C23 88 20 85 22 80Z', 'solid') + circle(44, 76, 3.5, 'knock bubble') + circle(58, 82, 2.5, 'knock bubble late') + circle(50, 50, 3, 'bubble') + circle(52, 28, 2, 'bubble late'),
  // a clock with its two hands turning
  clock: circle(50, 54, 36) + path('M42 10H58M50 10V18M78 24L84 18') + path('M50 24V30M50 78V84M20 54H26M74 54H80') + g('turn slow', path('M50 54V36', 'hand')) + g('turn', path('M50 54L68 54', 'hand')) + circle(50, 54, 4, 'solid'),
  // a cloud that strikes
  storm: path('M28 58C16 58 10 50 12 42C14 34 22 32 28 34C28 22 38 14 50 16C60 17 66 24 68 30C80 28 90 34 89 45C88 54 80 58 72 58Z', 'solid') + g('strike', path('M52 58L38 78H50L44 94L66 70H54L60 58Z', 'solid accent')) + path('M26 68L22 78M76 68L72 78M84 66L81 73', 'blink'),
  // an arch bridge that somebody crosses
  bridge: path('M8 66H92M8 74H92') + path('M16 66C22 34 78 34 84 66') + path('M30 66V46M40 66V42M50 66V41M60 66V42M70 66V46') + path('M18 74V90M82 74V90M36 90C40 86 46 86 50 90C54 94 60 94 64 90', 'blink') + circle(14, 58, 4, 'solid cross'),
  // layers laid one over another
  strata: g('rise', path('M14 68L50 82L86 68L50 56Z')) + g('rise late', path('M14 52L50 66L86 52L50 40Z', 'faint')) + g('rise later', path('M14 34L50 48L86 34L50 20Z', 'solid')),
};

const NAMES = Object.keys(FIGURES);

const hashed = (id: string): string => NAMES[[...id].reduce((t, c) => (Math.imul(t, 31) + c.charCodeAt(0)) >>> 0, 7) % NAMES.length] as string;

export const figureName = (id: string, emblem?: string): string => (emblem && Object.prototype.hasOwnProperty.call(FIGURES, emblem) ? emblem : hashed(id));

/** The markup of the figure. It only contains the fixed drawings above. */
export const figureSvg = (id: string, emblem?: string): string => {
  const name = figureName(id, emblem);
  return `<svg class="emblem em-${name}" viewBox="0 0 100 100" aria-hidden="true">${FIGURES[name] as string}</svg>`;
};
