/**
 * The sound of a design: data that orchestrates the piece of every screen again for the world the design draws. The cue of the
 * screen keeps what it means (its progression, how its lines come in one by one, its dynamics and its sections) and the design
 * gives it instruments, rhythm, meter, tempo, mode, space and hits. A design without a score plays the cues as they are.
 * The data of each score travels in the chunk of its design (`story/designs/<id>/music.ts`).
 */
export type * from './design.types';
export type { LineName } from './line-names';
export { applyScore } from './apply';
export { LINES } from './line-names';
