/** Problems fail the run; notes only say what deserves a look. */
export const problems: string[] = [];
export const notes: string[] = [];
export const fail = (cfg: string, msg: string): void => {
  problems.push(`[${cfg}] ${msg}`);
  console.log(`  FAIL ${msg}`);
};
export const note = (cfg: string, msg: string): void => {
  notes.push(`[${cfg}] ${msg}`);
  console.log(`  note ${msg}`);
};
