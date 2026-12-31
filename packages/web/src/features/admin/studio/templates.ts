/**
 * Starting points of a new badge or archetype. Each one is a whole draft but its texts, which come from the dictionaries
 * (`adm.tpl.<id>.name` and `.desc`) in every language of the site.
 */
import type { Dict } from '@git-wrapped/core';
import { blankArchetype, blankBadge, type ArchetypeDraft, type BadgeDraft, type Item, type RuleDraft } from './rules';
import type { CmpOp } from './rules.types';

const at = (metric: string, value: number, op: CmpOp = 'gte'): Item => ({
  type: 'metric',
  metric,
  op,
  value: String(value),
});
const all = (...items: Item[]) => ({ mode: 'all' as const, items });

interface BadgeTemplate {
  id: string;
  icon: string;
  shape: string;
  color: string;
  when: ReturnType<typeof all>;
  byHand?: boolean;
}
export const BADGE_TEMPLATES: readonly BadgeTemplate[] = [
  { id: 'early-bird', icon: 'bird', shape: 'circle', color: 'lemon', when: all(at('dawnPct', 20), at('commits', 30)) },
  {
    id: 'night-owl',
    icon: 'night',
    shape: 'hexagon',
    color: 'violet',
    when: all(at('nightPct', 30), at('commits', 30)),
  },
  {
    id: 'weekend-hero',
    icon: 'sun',
    shape: 'rosette',
    color: 'orange',
    when: all(at('weekendPct', 20), at('commits', 30)),
  },
  { id: 'reviewer', icon: 'eye', shape: 'shield', color: 'blue', when: all(at('reviews', 50)) },
  { id: 'marathon', icon: 'flame', shape: 'medal', color: 'orange', when: all(at('streak', 14)) },
  { id: 'cleaner', icon: 'broom', shape: 'patch', color: 'mint', when: all(at('deletions', 5000)) },
  { id: 'bug-hunter', icon: 'bug', shape: 'hexagon', color: 'pink', when: all(at('fixPct', 30), at('commits', 30)) },
  { id: 'shipper', icon: 'rocket', shape: 'star', color: 'blue', when: all(at('prs', 25)) },
  {
    id: 'green-keeper',
    icon: 'check',
    shape: 'shield',
    color: 'mint',
    when: all(at('greenPct', 95), at('pipelines', 30)),
  },
  { id: 'polyglot', icon: 'globe', shape: 'diamond', color: 'cyan', when: all(at('langs', 5)) },
  { id: 'anniversary', icon: 'cake', shape: 'rosette', color: 'pink', when: all({ type: 'date', date: '03-14' }) },
  { id: 'team-choice', icon: 'heart', shape: 'medal', color: 'pink', when: all(), byHand: true },
];

interface ArchetypeTemplate {
  id: string;
  emblem: string;
  color: string;
  score: [metric: string, weight: number, invert?: boolean][];
}
export const ARCHETYPE_TEMPLATES: readonly ArchetypeTemplate[] = [
  {
    id: 'pathfinder',
    emblem: 'compass',
    color: 'cyan',
    score: [
      ['repos', 3],
      ['langs', 2],
    ],
  },
  {
    id: 'mentor',
    emblem: 'lantern',
    color: 'lemon',
    score: [
      ['reviews', 3],
      ['reviewRatio', 2],
    ],
  },
  {
    id: 'builder',
    emblem: 'cathedral',
    color: 'orange',
    score: [
      ['additions', 3],
      ['avgLines', 1],
    ],
  },
  {
    id: 'pruner',
    emblem: 'tree',
    color: 'mint',
    score: [
      ['deleteRatio', 3],
      ['refactorPct', 1],
    ],
  },
  {
    id: 'rescuer',
    emblem: 'anchor',
    color: 'blue',
    score: [
      ['pipelinesFixed', 2],
      ['fixPct', 2],
    ],
  },
  {
    id: 'sprinter',
    emblem: 'rocket',
    color: 'violet',
    score: [
      ['burst', 2],
      ['busiestDay', 1],
    ],
  },
  { id: 'night-watch', emblem: 'moon', color: 'violet', score: [['nightPct', 1]] },
  { id: 'dawn-patrol', emblem: 'sunrise', color: 'lemon', score: [['dawnPct', 1]] },
  {
    id: 'connector',
    emblem: 'bee',
    color: 'pink',
    score: [
      ['network', 3],
      ['prs', 1],
    ],
  },
  {
    id: 'steady',
    emblem: 'hourglass',
    color: 'blue',
    score: [
      ['activeDays', 3],
      ['streak', 2],
    ],
  },
  { id: 'closer', emblem: 'puzzle', color: 'mint', score: [['issuesClosed', 1]] },
  {
    id: 'storyteller',
    emblem: 'quill',
    color: 'orange',
    score: [
      ['avgMsgLen', 2],
      ['conventionalPct', 1],
    ],
  },
];

/** The texts of a template in each language of the site that has them. */
function textsOf(
  id: string,
  langs: readonly string[],
  dicts: Readonly<Record<string, Dict>>,
  field: 'name' | 'desc',
): Record<string, string> {
  return Object.fromEntries(
    langs.flatMap((l) => {
      const v = dicts[l]?.[`adm.tpl.${id}.${field}`];
      return v ? [[l, v]] : [];
    }),
  );
}

/** A template as a new draft, with its texts; the identifier is worked out by the editor from the name. */
export function templateDraft(
  kind: RuleDraft['kind'],
  id: string,
  langs: readonly string[],
  dicts: Readonly<Record<string, Dict>>,
): RuleDraft | null {
  const texts = { name: textsOf(id, langs, dicts, 'name'), description: textsOf(id, langs, dicts, 'desc') };
  if (kind === 'badge') {
    const t = BADGE_TEMPLATES.find((x) => x.id === id);
    if (!t) return null;
    return {
      ...blankBadge(),
      ...texts,
      icon: t.icon,
      when: t.when,
      extra: { shape: t.shape, color: t.color, ...(t.byHand ? { people: [] } : {}) },
    } as BadgeDraft;
  }
  const t = ARCHETYPE_TEMPLATES.find((x) => x.id === id);
  if (!t) return null;
  return {
    ...blankArchetype(),
    ...texts,
    emblem: t.emblem,
    color: t.color,
    score: t.score.map(([metric, weight, invert]) => ({ metric, weight: String(weight), invert: !!invert })),
  } as ArchetypeDraft;
}
