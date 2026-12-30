/**
 * Which design the Wrapped of each year of an instance wears. Everybody in the instance sees the same one. The choice is what
 * `years.designs` says, else what was recorded when the year was first built, else a deal from the seed of the instance: the
 * designs not handed out yet come first and none of the last three comes back at once.
 */
import './zodcfg';
import { z } from 'zod';

/** What the deal needs to know about a design. `since`: the first year that may be dealt it. */
export const DesignRefSchema = z.object({ id: z.string().regex(/^[a-z][a-z0-9-]{0,39}$/), since: z.number().int().min(0), palettes: z.number().int().min(1) });
export type DesignRef = z.infer<typeof DesignRefSchema>;

export const DesignChoiceSchema = z.object({ id: DesignRefSchema.shape.id, palette: z.number().int().min(0).max(99) });
export type DesignChoice = z.infer<typeof DesignChoiceSchema>;

/** The design the site has had from the start, and the year that always wears it unless somebody says otherwise. */
export const FIRST_DESIGN = 'classic';
export const FIRST_YEAR = 2026;
export const BUILT_IN_DESIGNS: DesignRef[] = [{ id: FIRST_DESIGN, since: 0, palettes: 3 }];

const hash = (s: string): number => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); return (h ^ (h >>> 12)) >>> 0; };

/**
 * The design of a year. The years are dealt in one fixed order (2026 and the following ones; earlier ones go back from 2026),
 * so the answer for a year never depends on which other years are being built. `recorded` wins and counts as handed out.
 */
export function dealDesign(year: number, catalogue: readonly DesignRef[], seed: string, recorded: Readonly<Record<string, DesignChoice>> = {}): DesignChoice {
  const step = year >= FIRST_YEAR ? 1 : -1;
  const past: DesignChoice[] = [];
  for (let y = FIRST_YEAR; ; y += step) {
    let choice = recorded[String(y)];
    if (!choice) {
      const open = [...catalogue].filter((d) => d.since <= y || !d.since).sort((a, b) => (a.id < b.id ? -1 : 1));
      const uses = (id: string) => past.filter((c) => c.id === id).length;
      let id = FIRST_DESIGN;
      if (y !== FIRST_YEAR && open.length) {
        const recent = new Set(past.slice(-Math.min(3, open.length - 1) || past.length).map((c) => c.id));
        const fresh = open.filter((d) => !recent.has(d.id));
        const pool = fresh.length ? fresh : open;
        const least = Math.min(...pool.map((d) => uses(d.id)));
        const bag = pool.filter((d) => uses(d.id) === least);
        id = bag[hash(`${seed}:${y}`) % bag.length]!.id;
      }
      choice = { id, palette: uses(id) % (catalogue.find((d) => d.id === id)?.palettes ?? 1) };
    }
    if (y === year) return choice;
    past.push(choice);
  }
}

export interface DesignSources { catalogue: readonly DesignRef[]; seed: string; configured?: Readonly<Record<string, string>>; recorded?: Readonly<Record<string, DesignChoice>> }

/** The design of each of those years, keyed by year. A configured one takes the first palette unless the record names it too. */
export function designsFor(years: Iterable<number>, o: DesignSources): Record<string, DesignChoice> {
  const fixed: Record<string, DesignChoice> = { ...o.recorded };
  for (const [year, id] of Object.entries(o.configured ?? {})) {
    if (fixed[year]?.id === id) continue;
    // Naming the design a year would be dealt anyway keeps its palette.
    const dealt = dealDesign(Number(year), o.catalogue, o.seed, o.recorded);
    fixed[year] = dealt.id === id ? dealt : { id, palette: 0 };
  }
  return Object.fromEntries([...new Set(years)].sort((a, b) => a - b).map((y) => [String(y), dealDesign(y, o.catalogue, o.seed, fixed)]));
}
