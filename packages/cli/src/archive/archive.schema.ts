import { z } from 'zod';
import { DesignChoiceSchema, isSafeId, type WrappedBundle } from '@git-wrapped/core';
import type { SummaryRow } from './summary.types';

export const ARCHIVE_SCHEMA = 1;
export const MAX_ENTRY_BYTES = 4 * 1024 * 1024;
export const MAX_INDEX_BYTES = 8 * 1024 * 1024;
export const INDEX_NAME = 'archive-index';

export interface Kept {
  bundle: WrappedBundle;
  row: SummaryRow;
}

const account = z.object({ platform: z.string(), login: z.string(), host: z.string().optional() });
const count = z.number().int().min(0);
export const EntrySchema = z.object({
  schema: z.literal(ARCHIVE_SCHEMA),
  stats: count,
  digest: z.string().regex(/^[0-9a-f]{16}$/),
  archivedAt: z.string(),
  id: z.string().refine(isSafeId),
  /** A person found in the sources, not one written in `people`. */
  auto: z.boolean(),
  /** Not everything could be read when it was computed: a later build that reads no less replaces it. */
  incomplete: z.boolean().optional(),
  year: z.number().int(),
  accounts: z.array(account),
  bundle: z.looseObject({
    v: z.literal(1),
    person: z.object({ id: z.string(), name: z.string(), login: z.string().optional() }),
    generatedAt: z.string(),
    period: z.looseObject({ start: z.string(), end: z.string(), label: z.string() }),
    tz: z.string(),
    stats: z.looseObject({ 'volume.commits': count }),
    profile: z.looseObject({ badges: z.array(z.unknown()) }),
    slides: z.array(z.string()),
    years: z.array(z.object({ year: z.number(), commits: count, additions: z.number(), deletions: z.number() })),
    sources: z.array(z.string()),
  }),
  row: z.looseObject({
    id: z.string(),
    name: z.string(),
    first: z.string().nullable(),
    last: z.string().nullable(),
    prs: count,
    reviews: count,
    repos: z.record(
      z.string(),
      z.object({ commits: count, additions: z.number(), deletions: z.number(), months: z.record(z.string(), count) }),
    ),
  }),
});
export type Entry = Omit<z.infer<typeof EntrySchema>, 'bundle' | 'row'> & Kept;

export const IndexSchema = z.object({
  schema: z.literal(ARCHIVE_SCHEMA),
  /** The design each year was dealt when it was first built. */
  designs: z.record(z.string().regex(/^\d{4}$/), DesignChoiceSchema).optional(),
  /** Written where everyone can read it, so it holds only what was published. */
  public: z.boolean().optional(),
  entries: z.array(
    z.object({
      id: z.string().refine(isSafeId),
      year: z.number().int(),
      file: z.string().regex(/^entries\/(?:[0-9a-f]{16}\.enc|[A-Za-z0-9][A-Za-z0-9._-]*\/\d{4}\.json)$/),
    }),
  ),
});
