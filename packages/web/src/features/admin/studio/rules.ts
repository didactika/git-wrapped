import { parse } from 'yaml';
import {
  DEFAULT_PACK,
  RULE_COLORS,
  TRIVIA_IDS,
  WEEKDAYS,
  allMetrics,
  archetypeScore,
  autoRarity,
  evalCond,
  getMetric,
  isImageUri,
  type ArchetypeRule,
  type Cond,
  type MetricId,
  type Rarity,
  type Stats,
  type Weekday,
  type Years,
} from '@git-wrapped/core';
import { moduleArchetypes, moduleBadges } from '../../../app/modules';
import { FIGURE_NAMES } from '../../../story/shared/figures';
import { IC } from '../../../story/shared/util';
import type { Op } from '../shared/ops';
import type { RuleProblem, CmpOp } from './rules.types';

export const CMP_OPS: readonly CmpOp[] = ['gte', 'gt', 'lte', 'lt', 'eq', 'between'];
export const TRIVIA = TRIVIA_IDS;
export type Trivia = (typeof TRIVIA)[number];
export type Leaf = { not?: boolean } & (
  | { type: 'metric'; metric: MetricId; op: CmpOp; value: string; /** The upper end of «between». */ value2?: string }
  | { type: 'trivia'; trivia: Trivia }
  | { type: 'weekday'; weekday: Weekday }
  /** A day of the calendar, “MM-DD”. */
  | { type: 'date'; date: string }
  | { type: 'hours'; from: string; to: string }
);
export type LeafType = Leaf['type'];
export interface Group {
  type: 'group';
  mode: 'all' | 'any';
  items: Leaf[];
  not?: boolean;
}
export type Item = Leaf | Group;
export interface CondDraft {
  mode: 'all' | 'any';
  items: Item[];
  /** The original condition, when it is more elaborate than the editor can show. */ raw?: Cond;
  /** The condition as it was read: written back as it was while nothing changes it. */ from?: Cond;
}

/** Every badge icon, the first ones first; `ICON_CATALOG` (features/badges/catalog) says their category and search words. */
export const BADGE_ICONS: readonly string[] = Object.keys(IC);
export const EMBLEMS: readonly string[] = FIGURE_NAMES;
export const COLORS = RULE_COLORS;
/** Metrics of the engine and of the modules of this site. */
export const metricIds = (): MetricId[] => allMetrics().map((m) => m.id);

const OPS = CMP_OPS.filter((o) => o !== 'between') as Exclude<CmpOp, 'between'>[];
function plainLeaf(c: Cond): Leaf | null {
  if ('trivia' in c)
    return (TRIVIA as readonly string[]).includes(c.trivia) ? { type: 'trivia', trivia: c.trivia } : null;
  if ('weekday' in c)
    return (WEEKDAYS as readonly string[]).includes(c.weekday) ? { type: 'weekday', weekday: c.weekday } : null;
  if ('date' in c) return typeof c.date === 'string' ? { type: 'date', date: c.date } : null;
  if ('hours' in c)
    return Array.isArray(c.hours) && c.hours.length === 2
      ? { type: 'hours', from: String(c.hours[0]), to: String(c.hours[1]) }
      : null;
  if (!('metric' in c) || !getMetric(c.metric)) return null;
  const ops = OPS.filter((o) => c[o] !== undefined);
  if (c.between !== undefined)
    return !ops.length && Array.isArray(c.between)
      ? { type: 'metric', metric: c.metric, op: 'between', value: String(c.between[0]), value2: String(c.between[1]) }
      : null;
  if (ops.length !== 1) return null;
  return { type: 'metric', metric: c.metric, op: ops[0] as CmpOp, value: String(c[ops[0]!]) };
}
const leafOf = (c: Cond): Leaf | null => {
  if (!c || typeof c !== 'object') return null;
  if (!('not' in c)) return plainLeaf(c);
  const l = c.not && typeof c.not === 'object' ? plainLeaf(c.not) : null;
  return l ? { ...l, not: true } : null;
};
function groupOf(c: Cond): Group | null {
  const not = 'not' in c;
  const inner = not ? (c as { not: Cond }).not : c;
  if (!inner || typeof inner !== 'object' || (!('all' in inner) && !('any' in inner))) return null;
  const list = 'all' in inner ? inner.all : inner.any;
  const items = Array.isArray(list) ? list.map(leafOf) : [null];
  return items.length && items.every((x): x is Leaf => !!x)
    ? { type: 'group', mode: 'all' in inner ? 'all' : 'any', items, ...(not ? { not: true } : {}) }
    : null;
}
const itemOf = (c: Cond): Item | null => leafOf(c) ?? groupOf(c);

