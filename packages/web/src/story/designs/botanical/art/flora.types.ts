/** What the drawings of the plants are made of. */
export type Rand = () => number;
export type Pt = [number, number];
/** A cubic curve: a stem, a root, a vein. */
export type Curve = [Pt, Pt, Pt, Pt];
export type Kind = 'lance' | 'ovate' | 'round' | 'serrate' | 'oak' | 'heart';
