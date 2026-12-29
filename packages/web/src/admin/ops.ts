import { Document, isMap, isNode, isSeq, parse, parseDocument, YAMLSeq, type Node } from 'yaml';
import { accountKey, checkConfig, renderMessage, messageLang, type ConfigIssue } from '@git-wrapped/core';

/**
 * The common draft of the administration area. Every form writes small, named changes (operations) instead of whole files:
 * they are applied to the configuration file of the repository only when the administrator chooses to, so what the page
 * does not know about (comments, other keys, people it cannot see) is never overwritten.
 */
export type FileId = 'config' | 'rules';
export type Op =
  | { k: 'set'; file: FileId; key: string; value: unknown }
  | { k: 'unset'; file: FileId; key: string }
  /** Creates or updates (field by field) the item of a list of objects whose `id` matches. */
  | { k: 'upsert'; file: FileId; key: string; id: string; value: Record<string, unknown>; replace?: boolean }
  | { k: 'drop'; file: FileId; key: string; id: string }
  /** Adds or removes a text in a list of texts (exclude, admins). */
  | { k: 'add'; file: FileId; key: string; value: string }
  | { k: 'del'; file: FileId; key: string; value: string };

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

const touches = (d: Document, key: string) => { const n = d.get(key, true); return isSeq(n) ? (n as YAMLSeq) : null; };
/** Account fields that the published data never carries, so an edit made from it must not lose them. */
const PRIVATE_ACCOUNT_FIELDS = ['id', 'tenant', 'subject'] as const;
type AccountNode = Record<string, unknown>;
// La misma clave que usa la compilación: el servidor por defecto puede estar escrito o no.
const accountId = (a: AccountNode): string => accountKey(String(a.platform), String(a.login), a.host ? String(a.host) : undefined);

/** The accounts of a person being written, with the private fields that any person of the file already has for the same account. */
function keepPrivate(people: unknown, value: Record<string, unknown>): Record<string, unknown> {
  if (!Array.isArray(value.accounts) || !Array.isArray(people)) return value;
  const known = new Map<string, AccountNode>();
  for (const p of people as { accounts?: AccountNode[] }[]) for (const a of p?.accounts ?? []) known.set(accountId(a), a);
  const accounts = (value.accounts as AccountNode[]).map(({ uid: _published, ...a }) => {
    const was = known.get(accountId(a));
    const kept = PRIVATE_ACCOUNT_FIELDS.filter((f) => was?.[f] !== undefined && a[f] === undefined).map((f) => [f, was?.[f]]);
    return kept.length ? { ...a, ...Object.fromEntries(kept) } : a;
  });
  return { ...value, accounts };
}

const same = (a: unknown, id: string) => a !== null && typeof a === 'object' && 'get' in (a as object) ? String((a as { get: (k: string) => unknown }).get('id')) === id : false;

const plain = (v: unknown): string => JSON.stringify(v, (_, x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => p.localeCompare(q))) : x)) ?? '';
const equals = (n: unknown, v: unknown): boolean => { try { return isNode(n) && plain(n.toJSON()) === plain(v); } catch { return false; } };

/** The node for a new value that keeps every part of the old one that did not change, with its comments and its way of writing. */
function reuse(doc: Document, old: unknown, value: unknown): Node {
  if (equals(old, value)) return old as Node;
  if (isSeq(old) && Array.isArray(value)) {
    const free: unknown[] = [...old.items];
    if (!free.length) old.flow = false;
    old.items = value.map((v) => { const at = free.findIndex((n) => equals(n, v)); return at >= 0 ? free.splice(at, 1)[0] : doc.createNode(v); });
    return old;
  }
  if (isMap(old) && value && typeof value === 'object' && !Array.isArray(value)) {
    const next = Object.entries(value).filter(([, v]) => v !== undefined);
    const keys = new Set(next.map(([k]) => k));
    for (const p of [...old.items]) { const k = String((p.key as { value?: unknown })?.value ?? p.key); if (!keys.has(k)) old.delete(k); }
    for (const [k, v] of next) old.set(k, reuse(doc, old.get(k, true), v));
    return old;
  }
  return doc.createNode(value) as Node;
}

