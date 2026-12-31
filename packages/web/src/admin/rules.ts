import { parse } from 'yaml';
import { DEFAULT_PACK, RULE_COLORS, TRIVIA_IDS, allMetrics, autoRarity, evalCond, getMetric, isImageUri, type Cond, type MetricId, type Rarity, type Stats } from '@git-wrapped/core';
import { moduleArchetypes, moduleBadges } from '../modules';
import { FIGURE_NAMES } from '../story/figures';
import { IC } from '../story/util';
import type { Op } from './ops';

/** The visual editor works with a flat list of conditions joined by «all» or «any». Anything more elaborate is kept as it is. */
export type CmpOp = 'gte' | 'gt' | 'lte' | 'lt' | 'eq';
export const CMP_OPS: readonly CmpOp[] = ['gte', 'gt', 'lte', 'lt', 'eq'];
export const CMP_SIGN: Record<CmpOp, string> = { gte: '≥', gt: '>', lte: '≤', lt: '<', eq: '=' };
export const TRIVIA = TRIVIA_IDS;
export type Trivia = (typeof TRIVIA)[number];
export type Leaf = { type: 'metric'; metric: MetricId; op: CmpOp; value: string } | { type: 'trivia'; trivia: Trivia };
export interface CondDraft { mode: 'all' | 'any'; items: Leaf[]; /** The original condition, when it is more elaborate than the editor can show. */ raw?: Cond }

/** Every badge icon, the first ones first; `ICON_CATALOG` (art/catalog) says their category and search words. */
export const BADGE_ICONS: readonly string[] = Object.keys(IC);
export const EMBLEMS: readonly string[] = FIGURE_NAMES;
export const COLORS = RULE_COLORS;
/** Metrics of the engine and of the modules of this site. */
export const metricIds = (): MetricId[] => allMetrics().map((m) => m.id);

const isLeaf = (c: Cond): boolean => 'metric' in c || 'trivia' in c;
function leafOf(c: Cond): Leaf | null {
  if ('trivia' in c) return (TRIVIA as readonly string[]).includes(c.trivia) ? { type: 'trivia', trivia: c.trivia } : null;
  if (!('metric' in c) || !getMetric(c.metric)) return null;
  const ops = CMP_OPS.filter((o) => c[o] !== undefined);
  if (ops.length !== 1) return null;
  return { type: 'metric', metric: c.metric, op: ops[0] as CmpOp, value: String(c[ops[0] as CmpOp]) };
}

export function condToDraft(c: Cond | undefined): CondDraft {
  if (!c || !Object.keys(c).length) return { mode: 'all', items: [] };
  if (!('all' in c) && !('any' in c) && !isLeaf(c)) return { mode: 'all', items: [], raw: c };
  if (isLeaf(c)) { const l = leafOf(c); return l ? { mode: 'all', items: [l] } : { mode: 'all', items: [], raw: c }; }
  const mode = 'all' in c ? 'all' : 'any';
  const list = 'all' in c ? c.all : (c as { any: Cond[] }).any;
  const items = list.map((x) => (isLeaf(x) ? leafOf(x) : null));
  return items.every((x): x is Leaf => !!x) ? { mode, items } : { mode, items: [], raw: c };
}

export const leafToCond = (l: Leaf): Cond => (l.type === 'trivia' ? { trivia: l.trivia } : ({ metric: l.metric, [l.op]: Number(l.value) } as Cond));
export function draftToCond(d: CondDraft): Cond | null {
  if (d.raw) return d.raw;
  if (!d.items.length) return null;
  if (d.items.length === 1) return leafToCond(d.items[0] as Leaf);
  return d.mode === 'all' ? { all: d.items.map(leafToCond) } : { any: d.items.map(leafToCond) };
}

export type Labels = Record<string, string>;
/** Fields of a rule the draft has no own place for (shape, colour, image, years, people, an archetype's minimum, and any newer one): kept as they are. */
export type Extra = Record<string, unknown>;
export interface BadgeDraft { kind: 'badge'; id: string; icon: string; rarity: Rarity | 'auto'; secret: boolean; name: Labels; description: Labels; when: CondDraft; extra?: Extra }
export interface ArchetypeDraft { kind: 'archetype'; id: string; emblem: string; color: string; rarity: Rarity; name: Labels; description: Labels; score: { metric: MetricId; weight: string; invert: boolean }[]; extra?: Extra }
export type RuleDraft = BadgeDraft | ArchetypeDraft;

