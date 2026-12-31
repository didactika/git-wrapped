/** What the editor works out from a draft and the people: nothing here draws anything. */
import { CONDITION_TEXTS, describeCond, getMetric, condProgress, evalCond, type Cond, type ConditionLang, type Stats } from '@git-wrapped/core';
import { draftToCond, itemToCond, type BadgeDraft } from './rules';

export type Person = { id: string; name: string; stats: Stats };

export const slug = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
/** An identifier no other rule has: the one asked for, or it with a number. */
export function freeId(base: string, taken: ReadonlySet<string>): string {
  if (!base || !taken.has(base)) return base;
  for (let n = 2; ; n++) { const id = `${base.slice(0, 40 - String(n).length - 1)}-${n}`; if (!taken.has(id)) return id; }
}
export const initials = (name: string): string => name.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((w) => [...w][0]!.toUpperCase()).join('') || '?';
export const condLang = (locale: string): ConditionLang => (locale.startsWith('es') ? 'es' : 'en');

export const METRIC_GROUPS = ['volume', 'rhythm', 'code', 'messages', 'collaboration', 'delivery', 'other'] as const;
export type MetricGroup = (typeof METRIC_GROUPS)[number];
const GROUPED: Record<Exclude<MetricGroup, 'other'>, string[]> = {
  volume: ['commits', 'activeDays', 'repos', 'streak', 'perDay', 'busiestDay', 'maxRepoCommits', 'monthsWith20', 'burst'],
  rhythm: ['nightPct', 'dawnPct', 'weekendPct'],
  code: ['additions', 'deletions', 'deleteRatio', 'avgLines', 'biggest', 'files', 'langs', 'topLangPct'],
  messages: ['fixPct', 'featPct', 'docsPct', 'refactorPct', 'conventionalPct', 'wip', 'maxMsgLen', 'avgMsgLen'],
  collaboration: ['prs', 'prsOpened', 'mergedPct', 'reviews', 'reviewsReceived', 'reviewRatio', 'firstReviewHours', 'network', 'issuesOpened', 'issuesClosed'],
  delivery: ['greenPct', 'pipelines', 'pipelinesFixed', 'recoveryHours', 'pipelineMinutes'],
};
/** The group of a metric; those of modules are apart. */
export const metricGroup = (id: string): MetricGroup => (Object.keys(GROUPED) as (keyof typeof GROUPED)[]).find((g) => GROUPED[g].includes(id)) ?? 'other';

/** How a metric spreads over the team: its lowest, middle and highest values. Null when nobody has it. */
export function spread(metric: string, people: readonly Person[]): { low: number; mid: number; high: number } | null {
  const def = getMetric(metric);
  const values = def ? people.map((p) => def.get(p.stats)).filter((v): v is number => typeof v === 'number' && Number.isFinite(v)).sort((a, b) => a - b) : [];
  if (!values.length) return null;
  const at = values.length >> 1;
  const mid = values.length % 2 ? values[at]! : (values[at - 1]! + values[at]!) / 2;
  const round = (v: number) => Math.round(v * 100) / 100;
  return { low: round(values[0]!), mid: round(mid), high: round(values[values.length - 1]!) };
}

