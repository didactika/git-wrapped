import { describe, expect, it } from 'vitest';
import { FUNCTION_MARK } from '@git-wrapped/module-api';
import { open } from '../../src/modules/sandbox';

describe('open', () => {
  it('copies the declarations, with each function replaced by the mark', () => {
    const text = '</script><\u2028\u2029>';
    const { defs } = open([
      `globalThis.__gwMark = 'taken'; globalThis.__gitWrappedModules = [{ run: () => 1, text: ${JSON.stringify(text)} }];`,
    ]);
    expect(defs).toEqual([{ run: FUNCTION_MARK, text }]);
  });
});
