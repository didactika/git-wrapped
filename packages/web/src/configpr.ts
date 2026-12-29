import { Document, parseDocument } from 'yaml';
import { keepWriting, writeYaml } from './admin/ops';
import { openPr } from './admin/pr';

/** Puts the given top-level keys into a configuration file, keeping everything else (and its comments) as it was. */
export function mergeConfig(existing: string | null, patch: Record<string, unknown>): string {
  const doc = existing ? parseDocument(existing) : new Document({});
  if (doc.errors.length) throw new Error('invalid-yaml');
  for (const [k, v] of Object.entries(patch)) doc.set(k, doc.createNode(v));
  return keepWriting(existing, writeYaml(doc));
}

export type PrResult = { ok: true; url: string } | { ok: false; reason: 'unauthorized' | 'forbidden' | 'notfound' | 'exists' | 'invalid' | 'nochange' | 'network' | 'other' };

/** Opens a pull request that applies `patch` to the configuration file, with the administrator's own session. Nothing is merged. */
export function openConfigPr(o: { token: string; repository: string; path: string; patch: Record<string, unknown>; title: string; body: string; branch: string; fetch?: typeof fetch }): Promise<PrResult> {
  return openPr({ ...o, paths: [o.path], merge: (_path, current) => mergeConfig(current, o.patch) });
}
