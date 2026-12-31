import type { Counts, Model } from '../model/schema';

/** Writer of an engine. `write` leaves in the database exactly the model for its instance. */
export interface Writer {
  write(model: Model): Promise<Counts>;
  close(): Promise<void>;
}

export const BATCH = 1000;

export function batches<T>(list: T[], size = BATCH): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** Applies the missing migrations, recording each one. A database written by a later version is not touched. */
export async function migrate(current: number, steps: (() => Promise<void>)[], record: (version: number) => Promise<void>): Promise<void> {
  if (current > steps.length) throw new Error(`The database has schema ${current}, later than the one this version knows (${steps.length}). Update git-wrapped.`);
  for (let v = current; v < steps.length; v++) {
    await steps[v]!();
    await record(v + 1);
  }
}

export const notOurs = (what: string): Error => new Error(`The database already has ${what} and there is no record that git-wrapped created them. Use a database of its own for the export.`);
