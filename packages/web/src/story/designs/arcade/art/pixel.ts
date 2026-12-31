/**
 * The pixel kit of the design: sprites written as character maps and a display lettering of 5 x 7 cells, both turned into crisp
 * SVG on one grid. Colours are classes (`c-<letter>`) that `styles/` binds to the palette.
 */
import { esc } from '../../../shared/util';

/** Runs of equal cells become one rectangle, so a sprite is a few short paths. */
function runs(rows: readonly string[], keep: (c: string) => boolean): Map<string, string> {
  const out = new Map<string, string>();
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const c = row[x]!;
      let e = x + 1;
      while (e < row.length && row[e] === c) e++;
      if (keep(c)) out.set(c, `${out.get(c) ?? ''}M${x} ${y}h${e - x}v1h${x - e}z`);
      x = e;
    }
  });
  return out;
}

export const cells = (rows: readonly string[]): string =>
  [...runs(rows, (c) => c !== '.')].map(([c, d]) => `<path class="c-${c}" d="${d}"/>`).join('');

export const widthOf = (rows: readonly string[]): number => Math.max(...rows.map((r) => r.length));

/** A sprite on the grid: its size on screen is its width in cells times the cell of the place it is in (`--s`). */
export function sprite(rows: readonly string[], cls = '', attrs = ''): string {
  const w = widthOf(rows);
  return `<svg class="ar-sp ${cls}" viewBox="0 0 ${w} ${rows.length}" shape-rendering="crispEdges" style="--w:${w}" aria-hidden="true"${attrs}>${cells(rows)}</svg>`;
}

/** Glyphs of the lettering: seven rows, `#` lit. */
const G: Record<string, string> = {
  A: '.###.|#...#|#...#|#####|#...#|#...#|#...#',
  B: '####.|#...#|#...#|####.|#...#|#...#|####.',
  C: '.####|#....|#....|#....|#....|#....|.####',
  D: '####.|#...#|#...#|#...#|#...#|#...#|####.',
  E: '#####|#....|#....|####.|#....|#....|#####',
  F: '#####|#....|#....|####.|#....|#....|#....',
  G: '.####|#....|#....|#..##|#...#|#...#|.####',
  H: '#...#|#...#|#...#|#####|#...#|#...#|#...#',
  I: '###|.#.|.#.|.#.|.#.|.#.|###',
  J: '..###|...#.|...#.|...#.|...#.|#..#.|.##..',
  K: '#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#',
  L: '#....|#....|#....|#....|#....|#....|#####',
  M: '#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#',
  N: '#...#|##..#|##..#|#.#.#|#..##|#..##|#...#',
  O: '.###.|#...#|#...#|#...#|#...#|#...#|.###.',
  P: '####.|#...#|#...#|####.|#....|#....|#....',
  Q: '.###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#',
  R: '####.|#...#|#...#|####.|#.#..|#..#.|#...#',
  S: '.####|#....|#....|.###.|....#|....#|####.',
  T: '#####|..#..|..#..|..#..|..#..|..#..|..#..',
  U: '#...#|#...#|#...#|#...#|#...#|#...#|.###.',
  V: '#...#|#...#|#...#|#...#|#...#|.#.#.|..#..',
  W: '#...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#',
  X: '#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#',
  Y: '#...#|#...#|.#.#.|..#..|..#..|..#..|..#..',
  Z: '#####|....#|...#.|..#..|.#...|#....|#####',
  '0': '.###.|#...#|#..##|#.#.#|##..#|#...#|.###.',
  '1': '..#..|.##..|..#..|..#..|..#..|..#..|.###.',
  '2': '.###.|#...#|....#|...#.|..#..|.#...|#####',
  '3': '####.|....#|....#|.###.|....#|....#|####.',
  '4': '...#.|..##.|.#.#.|#..#.|#####|...#.|...#.',
  '5': '#####|#....|####.|....#|....#|#...#|.###.',
  '6': '.###.|#....|#....|####.|#...#|#...#|.###.',
  '7': '#####|....#|...#.|..#..|.#...|.#...|.#...',
  '8': '.###.|#...#|#...#|.###.|#...#|#...#|.###.',
  '9': '.###.|#...#|#...#|.####|....#|....#|.###.',
  ' ': '..|..|..|..|..|..|..',
  '.': '.|.|.|.|.|.|#',
  ',': '..|..|..|..|..|.#|#.',
  ':': '.|.|#|.|.|#|.',
  '!': '#|#|#|#|#|.|#',
  '¡': '#|.|#|#|#|#|#',
  '?': '.###.|#...#|....#|...#.|..#..|.....|..#..',
  '¿': '..#..|.....|..#..|.#...|#....|#...#|.###.',
  '-': '...|...|...|###|...|...|...',
  '+': '.....|..#..|..#..|#####|..#..|..#..|.....',
  '−': '.....|.....|.....|#####|.....|.....|.....',
  '%': '##..#|##..#|...#.|..#..|.#...|#..##|#..##',
  '/': '....#|....#|...#.|..#..|.#...|#....|#....',
  "'": '#|#|.|.|.|.|.',
  '·': '.|.|.|#|.|.|.',
  _: '.....|.....|.....|.....|.....|.....|#####',
  '&': '.##..|#..#.|#.#..|.#...|#.#.#|#..#.|.##.#',
};
/** Marks drawn in the two rows above a letter. */
const MARKS: Record<string, [string, string]> = {
  acute: ['...#.', '..#..'],
  grave: ['.#...', '..#..'],
  tilde: ['.##.#', '#..#.'],
  dots: ['.#.#.', '.....'],
  circ: ['..#..', '.#.#.'],
  cedilla: ['..#..', '.#...'],
};
const COMBINING: Record<string, keyof typeof MARKS> = {
  '\u0301': 'acute',
  '\u0300': 'grave',
  '\u0303': 'tilde',
  '\u0308': 'dots',
  '\u0302': 'circ',
};

