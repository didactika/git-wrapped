import { describe, expect, it } from 'vitest';
import { sheet } from './sheet';

describe('movimiento reducido', () => {
  it('leaves no waits either: a card with a staggered entrance is in view from the first moment', () => {
    const rule =
      /@media \(prefers-reduced-motion:reduce\)\{\*,\*::before,\*::after\{([^}]*)\}/.exec(sheet())?.[1] ?? '';
    for (const property of ['animation-delay:0s', 'transition-delay:0s'])
      expect(rule).toContain(`${property}!important`);
  });
});
