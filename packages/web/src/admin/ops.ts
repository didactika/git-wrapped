import { parse } from 'yaml';
import { applyOps, checkConfig, isOp, messageLang, renderMessage, type ConfigIssue, type FileId, type Op } from '@git-wrapped/core';

/** The draft of the administration area: the operations not yet written, with their history of undo and redo. */
export { applyOps, isOp, keepWriting, writeYaml, type FileId, type Op } from '@git-wrapped/core';

export const FILE_NAMES: Record<FileId, string> = { config: 'config/wrapped.yml', rules: 'config/rules.yml' };

const lc = (s: string) => s.toLowerCase();
/** What an operation is about: two operations with the same target replace one another. */
export function target(o: Op): string {
  switch (o.k) {
    case 'set': case 'unset': return `${o.file}:${o.key}`;
    case 'upsert': case 'drop': return `${o.file}:${o.key}#${o.id}`;
    case 'add': case 'del': return `${o.file}:${o.key}+${lc(o.value)}`;
  }
}
const whole = (o: Op) => `${o.file}:${o.key}`;

/** Puts an operation in the list. Whatever it makes pointless (an earlier edit of the same thing, an addition that is then undone) is removed. */
export function addOp(ops: readonly Op[], op: Op): Op[] {
  const same = ops.filter((x) => target(x) === target(op));
  if (op.k === 'set' || op.k === 'unset') return [...ops.filter((x) => whole(x) !== whole(op)), op];
  if (op.k === 'upsert') {
    const prev = same.find((x) => x.k === 'upsert') as Extract<Op, { k: 'upsert' }> | undefined;
    const merged: Op = prev && !op.replace ? { ...op, value: { ...prev.value, ...op.value }, replace: prev.replace } : op;
    // A list that is being replaced as a whole keeps no edits of its items.
    if (ops.some((x) => x.k === 'set' && whole(x) === whole(op))) return ops.map((x) => (x.k === 'set' && whole(x) === whole(op) ? upsertInto(x, merged as Extract<Op, { k: 'upsert' }>) : x));
    return [...ops.filter((x) => target(x) !== target(op)), merged];
  }
  if (op.k === 'drop') return [...ops.filter((x) => target(x) !== target(op)), op];
  const opposite = same.find((x) => x.k === (op.k === 'add' ? 'del' : 'add'));
  if (opposite) return ops.filter((x) => x !== opposite);
  if (same.length) return [...ops];
  return [...ops, op];
}
function upsertInto(set: Extract<Op, { k: 'set' }>, u: Extract<Op, { k: 'upsert' }>): Op {
  const list = Array.isArray(set.value) ? (set.value as Record<string, unknown>[]) : [];
  const has = list.some((i) => i?.id === u.id);
  return { ...set, value: has ? list.map((i) => (i?.id === u.id ? { ...i, ...u.value } : i)) : [...list, u.value] };
}

export function removeOp(ops: readonly Op[], index: number): Op[] { return ops.filter((_, i) => i !== index); }

export type Issue = ConfigIssue;
/** The text of a problem of the configuration in the language of the reader. */
export const issueText = (i: Issue, locale: string): string => renderMessage(i.code, i.params, messageLang(locale));

/** The texts of the files after the draft, for the files the draft touches. `base` holds the current text of each file when it is known. */
export function result(base: Partial<Record<FileId, string | null>>, ops: readonly Op[]): Partial<Record<FileId, { before: string | null; after: string }>> {
  const out: Partial<Record<FileId, { before: string | null; after: string }>> = {};
  for (const f of ['config', 'rules'] as const) {
    if (!ops.some((o) => o.file === f)) continue;
    const before = base[f] ?? null;
    out[f] = { before, after: applyOps(before, ops, f) };
  }
  return out;
}

/** Checks the configuration with the same schema the command line uses. */
export function validateConfig(text: string): Issue[] {
  let raw: unknown;
  try { raw = parse(text) ?? {}; } catch (e) { return [{ path: '', code: 'config.yaml', params: { detail: (e as Error).message.split('\n')[0] ?? '' } }]; }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return [{ path: '', code: 'type.object', params: {} }];
  const r = checkConfig(raw);
  return r.ok ? [] : r.issues;
}

/** A readable line-by-line comparison. Unchanged stretches far from a change are folded. */
export interface DiffLine { t: ' ' | '+' | '-' | '…'; text: string; skipped?: number }