export interface Missing { /** The condition that is not met, in words. */ needs: string; /** What the person has, for a measure. */ has: number | null }
/** Why a person does not earn a badge: the parts of its condition they do not meet. */
export function whyNot(cond: Cond, stats: Stats, lang: ConditionLang): Missing[] {
  if (evalCond(cond, stats) === true) return [];
  if (cond && typeof cond === 'object' && 'all' in cond) return cond.all.flatMap((c) => whyNot(c, stats, lang));
  const metric = 'metric' in cond ? getMetric(cond.metric)?.get(stats) ?? null : null;
  return [{ needs: tellCond(cond, lang), has: metric === null ? null : Math.round(metric * 100) / 100 }];
}
/** The people who nearly earn a badge, the closest first. */
export function closest(d: BadgeDraft, people: readonly Person[], won: ReadonlySet<string>, lang: ConditionLang, n = 2): { person: Person; missing: Missing[] }[] {
  const cond = draftToCond(d.when);
  if (!cond || (!d.when.raw && d.when.items.some((i) => !itemToCond(i)))) return [];
  return people.filter((p) => !won.has(p.id)).map((p) => ({ person: p, ratio: condProgress(cond, p.stats).ratio }))
    .sort((a, b) => b.ratio - a.ratio).slice(0, n).map((x) => ({ person: x.person, missing: whyNot(cond, x.person.stats, lang) })).filter((x) => x.missing.length);
}

const SINGULAR: Readonly<Record<string, string>> = { días: 'día', days: 'day', caracteres: 'carácter', characters: 'character', minutos: 'minuto', minutes: 'minute' };
const OPS = { gte: { es: 'al menos', en: 'at least' }, gt: { es: 'más de', en: 'more than' }, lte: { es: 'como mucho', en: 'at most' }, lt: { es: 'menos de', en: 'less than' }, eq: { es: 'exactamente', en: 'exactly' } } as const;

/** The name of a metric without the unit its text carries in brackets, and that unit. */
export function metricWords(id: string, lang: ConditionLang): { name: string; unit: string } {
  const text = CONDITION_TEXTS[lang][`adm.metric.${id}`] ?? getMetric(id)?.label ?? id;
  const open = text.endsWith(')') ? text.lastIndexOf('(') : -1;
  return open < 0 ? { name: text, unit: '' } : { name: text.slice(0, open).trimEnd(), unit: text.slice(open + 1, -1) };
}

/** A condition as the administrator reads it: in words, with no signs (“Longest streak: at least 14 days and …”). */
export function tellCond(cond: Cond, lang: ConditionLang, nested = false): string {
  if (!cond || typeof cond !== 'object') return '';
  const es = lang === 'es';
  if ('all' in cond || 'any' in cond) {
    const list = 'all' in cond ? cond.all : cond.any;
    if (!Array.isArray(list)) return '';
    const text = list.map((c) => tellCond(c, lang, list.length > 1)).join('all' in cond ? (es ? ' y ' : ' and ') : es ? ' o ' : ' or ');
    return nested && list.length > 1 ? `(${text})` : text;
  }
  if ('not' in cond) return es ? `no se cumple: «${tellCond(cond.not, lang)}»` : `not met: “${tellCond(cond.not, lang)}”`;
  if (!('metric' in cond)) return describeCond(cond, lang);
  const { name, unit } = metricWords(cond.metric, lang);
  const n = (v: number) => `${new Intl.NumberFormat(es ? 'es-ES' : 'en-GB').format(v)}${unit ? ` ${v === 1 ? SINGULAR[unit] ?? unit : unit}` : ''}`;
  const parts = (Object.keys(OPS) as (keyof typeof OPS)[]).filter((op) => cond[op] !== undefined).map((op) => `${OPS[op][lang]} ${n(cond[op]!)}`);
  if (cond.between) parts.push(`${es ? 'entre' : 'between'} ${new Intl.NumberFormat(es ? 'es-ES' : 'en-GB').format(cond.between[0])} ${es ? 'y' : 'and'} ${n(cond.between[1])}`);
  return parts.length ? `${name}: ${parts.join(es ? ' y ' : ' and ')}` : name;
}

/** What the list and the templates say of a badge: its condition, that the team grants it, or both. */
export function tellBadge(when: Cond | null, byHand: boolean, lang: ConditionLang): string {
  const words = when ? tellCond(when, lang) : '';
  if (!byHand) return words;
  return words ? `${words} ${CONDITION_TEXTS[lang]['adm.cond.orByHand']}` : CONDITION_TEXTS[lang]['adm.cond.byHand']!;
}