export const blankBadge = (): BadgeDraft => ({ kind: 'badge', id: '', icon: 'star', rarity: 'auto', secret: false, name: {}, description: {}, when: { mode: 'all', items: [{ type: 'metric', metric: 'commits', op: 'gte', value: '100' }] } });
export const blankArchetype = (): ArchetypeDraft => ({ kind: 'archetype', id: '', emblem: 'compass', color: 'blue', rarity: 0, name: {}, description: {}, score: [{ metric: 'repos', weight: '1', invert: false }] });

const rest = (r: Record<string, unknown>, own: string[]): { extra?: Extra } => {
  const extra = Object.fromEntries(Object.entries(r).filter(([k]) => !own.includes(k)));
  return Object.keys(extra).length ? { extra } : {};
};
const labels = (v: unknown): Labels => (typeof v === 'string' ? { en: v } : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => typeof x === 'string') as [string, string][]) : {});
/** Labels as the rules file keeps them: a text when there is one language, a map when there are several. */
const outLabels = (l: Labels): Labels | undefined => { const e = Object.entries(l).filter(([, v]) => v.trim()); return e.length ? Object.fromEntries(e.map(([k, v]) => [k, v.trim()])) : undefined; };

export function badgeFromRule(r: Record<string, unknown>): BadgeDraft {
  return { kind: 'badge', id: String(r.id ?? ''), icon: String(r.icon ?? 'star'), rarity: r.rarity === 'auto' ? 'auto' : ([0, 1, 2, 3].includes(Number(r.rarity)) ? (Number(r.rarity) as Rarity) : 'auto'), secret: r.secret === true, name: labels(r.name), description: labels(r.description), when: condToDraft(r.when as Cond | undefined), ...rest(r, ['id', 'icon', 'rarity', 'secret', 'name', 'description', 'when']) };
}
export function archetypeFromRule(r: Record<string, unknown>): ArchetypeDraft {
  const score = Array.isArray(r.score) ? (r.score as Record<string, unknown>[]).filter((s) => getMetric(String(s.metric))).map((s) => ({ metric: s.metric as MetricId, weight: String(s.weight ?? 1), invert: s.invert === true })) : [];
  return { kind: 'archetype', id: String(r.id ?? ''), emblem: String(r.emblem ?? 'compass'), color: String(r.color ?? 'blue'), rarity: ([0, 1, 2, 3].includes(Number(r.rarity)) ? Number(r.rarity) : 0) as Rarity, name: labels(r.name), description: labels(r.description), score, ...rest(r, ['id', 'emblem', 'color', 'rarity', 'name', 'description', 'score']) };
}

/**
 * A rule of the product has no name of its own: the site takes it from the translations. The editor opens with those names,
 * one for each language of the site that has one, so that saving a change to it keeps them.
 */
export function withBuiltinNames(d: RuleDraft, langs: readonly string[], texts: Readonly<Record<string, Readonly<Record<string, string>>>>): RuleDraft {
  const name = { ...d.name };
  for (const l of langs) { const text = texts[l]?.[`${d.kind}.${d.id}`]; if (!name[l] && text) name[l] = text; }
  return { ...d, name };
}

/** Whether two states of a rule would be written the same: saving one over the other changes nothing. */
export const sameRule = (a: RuleDraft, b: RuleDraft): boolean => JSON.stringify(toRule(a)) === JSON.stringify(toRule(b));