function readCond(c: Cond): CondDraft {
  const raw: CondDraft = { mode: 'all', items: [], raw: c };
  if ('all' in c || 'any' in c) {
    const mode = 'all' in c ? 'all' : 'any';
    const list = 'all' in c ? c.all : c.any;
    const items = Array.isArray(list) ? list.map(itemOf) : [null];
    return items.every((x): x is Item => !!x) ? { mode, items } : raw;
  }
  const one = itemOf(c);
  return one ? { mode: 'all', items: [one] } : raw;
}
export function condToDraft(c: Cond | undefined): CondDraft {
  if (!c || !Object.keys(c).length) return { mode: 'all', items: [] };
  const d = readCond(c);
  return d.raw ? d : { ...d, from: c };
}

export function leafToCond(l: Leaf): Cond {
  const c: Cond =
    l.type === 'trivia'
      ? { trivia: l.trivia }
      : l.type === 'weekday'
        ? { weekday: l.weekday }
        : l.type === 'date'
          ? { date: l.date }
          : l.type === 'hours'
            ? { hours: [Number(l.from), Number(l.to)] }
            : l.op === 'between'
              ? { metric: l.metric, between: [Number(l.value), Number(l.value2)] }
              : ({ metric: l.metric, [l.op]: Number(l.value) } as Cond);
  return l.not ? { not: c } : c;
}
const joined = (mode: 'all' | 'any', list: Cond[]): Cond => (mode === 'all' ? { all: list } : { any: list });
export function itemToCond(i: Item): Cond | null {
  if (i.type !== 'group') return leafToCond(i);
  if (!i.items.length) return null;
  const c = i.items.length === 1 ? leafToCond(i.items[0]!) : joined(i.mode, i.items.map(leafToCond));
  return i.not ? { not: c } : c;
}
export function draftToCond(d: CondDraft): Cond | null {
  if (d.raw) return d.raw;
  if (d.from) {
    const was = readCond(d.from);
    if (!was.raw && JSON.stringify([was.mode, was.items]) === JSON.stringify([d.mode, d.items])) return d.from;
  }
  const list = d.items.map(itemToCond).filter((c): c is Cond => !!c);
  if (!list.length) return null;
  return list.length === 1 ? list[0]! : joined(d.mode, list);
}
/** The single conditions of a draft, those of its groups included. */
export const leavesOf = (d: CondDraft): Leaf[] => d.items.flatMap((i) => (i.type === 'group' ? i.items : [i]));

const whole = (v: string, max: number) => /^\d+$/.test(v.trim()) && Number(v) <= max;
const num = (v: string | undefined) => v !== undefined && v.trim() !== '' && Number.isFinite(Number(v));
/** A day of the calendar written “MM-DD”; 2024 is a leap year, so 29 February is one. */
export const isMonthDay = (v: string): boolean => {
  const at = Date.parse(`2024-${v}T00:00:00Z`);
  return /^\d\d-\d\d$/.test(v) && !Number.isNaN(at) && new Date(at).toISOString().slice(5, 10) === v;
};
/** What is wrong with one condition: nothing, or which of its parts. */
export function leafProblem(l: Leaf): 'number' | 'range' | 'date' | 'hours' | null {
  if (l.type === 'metric')
    return !num(l.value) || (l.op === 'between' && !num(l.value2))
      ? 'number'
      : l.op === 'between' && Number(l.value) > Number(l.value2)
        ? 'range'
        : null;
  if (l.type === 'date') return isMonthDay(l.date) ? null : 'date';
  if (l.type === 'hours')
    return whole(l.from, 23) && whole(l.to, 24) && Number(l.from) !== Number(l.to) ? null : 'hours';
  return null;
}

