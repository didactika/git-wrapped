import type { Counts, Model } from '../schema';

/** Escritor de un motor. `write` deja en la base de datos exactamente el modelo para su instancia. */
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

/** Aplica las migraciones que faltan, anotando cada una. Una base escrita por una versión posterior no se toca. */
export async function migrate(current: number, steps: (() => Promise<void>)[], record: (version: number) => Promise<void>): Promise<void> {
  if (current > steps.length) throw new Error(`La base de datos tiene el esquema ${current}, posterior al que conoce esta versión (${steps.length}). Actualice git-wrapped.`);
  for (let v = current; v < steps.length; v++) {
    await steps[v]!();
    await record(v + 1);
  }
}

export const notOurs = (what: string): Error => new Error(`La base de datos ya tiene ${what} y no consta que los haya creado git-wrapped. Usa una base de datos propia para la exportación.`);