export function lineDiff(before: string, after: string, context = 2): DiffLine[] {
  const a = before === '' ? [] : before.replace(/\n$/, '').split('\n'); const b = after === '' ? [] : after.replace(/\n$/, '').split('\n');
  let s = 0; while (s < a.length && s < b.length && a[s] === b[s]) s++;
  let e = 0; while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
  const am = a.slice(s, a.length - e); const bm = b.slice(s, b.length - e);
  const mid: DiffLine[] = [];
  if (am.length * bm.length > 4_000_000) { am.forEach((x) => mid.push({ t: '-', text: x })); bm.forEach((x) => mid.push({ t: '+', text: x })); }
  else {
    const n = am.length; const m = bm.length;
    const L = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i]![j] = am[i] === bm[j] ? (L[i + 1]![j + 1] as number) + 1 : Math.max(L[i + 1]![j] as number, L[i]![j + 1] as number);
    let i = 0; let j = 0;
    while (i < n && j < m) {
      if (am[i] === bm[j]) { mid.push({ t: ' ', text: am[i] as string }); i++; j++; }
      else if ((L[i + 1]![j] as number) >= (L[i]![j + 1] as number)) mid.push({ t: '-', text: am[i++] as string });
      else mid.push({ t: '+', text: bm[j++] as string });
    }
    while (i < n) mid.push({ t: '-', text: am[i++] as string });
    while (j < m) mid.push({ t: '+', text: bm[j++] as string });
  }
  const all: DiffLine[] = [...a.slice(0, s).map((text) => ({ t: ' ' as const, text })), ...mid, ...a.slice(a.length - e).map((text) => ({ t: ' ' as const, text }))];
  // Fold the stretches of unchanged lines that are further than `context` lines from any change.
  const keep = new Array<boolean>(all.length).fill(false);
  all.forEach((l, i) => { if (l.t !== ' ') for (let k = Math.max(0, i - context); k <= Math.min(all.length - 1, i + context); k++) keep[k] = true; });
  if (!all.some((l) => l.t !== ' ')) return [];
  const out: DiffLine[] = [];
  for (let i = 0; i < all.length; i++) {
    if (keep[i]) { out.push(all[i] as DiffLine); continue; }
    let k = i; while (k < all.length && !keep[k]) k++;
    out.push({ t: '…', text: '', skipped: k - i }); i = k - 1;
  }
  return out;
}

export const diffStats = (d: readonly DiffLine[]): { added: number; removed: number } => ({ added: d.filter((l) => l.t === '+').length, removed: d.filter((l) => l.t === '-').length });

/* ----- history: undo and redo of the draft ----- */

export interface History { past: Op[][]; present: Op[]; future: Op[][]; stamp: { key: string; at: number } | null }
export const emptyHistory = (present: Op[] = []): History => ({ past: [], present, future: [], stamp: null });
/** Edits of the same field in quick succession (typing) are one step of the history. */
export const COALESCE_MS = 1200;
const LIMIT = 100;

export function commit(h: History, next: Op[], o: { coalesce?: string; now?: number } = {}): History {
  const now = o.now ?? Date.now();
  if (JSON.stringify(next) === JSON.stringify(h.present)) return h;
  const merge = !!o.coalesce && h.stamp?.key === o.coalesce && now - h.stamp.at < COALESCE_MS;
  return { past: merge ? h.past : [...h.past, h.present].slice(-LIMIT), present: next, future: [], stamp: o.coalesce ? { key: o.coalesce, at: now } : null };
}
export const canUndo = (h: History): boolean => h.past.length > 0;
export const canRedo = (h: History): boolean => h.future.length > 0;
export function undo(h: History): History { const p = h.past[h.past.length - 1]; return p ? { past: h.past.slice(0, -1), present: p, future: [h.present, ...h.future], stamp: null } : h; }
export function redo(h: History): History { const f = h.future[0]; return f ? { past: [...h.past, h.present], present: f, future: h.future.slice(1), stamp: null } : h; }
export const discard = (h: History): History => (h.present.length ? { past: [...h.past, h.present], present: [], future: [], stamp: null } : h);

/* ----- keeping the draft while the page reloads (it holds no secrets) ----- */

export function loadDraft(store: Pick<Storage, 'getItem'> | null, key: string): Op[] {
  try { const raw = store?.getItem(key); const v = raw ? (JSON.parse(raw) as unknown) : null; return Array.isArray(v) ? v.filter(isOp) : []; } catch { return []; }
}
export function saveDraft(store: Pick<Storage, 'setItem' | 'removeItem'> | null, key: string, ops: readonly Op[]): void {
  try { if (ops.length) store?.setItem(key, JSON.stringify(ops)); else store?.removeItem(key); } catch { /* the draft then lives in memory only */ }
}
