/** A comma-separated option of the environment, without spaces or empty items. */
export const envList = (name: string, fallback: string): string[] =>
  (process.env[name] ?? fallback)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

/** A comma-separated option of the environment, as written; an empty value takes the fallback. */
export const envSplit = (name: string, fallback: string): string[] => (process.env[name] || fallback).split(',');