export type Labels = Record<string, string>;
/** Fields of a rule the draft has no own place for (shape, colour, image, years, people, an archetype's minimum, and any newer one): kept as they are. */
export type Extra = Record<string, unknown>;
export interface BadgeDraft {
  kind: 'badge';
  id: string;
  icon: string;
  rarity: Rarity | 'auto';
  secret: boolean;
  name: Labels;
  description: Labels;
  when: CondDraft;
  extra?: Extra;
}
export interface ArchetypeDraft {
  kind: 'archetype';
  id: string;
  emblem: string;
  color: string;
  rarity: Rarity;
  name: Labels;
  description: Labels;
  /** The minimum to be eligible for it; empty when it asks for none. */ when: CondDraft;
  score: { metric: MetricId; weight: string; invert: boolean }[];
  extra?: Extra;
}
export type RuleDraft = BadgeDraft | ArchetypeDraft;

export const blankBadge = (): BadgeDraft => ({
  kind: 'badge',
  id: '',
  icon: 'star',
  rarity: 'auto',
  secret: false,
  name: {},
  description: {},
  when: { mode: 'all', items: [{ type: 'metric', metric: 'commits', op: 'gte', value: '100' }] },
});
export const blankArchetype = (): ArchetypeDraft => ({
  kind: 'archetype',
  id: '',
  emblem: 'compass',
  color: 'blue',
  rarity: 0,
  name: {},
  description: {},
  when: { mode: 'all', items: [] },
  score: [{ metric: 'repos', weight: '1', invert: false }],
});

/** The draft with one of the fields the form does not hold in `when` or in its texts set, or removed when there is no value. */
export function setExtra<D extends RuleDraft>(d: D, key: string, value: unknown): D {
  const extra = { ...d.extra };
  if (value === undefined || value === '') delete extra[key];
  else extra[key] = value;
  const next: RuleDraft = { ...d, extra };
  if (!Object.keys(extra).length) delete next.extra;
  return next as D;
}

const rest = (r: Record<string, unknown>, own: string[]): { extra?: Extra } => {
  const extra = Object.fromEntries(Object.entries(r).filter(([k]) => !own.includes(k)));
  return Object.keys(extra).length ? { extra } : {};
};
const labels = (v: unknown): Labels =>
  typeof v === 'string'
    ? { en: v }
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.entries(v as Record<string, unknown>).filter(([, x]) => typeof x === 'string') as [string, string][],
        )
      : {};
/** Labels as the rules file keeps them: a text when there is one language, a map when there are several. */
const outLabels = (l: Labels): Labels | undefined => {
  const e = Object.entries(l).filter(([, v]) => v.trim());
  return e.length ? Object.fromEntries(e.map(([k, v]) => [k, v.trim()])) : undefined;
};

