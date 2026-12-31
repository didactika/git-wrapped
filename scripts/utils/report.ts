/** Problems found, printed as they appear: `bad(where, what)`. */
export function problemList(mark: string): { problems: string[]; bad: (where: string, what: string) => void } {
  const problems: string[] = [];
  const bad = (where: string, what: string): void => {
    problems.push(`${where}: ${what}`);
    console.log(`  ${mark} ${where}: ${what}`);
  };
  return { problems, bad };
}

/** A list of checks, each printed whether it passes or not: `ok(condition, message)`. */
export function checkList(): { failures: string[]; ok: (condition: unknown, message: string) => void } {
  const failures: string[] = [];
  const ok = (condition: unknown, message: string): void => {
    console.log(`${condition ? 'ok   ' : 'FAIL '} ${message}`);
    if (!condition) failures.push(message);
  };
  return { failures, ok };
}
