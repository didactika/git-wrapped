/** Numeric identifier as the provider gives it. */
export const numericId = (v: unknown): string | undefined => (typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? String(v) : undefined);
