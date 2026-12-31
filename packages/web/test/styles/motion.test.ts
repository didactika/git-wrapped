import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('movimiento reducido', () => {
  it('leaves no waits either: a card with a staggered entrance is in view from the first moment', () => {
    const css = readFileSync(new URL('../../src/app.css', import.meta.url), 'utf8');
    const rule = /@media \(prefers-reduced-motion:reduce\)\{\*,\*::before,\*::after\{([^}]*)\}/.exec(css)?.[1] ?? '';
    for (const property of ['animation-delay:0s', 'transition-delay:0s']) expect(rule).toContain(`${property}!important`);
  });
});
