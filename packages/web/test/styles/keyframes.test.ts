import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// Keyframes are global: with the same name in two style sheets, the one loaded last changes the other's animation.
const src = join(__dirname, '../../src');
const sheets = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sheets(join(dir, e.name)) : e.name.endsWith('.css') ? [join(dir, e.name)] : [],
  );

describe('keyframes', () => {
  it('every name is defined once', () => {
    const where = new Map<string, string[]>();
    for (const file of sheets(src))
      for (const m of readFileSync(file, 'utf8').matchAll(/@keyframes\s+([\w-]+)/g)) {
        where.set(m[1] as string, [...(where.get(m[1] as string) ?? []), relative(src, file)]);
      }
    expect(where.size).toBeGreaterThan(20);
    expect([...where].filter(([, files]) => files.length > 1)).toEqual([]);
  });
});
