import type { StoreStep } from './store.types';

/** A failure of the store. It never carries what the other side answered. */
export class StoreError extends Error {
  constructor(
    what: string,
    readonly step: StoreStep,
  ) {
    super(`settings store: ${what}`);
    this.name = 'StoreError';
  }
}
