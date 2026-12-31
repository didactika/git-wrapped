/**
 * The figure of each archetype, chosen by its emblem: an archetype always has the same one. A rule of your own picks an
 * emblem; one with an emblem this version does not draw gets a figure from its id, the same every time.
 * Parts that move carry a class the style sheet animates (transforms and opacity only).
 */

const circle = (cx: number, cy: number, r: number, cls = '') =>
  `<circle class="${cls}" cx="${cx}" cy="${cy}" r="${r}"/>`;
const path = (d: string, cls = '') => `<path class="${cls}" d="${d}"/>`;
const g = (cls: string, parts: string) => `<g class="${cls}">${parts}</g>`;

const FIGURES: Record<string, string> = {
  // a flame with a smaller one inside and sparks going up
  fire:
    g(
      'flick',
      path(
        'M50 8C58 26 80 36 80 62C80 80 66 92 50 92C34 92 20 80 20 62C20 50 26 42 34 36C35 46 39 50 44 52C38 36 42 20 50 8Z',
        'solid',
      ),
    ) +
    g('flick late', path('M50 52C56 62 66 66 66 76C66 84 59 90 50 90C41 90 34 84 34 76C34 68 44 62 50 52Z', 'knock')) +
    circle(22, 26, 3, 'spark') +
    circle(80, 30, 2.5, 'spark late') +
    circle(70, 14, 2, 'spark'),
  // a compass whose needle searches for north
  compass:
    circle(50, 50, 40) +
    path('M50 10V18M50 82V90M10 50H18M82 50H90') +
    g('sway', path('M50 22L60 50H40Z', 'solid') + path('M50 78L40 50H60Z')) +
    circle(50, 50, 4, 'knock'),
  // a scalpel that draws a clean cut
  scalpel:
    path('M14 80C34 90 62 88 88 72', 'trace') +
    g(
      'nudge',
      path('M20 70L48 42L60 54L52 62C42 70 32 72 20 70Z', 'solid') +
        path('M54 36L70 20C74 16 80 16 84 20C88 24 86 30 82 34L66 48Z'),
    ),
  // towers, a rose window and a door
  cathedral:
    path('M16 90V44L26 26L36 44V90M64 90V44L74 26L84 44V90M36 90V52L50 36L64 52V90M8 90H92') +
    path('M43 90V76C43 66 57 66 57 76V90', 'solid') +
    circle(50, 58, 6, 'beat') +
    path('M26 26V14M21 19H31M74 26V14M69 19H79'),
  // a plant in its pot, with leaves that open
  garden:
    path('M32 72H68L62 92H38Z', 'solid') +
    g(
      'sway base',
      path('M50 72V30') +
        path('M50 54C36 56 24 48 22 34C38 32 48 40 50 54Z', 'solid') +
        path('M50 42C50 26 62 16 78 16C78 32 68 42 50 42Z', 'solid') +
        circle(50, 24, 5, 'beat'),
    ),
  // a lighthouse with its beams
  lighthouse:
    path('M38 90L43 40H57L62 90ZM30 90H70') +
    path('M41 58H59M39 74H61') +
    path('M42 40V28H58V40Z', 'solid') +
    path('M40 28L50 18L60 28') +
    g('beam', path('M38 32L8 22V44Z', 'faint')) +
    g('beam late', path('M62 32L92 22V44Z', 'faint')),
  // a tablet with three kinds of writing
  rosetta:
    path('M22 90V26C22 16 36 10 50 10C68 10 78 20 78 32V90Z') +
    path('M32 32H68M32 40H60', 'blink') +
    path('M32 54L37 50L42 54L47 50M54 54H68M32 62H50M58 62H68', 'blink late') +
    path('M32 74H40M46 74H56M62 74H68M32 82H52M58 82H68', 'blink'),
  // a flask with a liquid and rising bubbles
  flask:
    path('M40 12H60M43 12V38L20 80C17 86 21 92 28 92H72C79 92 83 86 80 80L57 38V12') +
    path('M31 62H69L78 80C80 85 77 88 72 88H28C23 88 20 85 22 80Z', 'solid') +
    circle(44, 76, 3.5, 'knock bubble') +
    circle(58, 82, 2.5, 'knock bubble late') +
    circle(50, 50, 3, 'bubble') +
    circle(52, 28, 2, 'bubble late'),
  // a clock with its two hands turning
  clock:
    circle(50, 54, 36) +
    path('M42 10H58M50 10V18M78 24L84 18') +
    path('M50 24V30M50 78V84M20 54H26M74 54H80') +
    g('turn slow', path('M50 54V36', 'hand')) +
    g('turn', path('M50 54L68 54', 'hand')) +
    circle(50, 54, 4, 'solid'),
  // a cloud that strikes
  storm:
    path(
      'M28 58C16 58 10 50 12 42C14 34 22 32 28 34C28 22 38 14 50 16C60 17 66 24 68 30C80 28 90 34 89 45C88 54 80 58 72 58Z',
      'solid',
    ) +
    g('strike', path('M52 58L38 78H50L44 94L66 70H54L60 58Z', 'solid accent')) +
    path('M26 68L22 78M76 68L72 78M84 66L81 73', 'blink'),
  // an arch bridge that somebody crosses
  bridge:
    path('M8 66H92M8 74H92') +
    path('M16 66C22 34 78 34 84 66') +
    path('M30 66V46M40 66V42M50 66V41M60 66V42M70 66V46') +
    path('M18 74V90M82 74V90M36 90C40 86 46 86 50 90C54 94 60 94 64 90', 'blink') +
    circle(14, 58, 4, 'solid cross'),
  // layers laid one over another
  strata:
    g('rise', path('M14 68L50 82L86 68L50 56Z')) +
    g('rise late', path('M14 52L50 66L86 52L50 40Z', 'faint')) +
    g('rise later', path('M14 34L50 48L86 34L50 20Z', 'solid')),
  // a telescope following a star
  telescope:
    path('M50 62L36 92M50 62L64 92M50 62V92') +
    g('sway', path('M14 56L68 24L78 40L24 72Z', 'solid') + path('M68 24L76 19L86 35L78 40M31 46L41 62')) +
    circle(50, 62, 4, 'knock') +
    circle(22, 22, 3, 'spark') +
    circle(40, 12, 2, 'spark late') +
    circle(86, 62, 2.5, 'spark'),
  // an anchor that holds while the sea moves
  anchor:
    circle(50, 18, 8) +
    path('M50 26V86M34 36H66') +
    path('M16 58C18 76 32 86 50 86C68 86 82 76 84 58M16 58L10 68M16 58L27 64M84 58L90 68M84 58L73 64') +
    path('M8 92C16 86 22 86 30 92M70 92C78 86 84 86 92 92', 'blink'),
  // a rocket leaving its trail
  rocket:
    g(
      'nudge',
      path('M50 8C66 18 70 38 66 62H34C30 38 34 18 50 8Z', 'solid') +
        circle(50, 34, 8, 'knock') +
        path('M34 46L20 70L35 66M66 46L80 70L65 66M40 62L38 70H62L60 62'),
    ) +
    g('flick', path('M42 74C42 84 50 90 50 96C50 90 58 84 58 74Z', 'solid accent')) +
    circle(18, 28, 2.5, 'spark') +
    circle(84, 22, 3, 'spark late') +
    circle(78, 44, 2, 'spark'),
  // a summit with its flag
  mountain:
    path('M6 88L38 34L54 60L66 44L94 88Z') +
    path('M38 34L28 51L36 48L40 55L47 49Z', 'solid') +
    path('M38 34V12') +
    g('sway base', path('M38 12L58 18L38 26Z', 'solid accent')) +
    circle(76, 20, 7, 'beat') +
    path('M16 94H34M46 94H72M82 94H90', 'blink'),
  // a tree with fruit
  tree:
    path('M44 92V62M56 92V62M30 92H70') +
    g(
      'sway base',
      path(
        'M50 8C64 8 72 18 70 28C84 30 88 46 78 56C70 64 58 62 50 58C42 62 30 64 22 56C12 46 16 30 30 28C28 18 36 8 50 8Z',
        'solid',
      ) +
        circle(38, 40, 3.5, 'knock') +
        circle(62, 30, 3.5, 'knock') +
        circle(62, 48, 3.5, 'knock') +
        path('M50 58V36M50 46L40 36M50 50L60 40'),
    ),
  // a bee flying between cells
  bee:
    path('M20 74L30 68L40 74V85L30 91L20 85ZM40 74L50 68L60 74V85L50 91L40 85Z', 'faint') +
    g(
      'rise',
      g(
        'flick',
        path('M46 40C34 14 16 22 24 36C28 42 38 42 46 40Z') + path('M56 40C68 14 86 22 78 36C74 42 64 42 56 40Z'),
      ) +
        path('M36 52C36 38 66 38 70 50C72 62 40 68 36 52Z', 'solid') +
        path('M48 43V62M58 42V61', 'hand') +
        path('M70 50L78 52M38 45L30 40'),
    ),
  // an owl that blinks on its branch
  owl:
    path('M24 24L36 30C44 24 56 24 64 30L76 24V56C76 74 64 84 50 84C36 84 24 74 24 56Z') +
    circle(39, 44, 10, 'solid') +
    circle(61, 44, 10, 'solid') +
    g('blink', circle(39, 44, 3.5, 'knock') + circle(61, 44, 3.5, 'knock')) +
    path('M46 55L50 62L54 55Z', 'solid accent') +
    path('M40 68L44 72L48 68M52 68L56 72L60 68') +
    path('M10 90H90M38 84V90M62 84V90'),
  // an hourglass that runs
  hourglass:
    path('M26 10H74M26 90H74M32 10C32 32 46 40 46 50C46 60 32 68 32 90M68 10C68 32 54 40 54 50C54 60 68 68 68 90') +
    path('M38 28H62C58 36 52 40 50 46C48 40 42 36 38 28Z', 'solid') +
    path('M36 86C38 74 46 70 50 70C54 70 62 74 64 86Z', 'solid') +
    path('M50 48V68', 'trace') +
    circle(18, 50, 2.5, 'spark') +
    circle(82, 50, 2.5, 'spark late'),
  // a key that opens
  key:
    g(
      'sway',
      circle(30, 50, 20, 'solid') + circle(30, 50, 8, 'knock') + path('M50 45H90V55H84V66H74V55H68V63H60V55H50Z'),
    ) +
    circle(74, 24, 3, 'spark') +
    circle(86, 32, 2, 'spark late') +
    circle(62, 82, 2.5, 'spark'),
  // a shield that keeps watch
  shield:
    path('M50 8L84 20V46C84 68 70 82 50 92C30 82 16 68 16 46V20Z') +
    g(
      'beat',
      path('M50 20L72 28V46C72 60 63 70 50 78C37 70 28 60 28 46V28Z', 'solid') + path('M39 48L47 56L62 40', 'hand'),
    ) +
    path('M6 30L10 34M94 30L90 34M6 62L11 60M94 62L89 60', 'blink'),
  // two pieces that come together
  puzzle:
    g('nudge', path('M12 30H30C26 18 46 18 42 30H58V46C70 42 70 62 58 58V76H12Z', 'solid')) +
    path('M62 30H88V76H62V60C76 66 76 40 62 44Z') +
    path('M20 86H50', 'trace') +
    circle(76, 16, 3, 'spark') +
    circle(88, 22, 2, 'spark late'),
  // a lantern that lights the way
  lantern:
    path('M40 20C40 6 60 6 60 20M34 24H66L62 34H38ZM38 34L30 66H70L62 34M30 66H70V76H30ZM40 76L36 90H64L60 76') +
    g('flick', path('M50 38C56 46 60 50 60 56C60 62 55 64 50 64C45 64 40 62 40 56C40 50 46 48 50 38Z', 'solid')) +
    path('M18 48H8M20 32L13 27M82 48H92M80 32L87 27M20 64L13 69M80 64L87 69', 'blink'),
  // a quill writing a line
  quill:
    g(
      'sway base',
      path('M28 76C26 46 48 14 86 10C82 46 62 70 28 76Z', 'solid') +
        path('M20 88C34 66 54 42 76 22', 'hand') +
        path('M38 58L52 60M46 46L62 48M56 34L70 36', 'knock'),
    ) + path('M24 92C36 86 44 96 56 90C66 85 74 92 86 88', 'trace'),
  // waves that roll
  wave:
    circle(72, 24, 10, 'beat') +
    g('rise', path('M6 50C18 36 30 36 42 50C54 64 66 64 78 50C83 44 88 42 94 42')) +
    g('rise late', path('M6 68C18 54 30 54 42 68C54 82 66 82 78 68C83 62 88 60 94 60V92H6Z', 'solid')) +
    path('M14 24C18 20 22 20 26 24C30 20 34 20 38 24', 'blink'),
  // the sun rising over the horizon
  sunrise:
    path('M8 70H92M20 80H80M34 90H66') +
    g('rise', path('M28 70C28 56 38 46 50 46C62 46 72 56 72 70Z', 'solid')) +
    path('M50 32V16M28 40L18 28M72 40L82 28M16 56L6 52M84 56L94 52', 'blink') +
    circle(14, 16, 2, 'spark') +
    circle(88, 12, 2.5, 'spark late'),
  // a crescent among the stars
  moon:
    g(
      'sway',
      path(
        'M56 12C30 16 16 36 18 56C22 80 46 94 68 86C76 83 82 78 86 70C62 74 42 60 42 40C42 28 48 18 56 12Z',
        'solid',
      ) +
        circle(34, 52, 4, 'knock') +
        circle(46, 72, 3, 'knock'),
    ) +
    path('M70 20V32M64 26H76', 'spark') +
    path('M84 44V52M80 48H88', 'spark late') +
    circle(62, 46, 2, 'spark'),
  // two gears turning together
  gear:
    g(
      'spin',
      path(
        'M36 14H48L50 23L57 26L65 21L73 29L68 37L71 44L80 46V58L71 60L68 67L73 75L65 83L57 78L50 81L48 90H36L34 81L27 78L19 83L11 75L16 67L13 60L4 58V46L13 44L16 37L11 29L19 21L27 26L34 23Z',
        'solid',
      ),
    ) +
    circle(42, 52, 10, 'knock') +
    g(
      'beat',
      circle(80, 22, 11) +
        circle(80, 22, 4, 'solid') +
        path('M80 7V11M80 33V37M65 22H69M91 22H95M69 11L72 14M88 30L91 33M91 11L88 14M72 30L69 33'),
    ),
  // a kite in the wind
  kite:
    g('sway', path('M58 8L86 34L58 68L32 34Z') + path('M58 8V68L32 34Z', 'solid') + path('M32 34H86')) +
    path('M58 68C50 76 62 80 52 86C42 92 30 82 16 92', 'trace') +
    path('M48 76L56 80M38 86L44 92M24 86L30 90', 'blink') +
    path('M8 22H22M10 34H20', 'spark'),
};

const NAMES = Object.keys(FIGURES);
/** The emblems an archetype of your own may choose. */
export const FIGURE_NAMES: readonly string[] = NAMES;

const hashed = (id: string): string =>
  NAMES[[...id].reduce((t, c) => (Math.imul(t, 31) + c.charCodeAt(0)) >>> 0, 7) % NAMES.length] as string;

export const figureName = (id: string, emblem?: string): string =>
  emblem && Object.prototype.hasOwnProperty.call(FIGURES, emblem) ? emblem : hashed(id);

/** The markup of the figure. It only contains the fixed drawings above. */
export const figureSvg = (id: string, emblem?: string): string => {
  const name = figureName(id, emblem);
  return `<svg class="emblem em-${name}" viewBox="0 0 100 100" aria-hidden="true">${FIGURES[name] as string}</svg>`;
};