/** Applies the operations of one file to its text (or to nothing, which gives only what the operations write). Comments and the rest of the file stay as they were. */
export function applyOps(text: string | null, ops: readonly Op[], file: FileId): string {
  const doc = text && text.trim() ? parseDocument(text) : new Document({});
  if (doc.errors.length) throw new Error('invalid-yaml');
  if (doc.contents === null) doc.contents = doc.createNode({}) as never;
  else if (!('items' in (doc.contents as object)) || isSeq(doc.contents)) throw new Error('invalid-yaml');
  const flowOut = (s: YAMLSeq) => { s.flow = false; };
  for (const o of ops) {
    if (o.file !== file) continue;
    if (o.k === 'set') doc.set(o.key, reuse(doc, doc.get(o.key, true), o.value));
    else if (o.k === 'unset') doc.delete(o.key);
    else if (o.k === 'upsert') {
      const seq = touches(doc, o.key);
      if (!seq) { doc.set(o.key, doc.createNode([o.value])); const n = touches(doc, o.key); if (n) flowOut(n); continue; }
      const at = seq.items.findIndex((i) => same(i, o.id)); const item = at >= 0 ? seq.items[at] : undefined;
      const value = o.key === 'people' ? keepPrivate((doc.toJS() as AccountNode).people, o.value) : o.value;
      if (item && o.replace) seq.items[at] = doc.createNode(value) as Node;
      else if (item && 'set' in (item as object)) { for (const [f, v] of Object.entries(value)) { if (v === undefined) (item as unknown as { delete: (k: string) => void }).delete(f); else (item as unknown as { set: (k: string, v: unknown) => void }).set(f, reuse(doc, (item as unknown as { get: (k: string, keep: boolean) => unknown }).get(f, true), v)); } }
      else seq.add(doc.createNode(value) as Node);
      flowOut(seq);
    } else if (o.k === 'drop') {
      const seq = touches(doc, o.key);
      if (seq) seq.items = seq.items.filter((i) => !same(i, o.id));
    } else if (o.k === 'add') {
      const seq = touches(doc, o.key);
      if (!seq) { doc.set(o.key, doc.createNode([o.value])); const n = touches(doc, o.key); if (n) flowOut(n); continue; }
      if (!seq.items.some((i) => lc(String((i as { value?: unknown })?.value ?? i)) === lc(o.value))) seq.add(doc.createNode(o.value) as Node);
      flowOut(seq);
    } else {
      const seq = touches(doc, o.key);
      if (seq) seq.items = seq.items.filter((i) => lc(String((i as { value?: unknown })?.value ?? i)) !== lc(o.value));
    }
  }
  return keepWriting(text, writeYaml(doc));
}

/** The text of a document without folding: a long line the change does not touch stays one line. */
export const writeYaml = (doc: Document): string => doc.toString({ lineWidth: 0 });

/**
 * The YAML library rewrites the spacing of flow collections («[es, en]» becomes «[ es, en ]»). A line that only differs from the original
 * in spacing is put back as the author wrote it, so that the comparison shows what the draft changes and nothing else.
 */
export function keepWriting(before: string | null, after: string): string {
  if (!before) return after;
  const squash = (l: string) => l.replace(/\s+/g, '');
  const pool = new Map<string, string[]>();
  for (const l of before.split('\n')) { const k = squash(l); if (k) pool.set(k, [...(pool.get(k) ?? []), l]); }
  return after.split('\n').map((l) => { const k = squash(l); const list = pool.get(k); return !k || !list?.length ? l : (list.shift() as string); }).join('\n');
}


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

export type Issue = ConfigIssue;
/** The text of a problem of the configuration in the language of the reader. */
export const issueText = (i: Issue, locale: string): string => renderMessage(i.code, i.params, messageLang(locale));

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

const OP_KINDS = new Set(['set', 'unset', 'upsert', 'drop', 'add', 'del']);
export function isOp(x: unknown): x is Op {
  if (x === null || typeof x !== 'object') return false;
  const o = x as Record<string, unknown>;
  return typeof o.k === 'string' && OP_KINDS.has(o.k) && (o.file === 'config' || o.file === 'rules') && typeof o.key === 'string' && /^[\w-]{1,40}$/.test(o.key)
    && (o.k !== 'upsert' && o.k !== 'drop' || typeof o.id === 'string')
    && (o.k !== 'add' && o.k !== 'del' || typeof o.value === 'string')
    && (o.k !== 'upsert' || (typeof o.value === 'object' && o.value !== null))
    && (o.k !== 'set' || 'value' in o);
}
export function loadDraft(store: Pick<Storage, 'getItem'> | null, key: string): Op[] {
  try { const raw = store?.getItem(key); const v = raw ? (JSON.parse(raw) as unknown) : null; return Array.isArray(v) ? v.filter(isOp) : []; } catch { return []; }
}
export function saveDraft(store: Pick<Storage, 'setItem' | 'removeItem'> | null, key: string, ops: readonly Op[]): void {
  try { if (ops.length) store?.setItem(key, JSON.stringify(ops)); else store?.removeItem(key); } catch { /* the draft then lives in memory only */ }
}