export function badgeFromRule(r: Record<string, unknown>): BadgeDraft {
  return {
    kind: 'badge',
    id: String(r.id ?? ''),
    icon: String(r.icon ?? 'star'),
    rarity:
      r.rarity === 'auto' ? 'auto' : [0, 1, 2, 3].includes(Number(r.rarity)) ? (Number(r.rarity) as Rarity) : 'auto',
    secret: r.secret === true,
    name: labels(r.name),
    description: labels(r.description),
    when: condToDraft(r.when as Cond | undefined),
    ...rest(r, ['id', 'icon', 'rarity', 'secret', 'name', 'description', 'when']),
  };
}
export function archetypeFromRule(r: Record<string, unknown>): ArchetypeDraft {
  const score = Array.isArray(r.score)
    ? (r.score as Record<string, unknown>[])
        .filter((s) => getMetric(String(s.metric)))
        .map((s) => ({ metric: s.metric as MetricId, weight: String(s.weight ?? 1), invert: s.invert === true }))
    : [];
  return {
    kind: 'archetype',
    id: String(r.id ?? ''),
    emblem: String(r.emblem ?? 'compass'),
    color: String(r.color ?? 'blue'),
    rarity: ([0, 1, 2, 3].includes(Number(r.rarity)) ? Number(r.rarity) : 0) as Rarity,
    name: labels(r.name),
    description: labels(r.description),
    when: condToDraft(r.when as Cond | undefined),
    score,
    ...rest(r, ['id', 'emblem', 'color', 'rarity', 'name', 'description', 'when', 'score']),
  };
}

/**
 * A rule of the product has no name of its own: the site takes it from the translations. The editor opens with those names,
 * one for each language of the site that has one, so that saving a change to it keeps them.
 */
export function withBuiltinNames(
  d: RuleDraft,
  langs: readonly string[],
  texts: Readonly<Record<string, Readonly<Record<string, string>>>>,
): RuleDraft {
  const name = { ...d.name };
  for (const l of langs) {
    const text = texts[l]?.[`${d.kind}.${d.id}`];
    if (!name[l] && text) name[l] = text;
  }
  return { ...d, name };
}

/** Whether two states of a rule would be written the same: saving one over the other changes nothing. */
export const sameRule = (a: RuleDraft, b: RuleDraft): boolean =>
  JSON.stringify(toRule(a)) === JSON.stringify(toRule(b));

/** The rule as the rules file keeps it. */
export function toRule(d: RuleDraft): Record<string, unknown> {
  const name = outLabels(d.name);
  const description = outLabels(d.description);
  const when = draftToCond(d.when);
  if (d.kind === 'badge')
    return {
      id: d.id,
      icon: d.icon,
      rarity: d.rarity,
      ...(name ? { name } : {}),
      ...(description ? { description } : {}),
      ...(d.secret ? { secret: true } : {}),
      ...d.extra,
      ...(when ? { when } : {}),
    };
  return {
    id: d.id,
    emblem: d.emblem,
    color: d.color,
    rarity: d.rarity,
    ...(name ? { name } : {}),
    ...(description ? { description } : {}),
    ...d.extra,
    ...(when ? { when } : {}),
    score: d.score.map((s) => ({ metric: s.metric, weight: Number(s.weight), ...(s.invert ? { invert: true } : {}) })),
  };
}

export const RULE_ID = /^[a-z0-9][a-z0-9-]{0,39}$/;

const yearsProblem = (y: unknown): boolean => {
  if (y === undefined) return false;
  if (Array.isArray(y)) return !y.length || !y.every((v) => Number.isInteger(v));
  const { from, to } = (y ?? {}) as { from?: number; to?: number };
  return (
    (from !== undefined && !Number.isInteger(from)) ||
    (to !== undefined && !Number.isInteger(to)) ||
    (from !== undefined && to !== undefined && from > to)
  );
};

