import { describe, expect, it } from 'vitest';
import { FUNCTION_MARK } from '@git-wrapped/module-api';
import { open } from '../../src/modules/sandbox';

describe('open', () => {
  it('copies the declarations, with each function replaced by the mark', () => {
    const { defs } = open([
      String.raw`globalThis.__gwMark = 'taken'; globalThis.__gitWrappedModules = [{ run: () => 1, text: '</script><\u2028\u2029>' }];`,
    ]);
    expect(defs).toEqual([{ run: FUNCTION_MARK, text: '</script><\u2028\u2029>' }]);
  });
});
