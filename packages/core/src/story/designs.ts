/**
 * Which design the Wrapped of each year of an instance wears. Everybody in the instance sees the same one. The choice is what
 * `years.designs` says, else what was recorded when the year was first built, else a deal from the seed of the instance: the
 * designs not handed out yet come first and none of the last three comes back at once.
 */
import '../shared/zodcfg';
import { z } from 'zod';

/** What the deal needs to know about a design. `since`: the first year that may be dealt it. */
export const DesignRefSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]{0,39}$/),
  since: z.number().int().min(0),
  palettes: z.number().int().min(1),
});
export type DesignRef = z.infer<typeof DesignRefSchema>;

export const DesignChoiceSchema = z.object({ id: DesignRefSchema.shape.id, palette: z.number().int().min(0).max(99) });
export type DesignChoice = z.infer<typeof DesignChoiceSchema>;

/** The design the site has had from the start, and the year that always wears it unless somebody says otherwise. */
export const FIRST_DESIGN = 'classic';
export const FIRST_YEAR = 2026;
export const BUILT_IN_DESIGNS: DesignRef[] = [{ id: FIRST_DESIGN, since: 0, palettes: 3 }];

const hash = (s: string): number => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  return (h ^ (h >>> 12)) >>> 0;
};

/** What `years.designs` may say of a year: a design, or a design with its palette. */
export const DesignSettingSchema = z.union([DesignRefSchema.shape.id, DesignChoiceSchema]);
export type DesignSetting = z.infer<typeof DesignSettingSchema>;

/**
 * The designs that ship together, but the first one, in the order of the seed. The years after 2026 take them from the front
 * and the earlier ones from the back, so no design comes twice among neighbouring years on either side of 2026.
 */
const shuffled = (catalogue: readonly DesignRef[], seed: string): DesignRef[] =>
  catalogue
    .filter((d) => !d.since && d.id !== FIRST_DESIGN)
    .sort((a, b) => hash(`${seed}:${a.id}`) - hash(`${seed}:${b.id}`) || (a.id < b.id ? -1 : 1));

/**
 * The design of a year. 2026 wears the first one; then each side of it takes its share of the shuffle, and once that is used
 * up the least worn design that is not one of the last three of that side. The answer for a year never depends on which other
 * years are being built. `recorded` wins and counts as handed out.
 */
export function dealDesign(
  year: number,
  catalogue: readonly DesignRef[],
  seed: string,
  recorded: Readonly<Record<string, DesignChoice>> = {},
): DesignChoice {
  const step = year >= FIRST_YEAR ? 1 : -1;
  const bag = shuffled(catalogue, seed);
  const elsewhere = (id: string, y: number) =>
    Object.entries(recorded).some(([k, c]) => Number(k) !== y && c.id === id);
  const planned = (y: number): string | undefined => {
    const k = y - FIRST_YEAR;
    return k > 0 ? bag[k - 1]?.id : bag[bag.length + k]?.id;
  };
  const past: DesignChoice[] = [];
  for (let y = FIRST_YEAR; ; y += step) {
    let choice = recorded[String(y)];
    if (!choice) {
      const uses = (id: string) => past.filter((c) => c.id === id).length;
      let id: string | undefined = y === FIRST_YEAR ? FIRST_DESIGN : planned(y);
      if (id !== undefined && y !== FIRST_YEAR && elsewhere(id, y)) {
        // Somebody gave it to another year: this one takes what that year would have had, when that is still free.
        const other = Number(Object.entries(recorded).find(([, c]) => c.id === id)![0]);
        const swap = planned(other);
        if (swap && !elsewhere(swap, y)) id = swap;
      }
      if (id === undefined) {
        const open = catalogue.filter((d) => d.since <= y || !d.since).sort((a, b) => (a.id < b.id ? -1 : 1));
        const recent = new Set(past.slice(Math.max(0, past.length - Math.min(3, open.length - 1))).map((c) => c.id));
        const fresh = open.filter((d) => !recent.has(d.id));
        const pool = fresh.length ? fresh : open;
        const least = Math.min(...pool.map((d) => uses(d.id)));
        const tied = pool.filter((d) => uses(d.id) === least);
        id = tied[hash(`${seed}:${y}`) % tied.length]?.id ?? FIRST_DESIGN;
      }
      choice = { id, palette: uses(id) % (catalogue.find((d) => d.id === id)?.palettes ?? 1) };
    }
    if (y === year) return choice;
    past.push(choice);
  }
}

export interface DesignSources {
  catalogue: readonly DesignRef[];
  seed: string;
  configured?: Readonly<Record<string, DesignSetting>>;
  recorded?: Readonly<Record<string, DesignChoice>>;
}

/** The design of each of those years, keyed by year. */
export function designsFor(years: Iterable<number>, o: DesignSources): Record<string, DesignChoice> {
  const fixed: Record<string, DesignChoice> = { ...o.recorded };
  for (const [year, setting] of Object.entries(o.configured ?? {})) {
    if (typeof setting !== 'string') {
      fixed[year] = setting;
      continue;
    }
    if (fixed[year]?.id === setting) continue;
    // A design named without its palette keeps the one it would be dealt with.
    const dealt = dealDesign(Number(year), o.catalogue, o.seed, o.recorded);
    fixed[year] = dealt.id === setting ? dealt : { id: setting, palette: 0 };
  }
  return Object.fromEntries(
    [...new Set(years)].sort((a, b) => a - b).map((y) => [String(y), dealDesign(y, o.catalogue, o.seed, fixed)]),
  );
}
