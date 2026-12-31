import {
  DEMO_PERSONA,
  parseConfig,
  syntheticEvents,
  syntheticOrg,
  emptyEvents,
  type PersonEvents,
  type WrappedConfig,
} from '@git-wrapped/core';
import { accountKey, assemblePeople, type Assembled } from '@git-wrapped/collect';
import type { Dataset } from '../../cli/src/pipeline';

export const NOW = new Date('2026-12-15T12:00:00Z');

export const config = (extra = ''): WrappedConfig =>
  parseConfig(`title: Example team\nperiod: { mode: calendar-year, year: 2026 }\n${extra}`);

/** A year of the synthetic organisation. Changes are numbered without repeating and every review points to a change of its author. */
export function syntheticDataset(): Dataset {
  const people = [
    {
      login: DEMO_PERSONA.login,
      name: DEMO_PERSONA.name,
      events: syntheticEvents(7, DEMO_PERSONA, '2026-01-01', '2026-12-31'),
    },
    ...syntheticOrg(21, '2026-01-01', '2026-12-31').map((p) => ({
      login: p.name.split(' ')[0]!.toLowerCase(),
      name: p.name,
      events: p.events,
    })),
  ];
  people.forEach((p, i) => {
    p.events.pulls.forEach((pull) => {
      pull.number += i * 10000;
    });
    p.events.issues.forEach((issue) => {
      issue.number += i * 10000;
    });
  });
  for (const p of people) {
    p.events.reviews.forEach((review, i) => {
      const author =
        people.find((x) => x.login === review.author && x !== p) ?? people[(people.indexOf(p) + 1) % people.length]!;
      const pull = author.events.pulls[i % Math.max(1, author.events.pulls.length)];
      if (!pull) return;
      Object.assign(review, {
        author: author.login,
        repo: pull.repo,
        pr: pull.number,
        date: pull.firstReviewAt ?? pull.createdAt,
      });
    });
  }
  return {
    events: new Map(people.map((p) => [accountKey('github', p.login), p.events])),
    names: new Map(people.map((p) => [accountKey('github', p.login), p.name])),
    unmatched: [],
  };
}

export const assemble = (d: Dataset, cfg: WrappedConfig): Assembled[] =>
  assemblePeople(d.events, cfg.people, { mode: cfg.people_mode, exclude: cfg.exclude, names: d.names });

export const person = (id: string, events: Partial<PersonEvents>, name = id): Assembled => ({
  person: { id, name, accounts: [{ platform: 'github', login: id }] },
  events: { ...emptyEvents(), ...events },
  sources: ['github'],
});

export const commit = (
  repo: string,
  sha: string,
  message = 'fix: x',
  langs: Record<string, number> = { TypeScript: 3 },
) => ({ repo, sha, date: '2026-03-01T10:00:00Z', additions: 3, deletions: 1, files: 1, message, langs });

/** Texts meant to break a query, the storage or the privacy. */
export const HOSTILE = [
  `x'); DROP TABLE gw_person; --`,
  `"}) MATCH (n) DETACH DELETE n //`,
  '{"$where": "sleep(1000)"}',
  'back`tick \\ slash % _ ? $1 :name',
  'nul\u0000byte',
  'emoji \u{1F389}\u{1F468}\u200D\u{1F469}\u200D\u{1F467} ñ 漢字',
  'lone \uD800 surrogate',
  'x'.repeat(100000),
  'Ana <ana.secret@corp.example> y otra@sub.corp.example',
  'trailing space ',
  'Trailing space ',
];

export const hostilePeople = (): Assembled[] => [
  person(
    'mallory',
    {
      commits: HOSTILE.map((h, i) => commit(h, `sha${i}`, h, { [h]: 1 })),
      pulls: [
        {
          repo: HOSTILE[0]!,
          number: 1,
          createdAt: '2026-03-01T10:00:00Z',
          state: 'open',
          additions: 1,
          deletions: 1,
          reviewers: [],
        },
      ],
    },
    HOSTILE[1],
  ),
];