/** The rule as the rules file keeps it. */
export function toRule(d: RuleDraft): Record<string, unknown> {
  const name = outLabels(d.name); const description = outLabels(d.description);
  const when = d.kind === 'badge' ? draftToCond(d.when) : null;
  if (d.kind === 'badge') return { id: d.id, icon: d.icon, rarity: d.rarity, ...(name ? { name } : {}), ...(description ? { description } : {}), ...(d.secret ? { secret: true } : {}), ...d.extra, ...(when ? { when } : {}) };
  return { id: d.id, emblem: d.emblem, color: d.color, rarity: d.rarity, ...(name ? { name } : {}), ...(description ? { description } : {}), ...d.extra, score: d.score.map((s) => ({ metric: s.metric, weight: Number(s.weight), ...(s.invert ? { invert: true } : {}) })) };
}

export type RuleProblem = 'id' | 'idTaken' | 'name' | 'condition' | 'number' | 'icon' | 'score' | 'weight' | 'emblem' | 'color';
export const RULE_ID = /^[a-z0-9][a-z0-9-]{0,39}$/;

/** What is wrong with a rule, by field. `taken` lists the identifiers that cannot be used (other rules that are not this one). */
export function validateRule(d: RuleDraft, taken: ReadonlySet<string> = new Set()): Partial<Record<RuleProblem, true>> {
  const e: Partial<Record<RuleProblem, true>> = {};
  if (!RULE_ID.test(d.id)) e.id = true; else if (taken.has(d.id)) e.idTaken = true;
  if (!Object.values(d.name).some((v) => v.trim())) e.name = true;
  if (d.kind === 'badge') {
    if (!BADGE_ICONS.includes(d.icon)) e.icon = true;
    // A badge granted by hand needs no condition.
    if (!d.when.raw && !d.when.items.length && !Array.isArray(d.extra?.people)) e.condition = true;
    if (d.when.items.some((l) => l.type === 'metric' && (l.value.trim() === '' || !Number.isFinite(Number(l.value))))) e.number = true;
  } else {
    if (!EMBLEMS.includes(d.emblem)) e.emblem = true;
    if (!(COLORS as readonly string[]).includes(d.color)) e.color = true;
    if (!d.score.length) e.score = true;
    if (d.score.some((s) => !(Number(s.weight) > 0) || !Number.isFinite(Number(s.weight)))) e.weight = true;
  }
  return e;
}

/** Who would earn a badge among the people we can read. `unknown` counts the people without the data the rule needs. */
export function previewBadge(d: BadgeDraft, people: readonly { id: string; name: string; stats: Stats }[]): { won: { id: string; name: string }[]; unknown: number; rarity: Rarity } {
  const cond = draftToCond(d.when);
  const byHand = Array.isArray(d.extra?.people) ? (d.extra.people as unknown[]) : null;
  if ((!cond && !byHand) || validateRule(d, new Set())['number']) return { won: [], unknown: 0, rarity: 1 };
  const won: { id: string; name: string }[] = []; let unknown = 0;
  for (const p of people) { const r = byHand?.includes(p.id) ? true : cond ? evalCond(cond, p.stats) : false; if (r === true) won.push({ id: p.id, name: p.name }); else if (r === null) unknown++; }
  return { won, unknown, rarity: d.rarity === 'auto' ? autoRarity(won.length, people.length || 1) : d.rarity };
}

/** The rules the site ships with (those of the engine and of its modules), in the shape the editor shows them. */
export const builtinBadges = (): BadgeDraft[] => [...DEFAULT_PACK.badges, ...moduleBadges()].map((b) => badgeFromRule(b as unknown as Record<string, unknown>));
export const builtinArchetypes = (): ArchetypeDraft[] => [...DEFAULT_PACK.archetypes, ...moduleArchetypes()].map((a) => archetypeFromRule(a as unknown as Record<string, unknown>));

export interface RulesFile { badges: Record<string, unknown>[]; archetypes: Record<string, unknown>[]; modifiers: Record<string, unknown>[]; replaceDefaults: boolean; /** Own images, id → data URI. */ images?: Record<string, string> }
export function parseRulesFile(text: string | null | undefined): { ok: true; file: RulesFile } | { ok: false } {
  let raw: unknown;
  try { raw = text && text.trim() ? parse(text) : {}; } catch { return { ok: false }; }
  if (raw === null || raw === undefined) raw = {};
  if (typeof raw !== 'object' || Array.isArray(raw)) return { ok: false };
  const o = raw as Record<string, unknown>;
  const list = (k: string) => (Array.isArray(o[k]) ? (o[k] as unknown[]).filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)) : []);
  const images = Object.entries((o.images && typeof o.images === 'object' ? o.images : {}) as Record<string, unknown>).filter((e): e is [string, string] => isImageUri(e[1]));
  return { ok: true, file: { badges: list('badges'), archetypes: list('archetypes'), modifiers: list('modifiers'), replaceDefaults: o.replace_defaults === true, ...(images.length ? { images: Object.fromEntries(images) } : {}) } };
}