/** What is wrong with a rule, by field. `taken` lists the identifiers that cannot be used (other rules that are not this one). */
export function validateRule(d: RuleDraft, taken: ReadonlySet<string> = new Set()): Partial<Record<RuleProblem, true>> {
  const e: Partial<Record<RuleProblem, true>> = {};
  if (!RULE_ID.test(d.id)) e.id = true;
  else if (taken.has(d.id)) e.idTaken = true;
  if (!Object.values(d.name).some((v) => v.trim())) e.name = true;
  if (!d.when.raw) {
    for (const l of leavesOf(d.when)) {
      const p = leafProblem(l);
      if (p) e[p] = true;
    }
    if (d.when.items.some((i) => i.type === 'group' && !i.items.length)) e.condition = true;
  }
  if (yearsProblem(d.extra?.years)) e.years = true;
  if (d.kind === 'badge') {
    if (!BADGE_ICONS.includes(d.icon)) e.icon = true;
    // A badge granted by hand needs no condition.
    const people = d.extra?.people;
    if (!d.when.raw && !d.when.items.length) {
      if (!Array.isArray(people)) e.condition = true;
      else if (!people.length) e.people = true;
    }
  } else {
    if (!EMBLEMS.includes(d.emblem)) e.emblem = true;
    if (!(COLORS as readonly string[]).includes(d.color)) e.color = true;
    if (!d.score.length) e.score = true;
    if (d.score.some((s) => !(Number(s.weight) > 0) || !Number.isFinite(Number(s.weight)))) e.weight = true;
  }
  return e;
}

/** Who would earn a badge among the people we can read. `unknown` counts the people without the data the rule needs. */
export function previewBadge(
  d: BadgeDraft,
  people: readonly { id: string; name: string; stats: Stats }[],
): { won: { id: string; name: string }[]; unknown: number; rarity: Rarity } {
  const cond = draftToCond(d.when);
  const byHand = Array.isArray(d.extra?.people) ? (d.extra.people as unknown[]) : null;
  if ((!cond && !byHand) || (!d.when.raw && leavesOf(d.when).some(leafProblem)))
    return { won: [], unknown: 0, rarity: 1 };
  const won: { id: string; name: string }[] = [];
  let unknown = 0;
  for (const p of people) {
    const r = byHand?.includes(p.id) ? true : cond ? evalCond(cond, p.stats) : false;
    if (r === true) won.push({ id: p.id, name: p.name });
    else if (r === null) unknown++;
  }
  return { won, unknown, rarity: d.rarity === 'auto' ? autoRarity(won.length, people.length || 1) : d.rarity };
}

/** The rules the site ships with (those of the engine and of its modules), in the shape the editor shows them. */
export const builtinBadges = (): BadgeDraft[] =>
  [...DEFAULT_PACK.badges, ...moduleBadges()].map((b) => badgeFromRule(b as unknown as Record<string, unknown>));
export const builtinArchetypes = (): ArchetypeDraft[] =>
  [...DEFAULT_PACK.archetypes, ...moduleArchetypes()].map((a) =>
    archetypeFromRule(a as unknown as Record<string, unknown>),
  );

export interface RulesFile {
  badges: Record<string, unknown>[];
  archetypes: Record<string, unknown>[];
  modifiers: Record<string, unknown>[];
  replaceDefaults: boolean;
  /** Own images, id → data URI. */ images?: Record<string, string>;
}
export function parseRulesFile(text: string | null | undefined): { ok: true; file: RulesFile } | { ok: false } {
  let raw: unknown;
  try {
    raw = text && text.trim() ? parse(text) : {};
  } catch {
    return { ok: false };
  }
  if (raw === null || raw === undefined) raw = {};
  if (typeof raw !== 'object' || Array.isArray(raw)) return { ok: false };
  const o = raw as Record<string, unknown>;
  const list = (k: string) =>
    Array.isArray(o[k])
      ? (o[k] as unknown[]).filter(
          (x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x),
        )
      : [];
  const images = Object.entries(
    (o.images && typeof o.images === 'object' ? o.images : {}) as Record<string, unknown>,
  ).filter((e): e is [string, string] => isImageUri(e[1]));
  return {
    ok: true,
    file: {
      badges: list('badges'),
      archetypes: list('archetypes'),
      modifiers: list('modifiers'),
      replaceDefaults: o.replace_defaults === true,
      ...(images.length ? { images: Object.fromEntries(images) } : {}),
    },
  };
}

