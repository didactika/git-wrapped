/** The drawings of the vinyl design that do not depend on data, and the geometry of those that do. */

/** The striped bend of a seventies sleeve: the background of every screen, in one corner. */
export const bands = (): string =>
  `<svg class="vn-bend" viewBox="0 0 100 100" aria-hidden="true">${[96, 76, 56, 36].map((r, i) => `<circle class="b${i}" cx="0" cy="100" r="${r}"/>`).join('')}</svg>`;

const f = (v: number): string => v.toFixed(1);
/** A point at `deg` degrees (0 at the top, clockwise) and distance `r` from a centre. */
export const polar = (cx: number, cy: number, r: number, deg: number): [number, number] => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
};
export const arc = (cx: number, cy: number, r: number, from: number, to: number): string => {
  const [x1, y1] = polar(cx, cy, r, from);
  const [x2, y2] = polar(cx, cy, r, to);
  return `M${f(x1)} ${f(y1)}A${f(r)} ${f(r)} 0 ${to - from > 180 ? 1 : 0} 1 ${f(x2)} ${f(y2)}`;
};

/** The art of the sleeve of the opening: bands that bend round one corner, and a sun over them. */
export const sleeveArt = (): string =>
  `<svg class="vn-art" viewBox="0 0 100 100" aria-hidden="true"><rect class="paper" width="100" height="100"/><circle class="sun" cx="74" cy="66" r="13"/>${[
    [70, 'a'],
    [59, 'b'],
    [48, 'c'],
    [37, 'd'],
    [26, 'paper'],
  ]
    .map(([r, c]) => `<circle class="${c as string}" cx="0" cy="100" r="${r as number}"/>`)
    .join('')}</svg>`;

/** The black disc that peeks out of the sleeve. */
export const disc = (cls = ''): string =>
  `<svg class="vn-disc ${cls}" viewBox="0 0 100 100" aria-hidden="true"><circle class="wax" cx="50" cy="50" r="49"/>${[44, 39, 34, 29, 24].map((r) => `<circle class="cut" cx="50" cy="50" r="${r}"/>`).join('')}` +
  `<path class="gloss" d="${arc(50, 50, 41, 25, 75)} ${arc(50, 50, 41, 205, 255)}"/>` +
  `<circle class="label" cx="50" cy="50" r="17"/><path class="half" d="M33 50a17 17 0 0 0 34 0z"/>` +
  `<circle class="hole" cx="50" cy="50" r="2.4"/></svg>`;

/** A reel of open tape: hub with three windows; `fill` (0 to 1) is how much tape is wound on it. */
export const reel = (fill: number, cls = ''): string =>
  `<svg class="vn-reel ${cls}" viewBox="0 0 100 100" aria-hidden="true"><circle class="flange" cx="50" cy="50" r="48"/><circle class="tape" cx="50" cy="50" r="${f(20 + 24 * fill)}"/><g class="spin"><circle class="hub" cx="50" cy="50" r="20"/>${[
    0, 120, 240,
  ]
    .map((a) => {
      const [x, y] = polar(50, 50, 11, a);
      return `<circle class="gap" cx="${f(x)}" cy="${f(y)}" r="5"/>`;
    })
    .join('')}<circle class="gap" cx="50" cy="50" r="3"/></g></svg>`;

/** The outline of a guitar pick. */
export const pick = `<svg class="vn-pick" viewBox="0 0 40 44" aria-hidden="true"><path d="M20 43C13 34 2 22 2 13C2 4 10 1 20 1S38 4 38 13C38 22 27 34 20 43Z"/></svg>`;

/** Half of a bend of bands from a bottom corner (`cx` 0 or 100), of radius `k` of the leaf: the two leaves make a rainbow. */
export const rainbow = (cx: number, k: number): string =>
  `<svg class="vn-rainbow" viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(${cx} 100)"><g class="vn-rise">${[1, 0.8, 0.6, 0.4, 0.2].map((r, i) => `<circle class="r${i}" r="${f(96 * k * r)}"/>`).join('')}</g></g></svg>`;