const glyph = (ch: string): { rows: string[]; mark?: [string, string] } | null => {
  const [base = '', comb] = [...ch.normalize('NFD')];
  const rows = G[/^\s$/.test(base) ? ' ' : base]?.split('|');
  if (!rows) return null;
  const m = comb && COMBINING[comb] ? MARKS[COMBINING[comb]!] : undefined;
  return { rows, ...(m ? { mark: m } : {}) };
};

const upper = (s: string): string => s.toLocaleUpperCase('es-ES').replace(/[’‘]/g, "'");
/** Whether the lettering has every character of the text; if not, it is written in the lettering of the site. */
export const hasPx = (s: string): boolean => [...upper(s)].every((c) => glyph(c) !== null);

/** The cells of one line: nine rows, the first two for marks. */
function line(text: string): string[] {
  const rows = Array.from({ length: 9 }, () => '');
  [...upper(text)].forEach((ch, i) => {
    const g = glyph(ch) ?? glyph('?')!;
    const w = g.rows[0]!.length;
    const gap = i ? '.' : '';
    for (let y = 0; y < 9; y++)
      rows[y] += gap + (y < 2 ? (g.mark ? g.mark[y]!.slice(0, w).padEnd(w, '.') : '.'.repeat(w)) : g.rows[y - 2]!);
  });
  return rows.map((r) => r.replace(/\./g, ' '));
}

export interface PxOptions {
  cls?: string;
  align?: 'start' | 'center';
  /** Keeps the two rows of the marks even with none to draw. */ tall?: boolean;
}

/**
 * Display words and figures in pixel lettering, with a drop shadow of one cell. It is a picture: the text it says goes beside it
 * for readers. A line that the lettering cannot write is set as text.
 */
export function px(text: string | string[], o: PxOptions = {}): string {
  const lines = (Array.isArray(text) ? text : [text]).filter(Boolean);
  if (!lines.every(hasPx)) return `<span class="ar-pxt ${o.cls ?? ''}">${lines.map(esc).join('<br>')}</span>`;
  const drawn = lines.map(line);
  const marks = o.tall || drawn.some((d) => d.slice(0, 2).some((r) => r.includes('#')));
  const top = marks ? 0 : 2;
  const w = Math.max(...drawn.map((d) => d[0]!.length)) + 1;
  const step = 9 - top + 2;
  const paths = drawn
    .map((d, i) => {
      const rows = d.slice(top).map((r) => r.replace(/ /g, '.'));
      const x = o.align === 'center' ? Math.floor((w - 1 - rows[0]!.length) / 2) : 0;
      const p = runs(rows, (c) => c === '#').get('#') ?? '';
      return `<g transform="translate(${x} ${i * step})"><path class="sh" transform="translate(1 1)" d="${p}"/><path class="fc" d="${p}"/></g>`;
    })
    .join('');
  const h = lines.length * step - 1;
  return `<span class="sr">${esc(lines.join(' '))}</span><svg class="ar-px ${o.cls ?? ''}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" style="--w:${w};--h:${h}" aria-hidden="true">${paths}</svg>`;
}
