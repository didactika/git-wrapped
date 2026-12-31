import type { Op } from '../../../../../packages/core/src/ops';

/** What the history says of a change: the keys and the identifiers of people, never a value, an address or a token. */
export function describeOps(ops: readonly Op[]): string {
  const safe = (s: string) => (/^[\w.-]{1,64}$/.test(s) ? s : '…');
  const parts = ops.map(
    (o) =>
      `${o.file === 'rules' ? 'rules.' : ''}${safe(o.key)}${o.k === 'upsert' || o.k === 'drop' ? `.${safe(o.id)}` : ''}`,
  );
  const unique = [...new Set(parts)];
  return `${unique.slice(0, 6).join(', ')}${unique.length > 6 ? ` and ${unique.length - 6} more` : ''}`;
}
