/**
 * A rule condition in words, for who has not earned a badge yet. The texts are those of the badge editor of the
 * administration (`adm.metric.*`, `adm.trivia.*` and `adm.cond.or` of its locales), which a test keeps equal.
 */
import { getMetric, type Cond } from './rules';
import type { Dict } from './i18n';

export const CONDITION_LANGS = ['es', 'en'] as const;
export type ConditionLang = (typeof CONDITION_LANGS)[number];
export type ConditionText = Record<ConditionLang, string>;

export const CONDITION_TEXTS: Record<ConditionLang, Dict> = {
  es: {
    'adm.cond.or': 'o',
    'adm.metric.commits': 'Commits',
    'adm.metric.streak': 'Racha más larga (días)',
    'adm.metric.nightPct': 'Commits entre 21:00 y 05:00 (%)',
    'adm.metric.dawnPct': 'Commits entre 05:00 y 08:00 (%)',
    'adm.metric.weekendPct': 'Commits en fin de semana (%)',
    'adm.metric.prs': 'PR y MR fusionados',
    'adm.metric.reviews': 'Revisiones hechas',
    'adm.metric.greenPct': 'Pipelines en verde (%)',
    'adm.metric.langs': 'Lenguajes distintos',
    'adm.metric.repos': 'Repositorios con contribuciones',
    'adm.metric.activeDays': 'Días con actividad',
    'adm.metric.avgLines': 'Líneas medias por commit',
    'adm.metric.deleteRatio': 'Proporción de líneas borradas',
    'adm.metric.fixPct': 'Commits de tipo fix (%)',
    'adm.metric.reviewRatio': 'Revisiones por cada PR propio',
    'adm.metric.burst': 'Commits concentrados en 20 días',
    'adm.metric.network': 'Personas con las que colaboras',
    'adm.metric.firstReviewHours': 'Horas hasta la primera revisión',
    'adm.metric.pipelinesFixed': 'Pipelines devueltos a verde',
    'adm.metric.issuesClosed': 'Issues cerrados',
    'adm.metric.additions': 'Líneas añadidas',
    'adm.metric.deletions': 'Líneas borradas',
    'adm.metric.biggest': 'Líneas del commit más grande',
    'adm.metric.maxRepoCommits': 'Commits en un solo repositorio',
    'adm.metric.monthsWith20': 'Meses con 20 commits o más',
    'adm.metric.conventionalPct': 'Commits con formato convencional (%)',
    'adm.metric.wip': 'Commits «wip»',
    'adm.metric.maxMsgLen': 'Mensaje de commit más largo (caracteres)',
    'adm.metric.pipelines': 'Pipelines lanzados',
    'adm.trivia.palindrome': 'Un commit a una hora capicúa',
    'adm.trivia.sunday': 'Un commit en domingo',
    'adm.trivia.newYear': 'Un commit el 1 de enero',
    'adm.trivia.christmas': 'Un commit el 25 de diciembre',
    'adm.trivia.newYearsEve': 'Un commit en Nochevieja',
    'adm.trivia.perseids': 'Un commit durante las Perseidas',
    'adm.trivia.sameSecond': 'Dos commits en el mismo segundo',
    'adm.trivia.oneLineFix': 'Un error corregido en una línea',
  },
  en: {
    'adm.cond.or': 'or',
    'adm.metric.commits': 'Commits',
    'adm.metric.streak': 'Longest streak (days)',
    'adm.metric.nightPct': 'Commits between 21:00 and 05:00 (%)',
    'adm.metric.dawnPct': 'Commits between 05:00 and 08:00 (%)',
    'adm.metric.weekendPct': 'Weekend commits (%)',
    'adm.metric.prs': 'Merged PRs and MRs',
    'adm.metric.reviews': 'Reviews given',
    'adm.metric.greenPct': 'Green pipelines (%)',
    'adm.metric.langs': 'Different languages',
    'adm.metric.repos': 'Repositories contributed to',
    'adm.metric.activeDays': 'Days with activity',
    'adm.metric.avgLines': 'Average lines per commit',
    'adm.metric.deleteRatio': 'Share of deleted lines',
    'adm.metric.fixPct': 'Fix commits (%)',
    'adm.metric.reviewRatio': 'Reviews per own PR',
    'adm.metric.burst': 'Commits concentrated in 20 days',
    'adm.metric.network': 'People collaborated with',
    'adm.metric.firstReviewHours': 'Hours to the first review',
    'adm.metric.pipelinesFixed': 'Pipelines back to green',
    'adm.metric.issuesClosed': 'Issues closed',
    'adm.metric.additions': 'Lines added',
    'adm.metric.deletions': 'Lines deleted',
    'adm.metric.biggest': 'Lines of the biggest commit',
    'adm.metric.maxRepoCommits': 'Commits in a single repository',
    'adm.metric.monthsWith20': 'Months with 20 commits or more',
    'adm.metric.conventionalPct': 'Conventional commits (%)',
    'adm.metric.wip': '“wip” commits',
    'adm.metric.maxMsgLen': 'Longest commit message (characters)',
    'adm.metric.pipelines': 'Pipelines run',
    'adm.trivia.palindrome': 'A commit at a palindrome time',
    'adm.trivia.sunday': 'A commit on a Sunday',
    'adm.trivia.newYear': 'A commit on 1 January',
    'adm.trivia.christmas': 'A commit on 25 December',
    'adm.trivia.newYearsEve': 'A commit on New Year’s Eve',
    'adm.trivia.perseids': 'A commit during the Perseids',
    'adm.trivia.sameSecond': 'Two commits in the same second',
    'adm.trivia.oneLineFix': 'A bug fixed in one line',
  },
};

const SIGNS = [['gte', '≥'], ['gt', '>'], ['lte', '≤'], ['lt', '<'], ['eq', '=']] as const;

/** The words of a condition: its measures joined with “+” (all of them) or “or” (any of them), grouped where both mix. */
export function describeCond(cond: Cond, lang: ConditionLang, nested = false): string {
  const texts = CONDITION_TEXTS[lang];
  if ('all' in cond || 'any' in cond) {
    const list = 'all' in cond ? cond.all : cond.any;
    const text = list.map((c) => describeCond(c, lang, list.length > 1)).join('all' in cond ? ' + ' : ` ${texts['adm.cond.or']} `);
    return nested && list.length > 1 ? `(${text})` : text;
  }
  if ('trivia' in cond) return texts[`adm.trivia.${cond.trivia}`] ?? cond.trivia;
  // A metric of a module has one name, the one the module gives it.
  const name = texts[`adm.metric.${cond.metric}`] ?? getMetric(cond.metric)?.label ?? cond.metric;
  const parts = SIGNS.filter(([op]) => cond[op] !== undefined).map(([op, sign]) => `${name} ${sign} ${cond[op]}`);
  const text = parts.join(' + ') || name;
  return nested && parts.length > 1 ? `(${text})` : text;
}