/** Reads rules somebody pastes or uploads and says what each one would do. */
export interface ImportItem { kind: 'badge' | 'archetype'; rule: Record<string, unknown>; draft: RuleDraft; problems: Partial<Record<RuleProblem, true>>; exists: boolean; /** The own image the rule names, if the imported text carries it. */ image?: { id: string; data: string } }
export function importRules(text: string, existing: ReadonlySet<string>): { ok: true; items: ImportItem[] } | { ok: false } {
  const r = parseRulesFile(text); if (!r.ok) return { ok: false };
  const items: ImportItem[] = [];
  const imageOf = (rule: Record<string, unknown>) => { const id = String(rule.image ?? ''); const data = r.file.images && Object.hasOwn(r.file.images, id) ? r.file.images[id] : undefined; return data ? { image: { id, data } } : {}; };
  for (const b of r.file.badges) { const draft = badgeFromRule(b); items.push({ kind: 'badge', rule: toRule(draft), draft, problems: validateRule(draft), exists: existing.has(`badges:${draft.id}`), ...imageOf(b) }); }
  for (const a of r.file.archetypes) { const draft = archetypeFromRule(a); items.push({ kind: 'archetype', rule: toRule(draft), draft, problems: validateRule(draft), exists: existing.has(`archetypes:${draft.id}`), ...imageOf(a) }); }
  return { ok: true, items };
}

export const ruleOps = (d: RuleDraft): Op => ({ k: 'upsert', file: 'rules', key: d.kind === 'badge' ? 'badges' : 'archetypes', id: d.id, value: toRule(d), replace: true });
/** Adds an own image (at most 256 × 256 and 40 KB; the service and the build check it). It stays only while a rule names it. */
export const imageOps = (id: string, data: string): Op => ({ k: 'upsert', file: 'rules', key: 'images', id, value: { data } });
export const ruleDropOps = (kind: 'badge' | 'archetype', id: string): Op => ({ k: 'drop', file: 'rules', key: kind === 'badge' ? 'badges' : 'archetypes', id });

import { archetypeScore, type ArchetypeRule, type Years } from '@git-wrapped/core';
/** Who would get this archetype: the people whose best match, among all the archetypes, is this one. */
export function previewArchetype(d: ArchetypeDraft, others: readonly ArchetypeRule[], people: readonly { id: string; name: string; stats: Stats }[]): { won: { id: string; name: string }[]; scored: number } {
  const me: ArchetypeRule = { id: d.id || '_', when: d.extra?.when as Cond | undefined, years: d.extra?.years as Years | undefined, emblem: d.emblem, color: d.color, rarity: d.rarity, score: d.score.map((s) => ({ metric: s.metric, weight: Number(s.weight) || 0, ...(s.invert ? { invert: true } : {}) })) };
  const rules = [...others.filter((x) => x.id !== me.id), me];
  const won: { id: string; name: string }[] = []; let scored = 0;
  for (const p of people) {
    if (!(p.stats['volume.commits'] > 0)) continue;
    // As the build does: only those whose minimum is met, unless that leaves none.
    const eligible = rules.filter((r) => !r.when || evalCond(r.when, p.stats) === true);
    const best = (eligible.length ? eligible : rules).map((r) => ({ r, v: archetypeScore(r, p.stats) })).filter((x): x is { r: ArchetypeRule; v: number } => x.v !== null).sort((x, y) => y.v - x.v)[0];
    if (best) { scored++; if (best.r.id === me.id) won.push({ id: p.id, name: p.name }); }
  }
  return { won, scored };
}
