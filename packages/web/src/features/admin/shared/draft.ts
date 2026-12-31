import { useLayoutEffect } from 'preact/hooks';
import type { Op } from '@git-wrapped/core';
import { saveDraft } from './ops';

/**
 * Keeps the changes not yet saved, on their way or waiting, so that they outlive a reload. They are written as soon as the page
 * shows them, not after it is painted: a reload in between would undo the last change.
 */
export function useDraft(
  store: Parameters<typeof saveDraft>[0],
  key: string,
  inflight: readonly Op[],
  pending: readonly Op[],
): void {
  useLayoutEffect(() => {
    saveDraft(store, key, [...inflight, ...pending]);
  }, [pending, inflight]);
}
