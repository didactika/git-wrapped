import type { Rarity, ArchetypeRule, RulePack } from './rules.types';

const A = (
  id: string,
  emblem: string,
  color: string,
  rarity: Rarity,
  score: ArchetypeRule['score'],
): ArchetypeRule => ({ id, emblem, color, rarity, score });

export const DEFAULT_PACK: RulePack = {
  archetypes: [
    A('scalpel', 'scalpel', 'pink', 0, [
      { metric: 'avgLines', weight: 0.6, invert: true },
      { metric: 'fixPct', weight: 0.4 },
    ]),
    A('cartographer', 'compass', 'cyan', 0, [{ metric: 'repos', weight: 1 }]),
    A('cathedral', 'cathedral', 'lemon', 1, [
      { metric: 'avgLines', weight: 0.6 },
      { metric: 'biggest', weight: 0.4 },
    ]),
    A('gardener', 'garden', 'mint', 0, [
      { metric: 'deleteRatio', weight: 0.8 },
      { metric: 'fixPct', weight: 0.2 },
    ]),
    A('lighthouse', 'lighthouse', 'blue', 0, [{ metric: 'reviewRatio', weight: 1 }]),
    A('firefighter', 'fire', 'orange', 1, [{ metric: 'pipelinesFixed', weight: 1 }]),
    A('alchemist', 'flask', 'violet', 2, [{ metric: 'issuesClosed', weight: 1 }]),
    A('clockmaker', 'clock', 'blue', 0, [
      { metric: 'activeDays', weight: 0.6 },
      { metric: 'weekendPct', weight: 0.4, invert: true },
    ]),
    A('storm', 'storm', 'violet', 1, [{ metric: 'burst', weight: 1 }]),
    A('bridge', 'bridge', 'mint', 1, [
      { metric: 'network', weight: 0.6 },
      { metric: 'repos', weight: 0.4 },
    ]),
  ],
  modifiers: [
    { id: 'night', when: { metric: 'nightPct', gte: 30 } },
    { id: 'dawn', when: { metric: 'dawnPct', gte: 25 } },
    {
      id: 'steady',
      when: {
        all: [
          { metric: 'streak', gte: 14 },
          { metric: 'activeDays', gte: 220 },
        ],
      },
    },
    { id: 'bursty', when: { metric: 'burst', gte: 0.5 } },
    { id: 'lightning', when: { metric: 'firstReviewHours', lt: 4 } },
    { id: 'polyglot', when: { metric: 'langs', gte: 5 } },
  ],
  badges: [
    { id: 'palindrome', icon: 'arrows', rarity: 0, when: { trivia: 'palindrome' } },
    { id: 'sunday', icon: 'sun', rarity: 0, when: { trivia: 'sunday' } },
    { id: 'newyear', icon: 'spark', rarity: 0, when: { trivia: 'newYear' } },
    { id: 'zero-to-hundred', icon: 'one', rarity: 0, when: { metric: 'maxRepoCommits', gte: 100 } },
    { id: 'novel', icon: 'book', rarity: 0, when: { metric: 'maxMsgLen', gte: 500 } },
    {
      id: 'no-wip',
      icon: 'check',
      rarity: 0,
      when: {
        all: [
          { metric: 'wip', eq: 0 },
          { metric: 'commits', gte: 20 },
        ],
      },
    },
    {
      id: 'tidy',
      icon: 'tag',
      rarity: 0,
      when: {
        all: [
          { metric: 'conventionalPct', gte: 100 },
          { metric: 'commits', gte: 20 },
        ],
      },
    },
    { id: 'one-line', icon: 'one', rarity: 1, when: { trivia: 'oneLineFix' } },
    {
      id: 'green-guardian',
      icon: 'check',
      rarity: 1,
      when: {
        all: [
          { metric: 'greenPct', gte: 95 },
          { metric: 'pipelines', gte: 50 },
        ],
      },
    },
    { id: 'clean-pen', icon: 'eraser', rarity: 1, when: { metric: 'deletions', gte: 10000 } },
    { id: 'lightning-review', icon: 'bolt', rarity: 1, when: { metric: 'firstReviewHours', lt: 4 } },
    { id: 'fire-streak', icon: 'flame', rarity: 2, when: { metric: 'streak', gte: 30 } },
    { id: 'thousand-nights', icon: 'star', rarity: 2, when: { metric: 'commits', gte: 1001 } },
    { id: 'twelve-months', icon: 'cal', rarity: 2, when: { metric: 'monthsWith20', gte: 12 } },
    { id: 'new-years-eve', icon: 'spark', rarity: 2, secret: true, when: { trivia: 'newYearsEve' } },
    { id: 'santa', icon: 'gift', rarity: 1, secret: true, when: { trivia: 'christmas' } },
    { id: 'echo', icon: 'drops', rarity: 2, secret: true, when: { trivia: 'sameSecond' } },
    { id: 'shooting-star', icon: 'star', rarity: 2, secret: true, when: { trivia: 'perseids' } },
  ],
};

/** Joins your own rules with the built-in ones (or replaces them with replace_defaults). */
export function mergeRulePack(base: RulePack, custom: Partial<RulePack> & { replace_defaults?: boolean }): RulePack {
  const images = base.images || custom.images ? { images: { ...base.images, ...custom.images } } : {};
  if (custom.replace_defaults)
    return {
      archetypes: custom.archetypes ?? [],
      modifiers: custom.modifiers ?? [],
      badges: custom.badges ?? [],
      ...images,
    };
  const byId = <T extends { id: string }>(a: T[], b: T[] = []) => [
    ...a.filter((x) => !b.some((y) => y.id === x.id)),
    ...b,
  ];
  return {
    archetypes: byId(base.archetypes, custom.archetypes),
    modifiers: byId(base.modifiers, custom.modifiers),
    badges: byId(base.badges, custom.badges),
    ...images,
  };
}
