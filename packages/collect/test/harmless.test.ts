import { describe, expect, it } from 'vitest';
import { attempt } from '../src/shared/common';
import type { Notice } from '../src/shared/common.types';
import { HttpError } from '../src/shared/http';

describe('notices that leave no figure out', () => {
  it('are those of an empty repository (409) and a disabled feature (410), not those of a refused read', async () => {
    const got: Notice[] = [];
    for (const status of [409, 410, 403, 404]) {
      await attempt(
        { source: 's', step: 'commits', warn: (n) => got.push(n) },
        async () => {
          throw new HttpError(status, 'https://x.example', 'no');
        },
        [],
        [403, 404, 409, 410],
      );
    }
    expect(got.map((n) => !!n.harmless)).toEqual([true, true, false, false]);
  });
});
