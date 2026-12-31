/**
 * Sources and sign-in providers of a type the forms of this version do not know. The administration shows them read-only and
 * writes them back exactly as they were, in their place: editing something else must never turn them into another type.
 */
import { AUTH_TYPES, PLATFORMS } from '@git-wrapped/core';
import { allProviders } from '../../auth/providers';
import type { AuthConfig } from '../../../data/site.types';

type Entry = Record<string, unknown>;

const SOURCE_TYPES = new Set<string>(Object.keys(PLATFORMS));
const PROVIDER_TYPES = new Set<string>(AUTH_TYPES);
const typeOf = (e: unknown): string => String((e as Entry | null)?.type ?? '');

export const knownSource = (s: unknown): boolean => SOURCE_TYPES.has(typeOf(s));
const knownProvider = (p: unknown): boolean => PROVIDER_TYPES.has(typeOf(p));

/** A source as the form saves it: what it edits, over everything else the entry already had (a GitHub Enterprise host, a repos option of a later version). */
export const editedSource = <T extends object>(before: object, edited: T, repos: object): T & { repos: object } => ({
  ...before,
  ...edited,
  repos: { ...(before as { repos?: object }).repos, ...repos },
});

export interface Kept {
  index: number;
  entry: Entry;
}

/** What a read-only card says about an entry: every field it has, as text. */
export const mainData = (e: Entry): [string, string][] =>
  Object.entries(e)
    .filter(([k, v]) => k !== 'type' && v !== undefined && v !== '')
    .map(([k, v]): [string, string] => [
      k,
      Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : String(v),
    ]);

/** The `auth` section the sign-in page starts from when the file cannot be read: what the site publishes, written as the file writes it. */
export const publishedAuth = (auth: AuthConfig | undefined): Entry => ({
  providers: allProviders(auth).map((p) => {
    const { clientId, order, ...rest } = p as unknown as Entry & { clientId: string; order: number };
    return { ...rest, client_id: clientId, order };
  }),
});

/** Takes apart the providers the forms can edit from the ones they cannot, remembering where the latter were. */
export function splitAuth(auth: unknown): { known: Entry; kept: Kept[] } {
  const a = (auth && typeof auth === 'object' ? auth : {}) as Entry;
  if (!Array.isArray(a.providers)) return { known: a, kept: [] };
  const list = a.providers as Entry[];
  return {
    known: { ...a, providers: list.filter(knownProvider) },
    kept: list.map((entry, index) => ({ index, entry })).filter((x) => !knownProvider(x.entry)),
  };
}

export type Slot = { known: number } | { kept: Entry };

/** The order of the cards, and of the list in the file: each unknown entry in the place it had, the others around them. */
export function slots(known: number, kept: readonly Kept[]): Slot[] {
  const out: Slot[] = Array.from({ length: known }, (_, i) => ({ known: i }));
  for (const k of kept) out.splice(Math.min(k.index, out.length), 0, { kept: k.entry });
  return out;
}

/** Puts the unknown providers back into the section the form wrote, and keeps the keys of `auth` the form does not write. */
export function mergeAuth(written: Entry, before: unknown, kept: readonly Kept[]): Entry {
  const a = (before && typeof before === 'object' ? before : {}) as Entry;
  const { github: _gh, gitlab: _gl, providers: _p, key_proxy: _k, ...other } = a;
  if (!kept.length) return { ...written, ...other };
  const list = (written.providers ?? []) as Entry[];
  const providers = slots(list.length, kept).map((s, i) =>
    'kept' in s ? s.kept : { ...(list[s.known] as Entry), order: i + 1 },
  );
  return { ...other, ...written, providers };
}