/** Reads rules somebody pastes or uploads and says what each one would do. */
export interface ImportItem {
  kind: 'badge' | 'archetype';
  rule: Record<string, unknown>;
  draft: RuleDraft;
  problems: Partial<Record<RuleProblem, true>>;
  exists: boolean;
  /** The own image the rule names, if the imported text carries it. */ image?: { id: string; data: string };
}
export function importRules(
  text: string,
  existing: ReadonlySet<string>,
): { ok: true; items: ImportItem[] } | { ok: false } {
  const r = parseRulesFile(text);
  if (!r.ok) return { ok: false };
  const items: ImportItem[] = [];
  const imageOf = (rule: Record<string, unknown>) => {
    const id = String(rule.image ?? '');
    const data = r.file.images && Object.hasOwn(r.file.images, id) ? r.file.images[id] : undefined;
    return data ? { image: { id, data } } : {};
  };
  for (const b of r.file.badges) {
    const draft = badgeFromRule(b);
    items.push({
      kind: 'badge',
      rule: toRule(draft),
      draft,
      problems: validateRule(draft),
      exists: existing.has(`badges:${draft.id}`),
      ...imageOf(b),
    });
  }
  for (const a of r.file.archetypes) {
    const draft = archetypeFromRule(a);
    items.push({
      kind: 'archetype',
      rule: toRule(draft),
      draft,
      problems: validateRule(draft),
      exists: existing.has(`archetypes:${draft.id}`),
      ...imageOf(a),
    });
  }
  return { ok: true, items };
}

export const ruleOps = (d: RuleDraft): Op => ({
  k: 'upsert',
  file: 'rules',
  key: d.kind === 'badge' ? 'badges' : 'archetypes',
  id: d.id,
  value: toRule(d),
  replace: true,
});
/** Adds an own image (at most 256 × 256 and 40 KB; the service and the build check it). It stays only while a rule names it. */
/** What a save writes: the rule and, in the same batch, the new picture it names (a picture no rule names is dropped). */
export function saveOps(d: RuleDraft, added: Readonly<Record<string, string>>): Op[] {
  const image = String(d.extra?.image ?? '');
  return [...(added[image] ? [imageOps(image, added[image]!)] : []), ruleOps(d)];
}
export const imageOps = (id: string, data: string): Op => ({
  k: 'upsert',
  file: 'rules',
  key: 'images',
  id,
  value: { data },
});
export const ruleDropOps = (kind: 'badge' | 'archetype', id: string): Op => ({
  k: 'drop',
  file: 'rules',
  key: kind === 'badge' ? 'badges' : 'archetypes',
  id,
});

/** Who would get this archetype: the people whose best match, among all the archetypes, is this one. */
export function previewArchetype(
  d: ArchetypeDraft,
  others: readonly ArchetypeRule[],
  people: readonly { id: string; name: string; stats: Stats }[],
): { won: { id: string; name: string }[]; scored: number } {
  const me: ArchetypeRule = {
    id: d.id || '_',
    when: draftToCond(d.when) ?? undefined,
    years: d.extra?.years as Years | undefined,
    emblem: d.emblem,
    color: d.color,
    rarity: d.rarity,
    score: d.score.map((s) => ({
      metric: s.metric,
      weight: Number(s.weight) || 0,
      ...(s.invert ? { invert: true } : {}),
    })),
  };
  const rules = [...others.filter((x) => x.id !== me.id), me];
  const won: { id: string; name: string }[] = [];
  let scored = 0;
  for (const p of people) {
    if (!(p.stats['volume.commits'] > 0)) continue;
    // As the build does: only those whose minimum is met, unless that leaves none.
    const eligible = rules.filter((r) => !r.when || evalCond(r.when, p.stats) === true);
    const best = (eligible.length ? eligible : rules)
      .map((r) => ({ r, v: archetypeScore(r, p.stats) }))
      .filter((x): x is { r: ArchetypeRule; v: number } => x.v !== null)
      .sort((x, y) => y.v - x.v)[0];
    if (best) {
      scored++;
      if (best.r.id === me.id) won.push({ id: p.id, name: p.name });
    }
  }
  return { won, scored };
}
