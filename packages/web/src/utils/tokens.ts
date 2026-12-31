/* What the fields that hold a list do with a typed or pasted text. */

/** Commas and line breaks separate values; spaces too, except in fields whose values may have them. */
export const tokenBreak = (spaces: boolean): RegExp => (spaces ? /[\s,]+/ : /[,\r\n\t]+/);

/**
 * Adds to `values` the ones `raw` holds, leaving out blanks and repeated ones. What `validate` refuses is not added: it comes
 * back in `rejected`, with the reason of the first one, so that it can be corrected.
 */
export function addTokens(
  raw: string,
  values: readonly string[],
  spaces = true,
  validate?: (v: string) => string | null,
): { values: string[]; rejected: string[]; reason: string | null } {
  const out = [...values];
  const rejected: string[] = [];
  let reason: string | null = null;
  for (const token of raw
    .split(tokenBreak(spaces))
    .map((x) => x.trim())
    .filter(Boolean)) {
    if (out.includes(token) || rejected.includes(token)) continue;
    const why = validate?.(token) ?? null;
    if (why) {
      rejected.push(token);
      reason ??= why;
    } else out.push(token);
  }
  return { values: out, rejected, reason };
}
