import { Document, isMap, isNode, isSeq, parse, parseDocument, YAMLSeq, type Node } from 'yaml';
import { accountKey } from '../platforms';

/**
 * The changes of the administration area. Every form writes small, named changes (operations) instead of whole files:
 * they are applied to the file where it is kept (the repository or the store of settings), so what the page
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

const touches = (d: Document, key: string) => { const n = d.get(key, true); return isSeq(n) ? (n as YAMLSeq) : null; };
/** Account fields that the published data never carries, so an edit made from it must not lose them. */
const PRIVATE_ACCOUNT_FIELDS = ['id', 'tenant', 'subject'] as const;
type AccountNode = Record<string, unknown>;
// The key the build uses: the default server may be written or not.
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

const lc = (s: string) => s.toLowerCase();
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
    // The own images are a map, id → data URI: one is added or removed without sending the others again.
    if (file === 'rules' && o.key === 'images' && (o.k === 'upsert' || o.k === 'drop')) {
      if (o.k === 'drop') doc.deleteIn(['images', o.id]);
      else if (!isMap(doc.get('images', true))) doc.set('images', doc.createNode({ [o.id]: o.value.data }));
      else doc.setIn(['images', o.id], o.value.data);
      continue;
    }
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
  if (file === 'rules' && ops.some((o) => o.file === 'rules')) pruneImages(doc);
  return keepWriting(text, writeYaml(doc, text));
}

/** Drops the own images no badge or archetype names: what is not used is not kept. */
function pruneImages(doc: Document): void {
  const images = doc.get('images', true);
  if (images === undefined) return;
  const rules = doc.toJS() as { badges?: unknown; archetypes?: unknown };
  const used = new Set([rules.badges, rules.archetypes].flatMap((list) => (Array.isArray(list) ? list.map((r) => (r as { image?: unknown } | null)?.image) : [])));
  if (isMap(images)) for (const pair of [...images.items]) { const id = String((pair.key as { value?: unknown })?.value ?? pair.key); if (!used.has(id)) images.delete(id); }
  if (!isMap(images) || !images.items.length) doc.delete('images');
}

/**
 * The text of a document without folding (a long line the change does not touch stays one line), with its short lists and maps
 * padded or not as the author writes each: «[es, en]» and «{ a: 1 }» often live in the same file.
 */
export function writeYaml(doc: Document, before?: string | null): string {
  const list = before ? padding(before, '[') : undefined;
  const map = before ? padding(before, '{') : undefined;
  const text = doc.toString({ lineWidth: 0, ...(list === false && map !== true ? { flowCollectionPadding: false } : {}) });
  if (list !== false || map !== true) return text;
  const tight = tightLists(text);
  return JSON.stringify(parse(tight)) === JSON.stringify(parse(text)) ? tight : text;
}

/** The text without the space inside the square brackets; quoted texts are left as they are. One pass, whatever the text holds. */
function tightLists(text: string): string {
  const out: string[] = [];
  let quote = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i] as string;
    if (quote) {
      out.push(c);
      if (quote === '"' && c === '\\') out.push(text[++i] ?? '');
      else if (c === quote) quote = '';
    } else if (c === ' ' && text[i + 1] === ']') continue;
    else {
      out.push(c);
      // A quote opens a text only where a value can start.
      if ((c === '"' || c === "'") && (i === 0 || ' [{\n'.includes(text[i - 1] as string))) quote = c;
      else if (c === '[' && text[i + 1] === ' ') i++;
    }
  }
  return out.join('');
}

/** Whether the author puts a space inside this kind of bracket; undefined if the file writes none. */
const padding = (text: string, open: '[' | '{'): boolean | undefined => {
  const found = text.match(open === '[' ? /\[ ?(?=[^\s\]])/ : /\{ ?(?=[^\s}])/)?.[0];
  return found === undefined ? undefined : found.length === 2;
};

/** A line without the spaces that only lay it out: inside brackets and before a comment. Its indentation stays. */
const laidOut = (line: string): string => line.replace(/([[{]) +/g, '$1').replace(/ +([\]}])/g, '$1').replace(/(\S) {2,}#/g, '$1 #');

const meaning = (text: string): string | undefined => { try { return JSON.stringify(parse(text)); } catch { return undefined; } };

/**
 * The YAML library rewrites the spacing of flow collections («[es, en]» becomes «[ es, en ]»). A line that only differs from the original
 * in that is put back as the author wrote it, so that the comparison shows what the draft changes and nothing else. Nothing is put back
 * if the document would then say something else: a change of spaces inside a value is a change.
 */
export function keepWriting(before: string | null, after: string): string {
  if (!before) return after;
  const pool = new Map<string, string[]>();
  for (const l of before.split('\n')) if (l.trim()) { const k = laidOut(l); pool.set(k, [...(pool.get(k) ?? []), l]); }
  const out = after.split('\n').map((l) => (l.trim() ? pool.get(laidOut(l))?.shift() ?? l : l)).join('\n');
  return out === after || (meaning(out) !== undefined && meaning(out) === meaning(after)) ? out : after;
}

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
