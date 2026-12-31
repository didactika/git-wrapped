/**
 * The outline of each badge shape, defined once as points of a 100 × 100 box: it becomes the path that is painted and the
 * polygon that cuts an own image to the same form.
 */
import type { BadgeShape, RuleColor } from '@git-wrapped/core';

type Point = [number, number];
const r2 = (v: number) => Math.round(v * 100) / 100;
/** Points around a centre, from the top, with a radius for each step. */
const around = (n: number, radius: (i: number) => number, cx = 50, cy = 50): Point[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * Math.PI - Math.PI / 2;
    return [cx + radius(i) * Math.cos(a), cy + radius(i) * Math.sin(a)];
  });
/** A square with rounded corners. */
const rounded = (inset: number, r: number): Point[] =>
  (
    [
      [100 - inset - r, inset + r, -90],
      [100 - inset - r, 100 - inset - r, 0],
      [inset + r, 100 - inset - r, 90],
      [inset + r, inset + r, 180],
    ] as const
  ).flatMap(([x, y, from]) =>
    Array.from({ length: 6 }, (_, i): Point => {
      const a = ((from + i * 18) * Math.PI) / 180;
      return [x + r * Math.cos(a), y + r * Math.sin(a)];
    }),
  );

/** The disc of the medal, above its ribbon. */
const DISC = { cy: 40, r: 38 };

export const SHAPE_POINTS: Record<BadgeShape, Point[]> = {
  hexagon: around(6, () => 50),
  shield: [
    [50, 2],
    [66, 9],
    [92, 13],
    [92, 46],
    [89, 61],
    [82, 74],
    [70, 86],
    [50, 98],
    [30, 86],
    [18, 74],
    [11, 61],
    [8, 46],
    [8, 13],
    [34, 9],
  ],
  circle: around(48, () => 48),
  medal: around(48, () => DISC.r, 50, DISC.cy),
  rosette: around(96, (i) => 44 + 5 * Math.abs(Math.cos((i / 96) * Math.PI * 16))),
  diamond: [
    [50, 0],
    [55, 3],
    [97, 45],
    [100, 50],
    [97, 55],
    [55, 97],
    [50, 100],
    [45, 97],
    [3, 55],
    [0, 50],
    [3, 45],
    [45, 3],
  ],
  star: around(10, (i) => (i % 2 ? 33 : 54), 50, 53),
  patch: rounded(4, 22),
};

/** The two tails of the medal, under its disc. */
export const RIBBON: Point[][] = [
  [
    [26, 62],
    [50, 70],
    [38, 99],
    [31, 89],
    [18, 91],
  ],
  [
    [74, 62],
    [50, 70],
    [62, 99],
    [69, 89],
    [82, 91],
  ],
];

const scaled = (points: Point[], k: number, cy: number): Point[] =>
  points.map(([x, y]) => [50 + (x - 50) * k, cy + (y - cy) * k]);
export const pathOf = (points: Point[]): string => `M${points.map(([x, y]) => `${r2(x)} ${r2(y)}`).join('L')}Z`;

/** The inner line of a shape (the rim of a medal, the stitching of a patch) and, a little inside it, where an image is cut. */
export const shapeCentre = (shape: BadgeShape): number => (shape === 'medal' ? DISC.cy : shape === 'star' ? 53 : 50);
export const rimOf = (shape: BadgeShape): Point[] =>
  scaled(SHAPE_POINTS[shape], shape === 'star' ? 0.8 : 0.84, shapeCentre(shape));
export const clipOf = (shape: BadgeShape): string =>
  `polygon(${rimOf(shape)
    .map(([x, y]) => `${r2(x)}% ${r2(y)}%`)
    .join(',')})`;

/**
 * Each colour of the palette and what is legible on it (at least 4.5 : 1). They are fixed values, not the variables of a design,
 * so that the contrast holds in all of them.
 */
export const TINTS: Record<RuleColor, { fill: string; ink: string }> = {
  blue: { fill: '#2E3BFF', ink: '#FFFFFF' },
  violet: { fill: '#6A3DF0', ink: '#FFFFFF' },
  orange: { fill: '#FF5B1F', ink: '#10121C' },
  mint: { fill: '#2FE0B0', ink: '#10121C' },
  pink: { fill: '#FF9AD5', ink: '#10121C' },
  lemon: { fill: '#F2E63D', ink: '#10121C' },
  cyan: { fill: '#19B5D8', ink: '#10121C' },
};
