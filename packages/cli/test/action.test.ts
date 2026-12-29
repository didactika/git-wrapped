import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('GitHub Action', () => {
  it('does not build an encrypted instance without a master key: every link would change on every run', () => {
    const action = readFileSync(new URL('../../../action.yml', import.meta.url), 'utf8');
    expect(action.split('\n').find((l) => l.includes('args=(build'))).toContain('--require-master-key');
  });
});
