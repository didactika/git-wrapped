import { existsSync } from 'node:fs';
import type { PersonActivity, PersonRef } from '@git-wrapped/module-api';
import { readLimited, resolveInside } from '../site/harden';
import type { CompiledModules, Period, Log } from './modules.types';

/** Maximum size of the data of one module for one person, in bytes of JSON. */
export const MAX_PERSON_BYTES = 64 * 1024;
const DEFAULT_INPUT_BYTES = 4 * 1024 * 1024;

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * Reads the files that a module declared once and runs its provider once for each period. Returns the data by period, person
 * and module: what a provider returns for a period belongs to that period only.
 */
export function runProviders(
  c: CompiledModules,
  o: {
    cwd: string;
    baseDir: string;
    people: PersonRef[];
    periods: Period[];
    log: Log;
    activity?: ReadonlyMap<string, Record<string, PersonActivity>>;
  },
): Map<string, Map<string, Record<string, unknown>>> {
  const out = new Map<string, Map<string, Record<string, unknown>>>(o.periods.map((p) => [p.label, new Map()]));
  const known = new Set(o.people.map((p) => p.id));
  c.modules.forEach((m, index) => {
    const data = m.def.data as
      | {
          inputs?: Record<string, { path: string; option?: string; optional?: boolean; maxBytes?: number }>;
          provide?: unknown;
        }
      | undefined;
    if (!data?.provide) return;
    const inputs: Record<string, string | null> = {};
    for (const [name, spec] of Object.entries(data.inputs ?? {})) {
      const chosen =
        spec.option && typeof m.ref.options[spec.option] === 'string'
          ? (m.ref.options[spec.option] as string)
          : spec.path;
      const full = resolveInside(o.cwd, chosen, [o.cwd, o.baseDir], `The file “${name}” of the module ${m.id}`);
      if (!existsSync(full)) {
        if (!spec.optional) throw new Error(`The module “${m.id}” is missing the file ${chosen}.`);
        o.log(`warning: the module “${m.id}” does not find ${chosen}; its data are left out`);
        inputs[name] = null;
        continue;
      }
      inputs[name] = readLimited(full, spec.maxBytes ?? DEFAULT_INPUT_BYTES, `The file ${chosen}`);
    }
    // The same notice for every period is written once.
    const said = new Set<string>();
    const say = (line: string) => {
      if (!said.has(line)) {
        said.add(line);
        o.log(line);
      }
    };
    for (const period of o.periods) {
      let res: unknown;
      try {
        res = c.provide(index, {
          inputs,
          options: m.ref.options,
          people: o.people,
          period,
          activity: o.activity?.get(period.label) ?? {},
        });
      } catch (e) {
        throw new Error(`The module “${m.id}” failed while preparing the data: ${(e as Error).message}`);
      }
      if (!isRecord(res) || !isRecord(res.data))
        throw new Error(`The module “${m.id}” must return { data: { <person id>: ... } }.`);
      for (const w of Array.isArray(res.warnings) ? res.warnings : [])
        if (typeof w === 'string') say(`warning: module “${m.id}”: ${w.slice(0, 300)}`);
      let n = 0;
      let unknown = 0;
      for (const [pid, value] of Object.entries(res.data)) {
        if (value === null || value === undefined) continue;
        if (!known.has(pid)) {
          unknown++;
          continue;
        }
        const bytes = Buffer.byteLength(JSON.stringify(value));
        if (bytes > MAX_PERSON_BYTES)
          throw new Error(
            `The data of the module “${m.id}” for “${pid}” take ${bytes} bytes; the maximum is ${MAX_PERSON_BYTES}.`,
          );
        const byPerson = out.get(period.label)!;
        const cur = byPerson.get(pid) ?? {};
        cur[m.id] = value;
        byPerson.set(pid, cur);
        n++;
      }
      if (unknown)
        say(`warning: the module “${m.id}” includes ${unknown} identifiers that are not people of this instance`);
      o.log(`module “${m.id}”: data for ${n} people in ${period.label}`);
    }
  });
  return out;
}

/** Data of the demonstration person, for the modules that offer it. */
export function demoData(c: CompiledModules, id: string, year: number): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  c.modules.forEach((m, index) => {
    if (!(m.def.data as { demo?: unknown } | undefined)?.demo) return;
    const v = c.demo(index, id, year);
    if (v !== null && v !== undefined) {
      if (Buffer.byteLength(JSON.stringify(v)) > MAX_PERSON_BYTES)
        throw new Error(`The demonstration data of the module “${m.id}” are too large.`);
      out[m.id] = v;
    }
  });
  return out;
}
