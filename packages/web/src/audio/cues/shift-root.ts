/** Moves a tonic to the pitch class of the archetype's, within a fifth of where it was, so each screen keeps its register. */
export function shiftRoot(root: number, target: number): number {
  const pc = ((target % 12) + 12) % 12;
  let r = root - (((root % 12) + 12) % 12) + pc;
  while (r - root > 6) r -= 12;
  while (root - r > 6) r += 12;
  return r;
}
