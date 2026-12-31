/** A step pattern: one character per sixteenth. '.' and ' ' are rests. */
export function parsePattern(p: string, steps: number): string {
  if (p.length === steps) return p;
  // A shorter pattern repeats, a longer one is cut: an authoring slip never breaks the bar.
  return Array.from({ length: steps }, (_, i) => p[i % Math.max(1, p.length)] ?? '.').join('');
}
/** Velocity of a drum character: X accent, x normal, o ghost. */
export const charVel = (ch: string | undefined): number => (ch === 'X' ? 1 : ch === 'x' ? 0.72 : ch === 'o' ? 0.34 : 0);
