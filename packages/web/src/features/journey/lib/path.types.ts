/** SVG paths of the charts: straight or smooth (monotone) lines, areas, bands and the stack of a streamgraph. Pure functions. */
export type Pt = readonly [number, number];

export type Curve = 'linear' | 'monotone';

export type StackOffset = 'zero' | 'expand' | 'silhouette';
